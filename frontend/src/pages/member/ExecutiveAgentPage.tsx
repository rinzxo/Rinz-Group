import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Database,
  FileArrowUp,
  FileText,
  FolderOpen,
  List,
  LockKey,
  Microphone,
  NotePencil,
  Plus,
  Printer,
  SidebarSimple,
  SpeakerHigh,
  SpeakerSlash,
  Sparkle,
  StopCircle,
  Trash,
  X,
} from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { supabase } from '../../services/supabase'
import { createContract, fetchAccounts, fetchIsMajorityDirector } from '../../services/psa'
import {
  DEFAULT_WORK_SCHEDULE,
  fetchTeamAttendanceByDate,
  fetchWorkSchedule,
  getWibParts,
  updateWorkSchedule,
  type WorkSchedule,
} from '../../services/attendance'
import { sendPushNotification } from '../../services/notify'
import { CustomSelect } from '../../components/ui/CustomSelect'

type ActiveView = 'chat' | 'templates' | 'archive'

type ProposedAction = {
  type:
    | 'delegate_mission'
    | 'create_contract'
    | 'generate_document'
    | 'broadcast_announcement'
    | 'create_calendar_event'
    | 'create_board_proposal'
    | 'update_work_schedule'
  summary: string
  payload: Record<string, any>
}

type ChatTurn = {
  id: string
  role: 'user' | 'assistant'
  content: string
  viaVoice?: boolean
  usedTools?: Array<{ name: string; label: string }>
  proposedAction?: ProposedAction | null
  actionStatus?: 'pending' | 'executed' | 'cancelled'
  actionResultNote?: string
}

type ChatThread = {
  id: string
  title: string
  updatedAt: number
  messages: ChatTurn[]
}

type DocTemplate = {
  id: string
  name: string
  category: string
  sample_file_url: string | null
  number_pattern: string
  style_guidelines: string
  html_template: string
  created_at: string
}

type GeneratedDoc = {
  id: string
  template_id: string | null
  doc_number: string
  title: string
  category: string
  rendered_html: string
  status: string
  created_at: string
}

const DOC_CATEGORIES = [
  { value: 'kontrak', label: 'Kontrak Klien / SLA' },
  { value: 'surat_tugas', label: 'Surat Tugas' },
  { value: 'mou', label: 'MoU / Perjanjian Kerja Sama' },
  { value: 'memo', label: 'Memo Internal' },
  { value: 'sp', label: 'Surat Peringatan (SP)' },
  { value: 'lainnya', label: 'Dokumen Resmi Lainnya' },
]

const QUICK_PROMPTS = [
  {
    label: 'Cek Operasional',
    prompt: 'Laporan singkat absen hari ini, tiket aktif, dan total piutang.',
  },
  {
    label: 'Delegasi Misi',
    prompt: 'Delegasikan misi audit sistem ke tim dengan deadline 3 hari lagi.',
  },
  {
    label: 'Buat Kontrak',
    prompt: 'Buatkan draf kontrak layanan retainer bulanan untuk klien aktif.',
  },
  {
    label: 'Buat Surat Resmi',
    prompt: 'Buatkan draf Surat Tugas resmi sesuai standar Rinz Group.',
  },
]

function resolveApiBase(): string {
  const isLocalHost =
    typeof window !== 'undefined' &&
    !Capacitor.isNativePlatform() &&
    (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
  const defaultApi = isLocalHost ? 'http://localhost:4000/api' : 'https://api.rinzgroup.biz.id/api'
  const raw = (import.meta.env.VITE_API_BASE_URL || defaultApi).replace(/\/$/, '')
  return raw.endsWith('/api') ? raw : `${raw}/api`
}

function getWibGreeting(): string {
  const hour = Math.floor(getWibParts().minutesOfDay / 60)
  if (hour >= 4 && hour < 11) return 'Selamat pagi'
  if (hour >= 11 && hour < 15) return 'Selamat siang'
  if (hour >= 15 && hour < 19) return 'Selamat sore'
  return 'Selamat malam'
}

function openPrintWindow(title: string, htmlBody: string) {
  const win = window.open('', '_blank', 'width=900,height=1100')
  if (!win) return
  win.document.open()
  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${title.replace(/</g, '&lt;')}</title>
  <style>
    @page { size: A4; margin: 15mm; }
    body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0B0B0D; background: #FFFFFF; margin: 0; padding: 16px; line-height: 1.55; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>${htmlBody}</body>
</html>`)
  win.document.close()
  win.focus()
  setTimeout(() => win.print(), 250)
}

export function ExecutiveAgentPage() {
  const { isLoading: memberLoading, profile } = useMember()
  const { showAlert, showConfirm } = useUI()

  const [checkingAccess, setCheckingAccess] = useState(true)
  const [isDirector, setIsDirector] = useState(false)

  // Gemini-style shell state
  const [activeView, setActiveView] = useState<ActiveView>('chat')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [showContextModal, setShowContextModal] = useState(false)

  // Persistent chat threads in localStorage
  const storageKey = profile?.id ? `rinz_exec_ai_threads_v1_${profile.id}` : ''
  const [threads, setThreads] = useState<ChatThread[]>([])
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)

  // Live organization context (Single Source of Truth from Supabase)
  const [employees, setEmployees] = useState<
    Array<{ id: string; name: string; position: string; app_role: string; salary_idr: number; balance_idr: number; share_pct: number }>
  >([])
  const [positions, setPositions] = useState<Array<{ id: string; title: string; category: string; salary_idr: number }>>([])
  const [accounts, setAccounts] = useState<Array<{ id: string; name: string; code: string }>>([])
  const [opsSummary, setOpsSummary] = useState<Record<string, unknown>>({})
  const [payrollSummary, setPayrollSummary] = useState<Record<string, unknown>>({})
  const [workSchedule, setWorkSchedule] = useState<WorkSchedule>(DEFAULT_WORK_SCHEDULE)
  const [extraContext, setExtraContext] = useState<Record<string, unknown>>({})
  const [templates, setTemplates] = useState<DocTemplate[]>([])
  const [archiveDocs, setArchiveDocs] = useState<GeneratedDoc[]>([])

  // Composer & Voice state
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isExecutingId, setIsExecutingId] = useState<string | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [ttsEnabled, setTtsEnabled] = useState(true)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null)
  const audioUrlRef = useRef<string | null>(null)
  const ttsAbortRef = useRef<AbortController | null>(null)
  const ttsRequestIdRef = useRef(0)
  const chatEndRef = useRef<HTMLDivElement>(null)

  // Template learning state
  const [tplName, setTplName] = useState('')
  const [tplCategory, setTplCategory] = useState('kontrak')
  const [tplRawText, setTplRawText] = useState('')
  const [tplFile, setTplFile] = useState<File | null>(null)
  const [isLearning, setIsLearning] = useState(false)

  // A4 Preview modal
  const [previewDoc, setPreviewDoc] = useState<{ title: string; docNumber?: string; html: string } | null>(null)

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  )
  const messages = activeThread?.messages || []
  const firstName = useMemo(() => {
    const raw = (profile?.name || 'Direktur').trim()
    return raw.split(/\s+/)[0] || 'Direktur'
  }, [profile?.name])

  // Load persisted threads from localStorage
  useEffect(() => {
    if (!storageKey) return
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setThreads(parsed)
      }
    } catch {
      // Ignore corrupt localStorage payload
    }
  }, [storageKey])

  // Save threads to localStorage
  useEffect(() => {
    if (!storageKey) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(threads.slice(0, 30)))
    } catch {
      // Ignore storage quota errors
    }
  }, [storageKey, threads])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewDoc) setPreviewDoc(null)
        else if (showContextModal) setShowContextModal(false)
        else if (mobileDrawerOpen) setMobileDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [previewDoc, showContextModal, mobileDrawerOpen])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isSending])

  const loadExecutiveData = async () => {
    const today = getWibParts().dateStr
    const currentPeriod = today.slice(0, 7) // YYYY-MM
    const [
      empRes,
      posRes,
      accList,
      attList,
      openTicketsRes,
      unpaidInvRes,
      payrollRunRes,
      contractsRes,
      missionsRes,
      mutationsRes,
      businessAssetsRes,
      equityRes,
      boardRes,
      withdrawalsRes,
      eventsRes,
      banksRes,
      schedData,
      tplRes,
      docRes,
    ] = await Promise.all([
      supabase
        .from('employee_profiles')
        .select('id, name, app_role, total_rvc, share_pct, job_positions(title, salary_rvc)')
        .eq('is_approved', true)
        .neq('app_role', 'client')
        .order('name'),
      supabase.from('job_positions').select('id, title, category, salary_rvc').order('title'),
      fetchAccounts().catch(() => []),
      fetchTeamAttendanceByDate(today).catch(() => []),
      supabase.from('tickets').select('id, status').in('status', ['open', 'in_progress']),
      supabase.from('invoices').select('total_idr, status').in('status', ['draft', 'sent', 'overdue']),
      supabase
        .from('payroll_runs')
        .select('id, period_month, status')
        .order('period_month', { ascending: false })
        .limit(3),
      supabase
        .from('contracts')
        .select('contract_number, title, status, monthly_retainer_idr, accounts(name)')
        .eq('status', 'active'),
      supabase.from('job_briefs').select('id, title, deadline, reward_rvc').order('created_at', { ascending: false }).limit(15),
      supabase.from('bank_mutations').select('type, amount_idr'),
      supabase.from('business_assets').select('*').order('ownership_pct', { ascending: false }),
      supabase.from('equity_holdings').select('holder_name, share_pct').order('share_pct', { ascending: false }),
      supabase.from('board_proposals').select('id, title, status, category, created_at').order('created_at', { ascending: false }).limit(10),
      supabase.from('withdrawals').select('id, amount_rvc, status, created_at').order('created_at', { ascending: false }).limit(15),
      supabase.from('calendar_events').select('title, event_date, description').gte('event_date', today).order('event_date', { ascending: true }).limit(10),
      supabase.from('company_bank_accounts').select('bank_name, account_number, account_holder, is_default'),
      fetchWorkSchedule().catch(() => DEFAULT_WORK_SCHEDULE),
      supabase.from('executive_doc_templates').select('*').order('created_at', { ascending: false }),
      supabase.from('executive_generated_docs').select('*').order('created_at', { ascending: false }).limit(50),
    ])

    const empMapped = (empRes.data || []).map((e: any) => {
      const jp = Array.isArray(e.job_positions) ? e.job_positions[0] : e.job_positions
      return {
        id: e.id,
        name: e.name,
        app_role: e.app_role || 'delivery_staff',
        position: jp?.title || '-',
        salary_idr: Number(jp?.salary_rvc || 0),
        balance_idr: Number(e.total_rvc || 0),
        share_pct: Number(e.share_pct || 0),
      }
    })
    setEmployees(empMapped)
    setPositions(
      (posRes.data || []).map((p: any) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        salary_idr: Number(p.salary_rvc || 0),
      }))
    )
    setAccounts(accList.map((a) => ({ id: a.id, name: a.name, code: a.code })))

    // Fetch exact payroll items for current/latest payroll run
    const runs = (payrollRunRes.data || []) as Array<{ id: string; period_month: string; status: string }>
    const targetRun = runs.find((r) => r.period_month === currentPeriod) || runs[0] || null
    const baseSalarySum = empMapped.reduce((sum, e) => sum + e.salary_idr, 0)

    if (targetRun) {
      const { data: pItems } = await supabase
        .from('payroll_items')
        .select('employee_id, position_title, base_salary_idr, incentive_idr, deduction_idr, net_pay_idr, status')
        .eq('payroll_run_id', targetRun.id)
      const empNameById = new Map(empMapped.map((e) => [e.id, e.name]))
      const items = (pItems || []).map((it: any) => ({
        name: empNameById.get(it.employee_id) || 'Karyawan',
        position: it.position_title || '-',
        base_salary_idr: Number(it.base_salary_idr || 0),
        incentive_idr: Number(it.incentive_idr || 0),
        deduction_idr: Number(it.deduction_idr || 0),
        net_pay_idr: Number(it.net_pay_idr || 0),
        status: it.status,
      }))
      const totalPayroll = items.reduce((s, i) => s + i.net_pay_idr, 0)
      const paidPayroll = items.filter((i) => i.status === 'paid').reduce((s, i) => s + i.net_pay_idr, 0)
      setPayrollSummary({
        period_month: targetRun.period_month,
        run_status: targetRun.status,
        total_payroll_idr: totalPayroll,
        paid_idr: paidPayroll,
        unpaid_idr: totalPayroll - paidPayroll,
        items,
      })
    } else {
      setPayrollSummary({
        period_month: currentPeriod,
        run_status: 'belum_digenerate',
        estimated_base_salary_total_idr: baseSalarySum,
        items: [],
      })
    }

    const unpaidTotal = (unpaidInvRes.data || []).reduce((sum: number, i: any) => sum + Number(i.total_idr || 0), 0)
    const checkedInIds = new Set(attList.map((a) => a.employee_id))
    let totalIn = 0
    let totalOut = 0
    for (const m of mutationsRes.data || []) {
      const amt = Number((m as any).amount_idr || 0)
      if ((m as any).type === 'IN') totalIn += amt
      else if ((m as any).type === 'OUT') totalOut += amt
    }

    setOpsSummary({
      date_wib: today,
      total_active_employees: empMapped.length,
      checked_in_today: attList.length,
      completed_progress_today: attList.filter((a) => a.status === 'completed').length,
      not_checked_in_names: empMapped.filter((e) => !checkedInIds.has(e.id)).map((e) => e.name),
      open_tickets_count: (openTicketsRes.data || []).length,
      unpaid_invoices_count: (unpaidInvRes.data || []).length,
      unpaid_invoices_total_idr: unpaidTotal,
      treasury_in_idr: totalIn,
      treasury_out_idr: totalOut,
      treasury_net_idr: totalIn - totalOut,
      active_contracts: (contractsRes.data || []).map((c: any) => ({
        contract_number: c.contract_number,
        title: c.title,
        client: Array.isArray(c.accounts) ? c.accounts[0]?.name : c.accounts?.name,
        monthly_retainer_idr: Number(c.monthly_retainer_idr || 0),
      })),
      recent_missions: (missionsRes.data || []).map((m: any) => ({
        title: m.title,
        deadline: m.deadline,
        reward_idr: Number(m.reward_rvc || 0),
      })),
    })

    setWorkSchedule(schedData)
    setExtraContext({
      businessAssets: businessAssetsRes.data || [],
      equityHoldings: equityRes.data || [],
      boardProposals: boardRes.data || [],
      withdrawals: withdrawalsRes.data || [],
      upcomingEvents: eventsRes.data || [],
      companyBanks: banksRes.data || [],
    })

    if (!tplRes.error && tplRes.data) setTemplates(tplRes.data as DocTemplate[])
    if (!docRes.error && docRes.data) setArchiveDocs(docRes.data as GeneratedDoc[])
  }

  useEffect(() => {
    if (!profile?.id) return
    let active = true
    ;(async () => {
      setCheckingAccess(true)
      const ok = await fetchIsMajorityDirector()
      if (!active) return
      setIsDirector(ok)
      setCheckingAccess(false)
      if (ok) {
        await loadExecutiveData()
      }
    })()
    return () => {
      active = false
    }
  }, [profile?.id])

  const stopAudio = () => {
    ttsRequestIdRef.current += 1
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort()
      ttsAbortRef.current = null
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause()
      audioPlayerRef.current.currentTime = 0
      audioPlayerRef.current = null
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current)
      audioUrlRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  useEffect(() => () => stopAudio(), [])

  const speakText = async (text: string) => {
    if (!ttsEnabled || !text.trim()) return
    stopAudio()
    const myRequestId = ttsRequestIdRef.current
    const controller = new AbortController()
    ttsAbortRef.current = controller
    try {
      const res = await fetch(`${resolveApiBase()}/executive-agent/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`)
      const blob = await res.blob()
      if (myRequestId !== ttsRequestIdRef.current) return
      const url = URL.createObjectURL(blob)
      audioUrlRef.current = url
      const audio = new Audio(url)
      audioPlayerRef.current = audio
      audio.onended = () => {
        if (audioUrlRef.current === url) {
          URL.revokeObjectURL(url)
          audioUrlRef.current = null
        }
      }
      await audio.play().catch(() => {
        // Ignore browser autoplay block; never double-play with speechSynthesis
      })
    } catch (err: any) {
      if (err?.name === 'AbortError' || myRequestId !== ttsRequestIdRef.current) return
      // Only fallback to browser voice if network TTS genuinely failed
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
      try {
        const utter = new SpeechSynthesisUtterance(text)
        const idVoice = window.speechSynthesis
          .getVoices()
          .find((v) => v.lang.toLowerCase().startsWith('id'))
        if (idVoice) utter.voice = idVoice
        utter.lang = 'id-ID'
        utter.rate = 1.05
        window.speechSynthesis.speak(utter)
      } catch {
        // Ignore unsupported speechSynthesis
      }
    }
  }

  const buildContextPayload = () => ({
    directorName: profile?.name || 'Direktur Umum',
    employees,
    positions,
    accounts,
    opsSummary,
    payrollSummary,
    workSchedule,
    ...extraContext,
    templates: templates.map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      number_pattern: t.number_pattern,
      style_guidelines: t.style_guidelines,
      html_template: t.html_template,
    })),
  })

  const startNewChat = () => {
    setActiveThreadId(null)
    setActiveView('chat')
    setMobileDrawerOpen(false)
  }

  const updateThreadMessages = (threadId: string, updater: (prev: ChatTurn[]) => ChatTurn[], titleFallback?: string) => {
    setThreads((prev) => {
      const exists = prev.some((t) => t.id === threadId)
      if (!exists) {
        const nextMsgs = updater([])
        const title = (titleFallback || nextMsgs[0]?.content || 'Percakapan Baru').slice(0, 48)
        return [{ id: threadId, title, updatedAt: Date.now(), messages: nextMsgs }, ...prev]
      }
      return prev
        .map((t) => {
          if (t.id !== threadId) return t
          const nextMsgs = updater(t.messages)
          const updatedTitle =
            t.title === 'Perintah Suara...' && titleFallback ? titleFallback.slice(0, 48) : t.title
          return { ...t, title: updatedTitle, updatedAt: Date.now(), messages: nextMsgs }
        })
        .sort((a, b) => b.updatedAt - a.updatedAt)
    })
  }

  const deleteThread = (threadId: string) => {
    setThreads((prev) => prev.filter((t) => t.id !== threadId))
    if (activeThreadId === threadId) setActiveThreadId(null)
  }

  const sendToAgent = async (opts: { text?: string; audioBlob?: Blob; mimeType?: string }) => {
    const cleanText = (opts.text || '').trim()
    if (!cleanText && !opts.audioBlob) return
    setIsSending(true)
    setActiveView('chat')

    const threadId = activeThreadId || `t-${Date.now()}`
    if (!activeThreadId) setActiveThreadId(threadId)

    const priorMessages = threads.find((t) => t.id === threadId)?.messages || []
    const userMsgId = 'u-' + Date.now()
    const initialUserText = cleanText || 'Memproses perintah suara...'

    updateThreadMessages(
      threadId,
      (prev) => [
        ...prev,
        {
          id: userMsgId,
          role: 'user',
          content: initialUserText,
          viaVoice: Boolean(opts.audioBlob),
        },
      ],
      cleanText || 'Perintah Suara...'
    )
    setInputText('')

    try {
      const historyPayload = priorMessages.slice(-8).map((m) => ({ role: m.role, content: m.content }))
      const endpoint = `${resolveApiBase()}/executive-agent/chat`
      let res: Response

      if (opts.audioBlob) {
        const fd = new FormData()
        const ext = (opts.mimeType || 'audio/webm').includes('mp4') ? 'm4a' : 'webm'
        fd.append('audio', opts.audioBlob, `voice-command.${ext}`)
        fd.append('context', JSON.stringify(buildContextPayload()))
        fd.append('history', JSON.stringify(historyPayload))
        res = await fetch(endpoint, { method: 'POST', body: fd })
      } else {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cleanText,
            context: buildContextPayload(),
            history: historyPayload,
          }),
        })
      }

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || data.message || `HTTP ${res.status}`)
      }

      if (opts.audioBlob && data.transcript) {
        updateThreadMessages(
          threadId,
          (prev) => prev.map((m) => (m.id === userMsgId ? { ...m, content: data.transcript } : m)),
          data.transcript
        )
      }

      const replyText = String(data.reply || 'Siap, perintah telah diproses.')
      updateThreadMessages(threadId, (prev) => [
        ...prev,
        {
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: replyText,
          usedTools: Array.isArray(data.used_tools) ? data.used_tools : [],
          proposedAction: data.proposed_action || null,
          actionStatus: data.proposed_action ? 'pending' : undefined,
        },
      ])
      speakText(replyText)
    } catch (err: any) {
      updateThreadMessages(threadId, (prev) => [
        ...prev,
        {
          id: 'err-' + Date.now(),
          role: 'assistant',
          content: `Maaf Direktur, terjadi kendala saat memproses perintah: ${err.message || 'Gagal terhubung ke server AI.'}`,
        },
      ])
    } finally {
      setIsSending(false)
    }
  }

  const toggleRecording = async () => {
    stopAudio()
    if (isRecording) {
      mediaRecorderRef.current?.stop()
      setIsRecording(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : ''
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream)
      audioChunksRef.current = []
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(audioChunksRef.current, { type: mimeType })
        if (blob.size > 0) {
          void sendToAgent({ audioBlob: blob, mimeType })
        }
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
    } catch (err: any) {
      await showAlert(
        'Izin mikrofon tidak tersedia atau ditolak. Pastikan izin mikrofon aktif di browser / aplikasi.',
        'Mikrofon Tidak Aktif'
      )
      console.error('Mic error:', err)
    }
  }

  const executeApprovedAction = async (msgId: string, action: ProposedAction) => {
    if (!activeThreadId) return
    setIsExecutingId(msgId)
    try {
      const p = action.payload || {}
      let resultNote = 'Aksi berhasil dieksekusi.'

      if (action.type === 'delegate_mission') {
        const targetType =
          p.target_type || (p.target_employee_id ? 'individual' : p.target_position_id ? 'position' : 'global')
        const missionId = 'brief-' + Date.now()
        const { error } = await supabase.from('job_briefs').insert([
          {
            id: missionId,
            title: p.title || 'Tugas Baru dari Direktur',
            description: p.description || '',
            deadline: p.deadline || p.deadline_date || getWibParts().dateStr,
            deadline_date: p.deadline_date || p.deadline || getWibParts().dateStr,
            reward_exp: Number(p.reward_exp || 100),
            reward_rvc: Number(p.reward_idr || p.reward_rvc || 0),
            target_type: targetType,
            target_employee_id: targetType === 'individual' ? p.target_employee_id || null : null,
            target_position_id: targetType === 'position' ? p.target_position_id || null : null,
            created_by: profile?.id || null,
          },
        ])
        if (error) throw error

        const notifyTargets: string[] | 'all' =
          targetType === 'individual' && p.target_employee_id ? [p.target_employee_id] : 'all'
        await sendPushNotification(
          notifyTargets,
          `Misi Baru: ${p.title || 'Delegasi Direktur'}`,
          'Direktur Umum menugaskan misi baru. Cek detailnya di menu Work & Missions.',
          '/missions'
        )
        resultNote = `Misi "${p.title}" telah dibuat dan notifikasi terkirim.`
      } else if (action.type === 'create_contract') {
        const contractNumber =
          String(p.doc_number || p.contract_number || `CTR-${Date.now().toString().slice(-6)}`).toUpperCase()
        const created = await createContract({
          account_id: p.account_id,
          contract_number: contractNumber,
          title: p.title || 'Kontrak Layanan Rinz Group',
          sla_policy_id: null,
          status: 'active',
          start_date: p.start_date || getWibParts().dateStr,
          end_date: p.end_date || getWibParts().dateStr,
          monthly_ticket_quota: Number(p.monthly_ticket_quota || 15),
          monthly_hour_quota: Number(p.monthly_hour_quota || 25),
          monthly_retainer_idr: Number(p.monthly_retainer_idr || 0),
          overage_hourly_rate_idr: Number(p.overage_hourly_rate_idr || 250000),
          created_by: profile?.id || null,
        })

        if (p.rendered_html) {
          const { data: docRow } = await supabase
            .from('executive_generated_docs')
            .insert({
              doc_number: contractNumber,
              title: p.title || 'Kontrak Layanan Rinz Group',
              category: 'kontrak',
              rendered_html: p.rendered_html,
              linked_account_id: p.account_id || null,
              linked_contract_id: created.id,
              status: 'final',
              created_by: profile?.id || null,
            })
            .select('*')
            .single()
          if (docRow) {
            setArchiveDocs((prev) => [docRow as GeneratedDoc, ...prev])
            setPreviewDoc({ title: docRow.title, docNumber: docRow.doc_number, html: docRow.rendered_html })
          }
        }
        resultNote = `Kontrak ${contractNumber} aktif di CRM dan tersimpan di Arsip Dokumen.`
      } else if (action.type === 'generate_document') {
        const { data: docRow, error } = await supabase
          .from('executive_generated_docs')
          .insert({
            template_id: p.template_id || null,
            doc_number: p.doc_number || '',
            title: p.title || 'Dokumen Resmi Rinz Group',
            category: p.category || 'lainnya',
            rendered_html: p.rendered_html || '<p>Dokumen kosong.</p>',
            status: 'final',
            created_by: profile?.id || null,
          })
          .select('*')
          .single()
        if (error) throw error
        if (docRow) {
          setArchiveDocs((prev) => [docRow as GeneratedDoc, ...prev])
          setPreviewDoc({ title: docRow.title, docNumber: docRow.doc_number, html: docRow.rendered_html })
        }
        resultNote = `Dokumen "${p.title}" disimpan ke Arsip Dokumen & siap dicetak A4.`
      } else if (action.type === 'broadcast_announcement') {
        const { data: channels } = await supabase
          .from('chat_channels')
          .select('id, slug, is_announcement')
          .order('is_announcement', { ascending: false })
          .limit(5)
        const targetChannel =
          channels?.find((c: any) => c.is_announcement) ||
          channels?.find((c: any) => String(c.slug || '').includes('pengumuman')) ||
          channels?.[0]

        if (targetChannel && profile?.id) {
          const textBody = p.title ? `[${p.title}]\n${p.content || ''}` : String(p.content || '')
          const { error } = await supabase.from('channel_messages').insert({
            channel_id: targetChannel.id,
            sender_id: profile.id,
            content: textBody,
          })
          if (error) throw error
        }
        await sendPushNotification('all', p.title || 'Pengumuman Direktur Umum', String(p.content || ''), '/chat')
        resultNote = `Pengumuman "${p.title || 'Direktur'}" telah dipublikasikan & dikirim ke seluruh tim.`
      } else if (action.type === 'create_calendar_event') {
        const { error } = await supabase.from('calendar_events').insert([
          {
            title: p.title || 'Agenda Baru',
            description: p.description || '',
            event_date: p.event_date || getWibParts().dateStr,
            created_by: profile?.id || null,
          },
        ])
        if (error) throw error
        resultNote = `Agenda "${p.title}" pada ${p.event_date || getWibParts().dateStr} sudah masuk Kalender.`
      } else if (action.type === 'create_board_proposal') {
        const { error } = await supabase.from('board_proposals').insert([
          {
            title: p.title || 'Proposal Board Baru',
            description: p.description || '',
            category: p.category || 'kebijakan',
            status: 'open',
            created_by: profile?.id || null,
          },
        ])
        if (error) throw error
        resultNote = `Proposal "${p.title}" telah diajukan ke Board of Executive untuk voting.`
      } else if (action.type === 'update_work_schedule') {
        if (!profile?.id) throw new Error('Profil tidak ditemukan.')
        const removeSet = new Set(
          Array.isArray(p.remove_holiday_dates) ? p.remove_holiday_dates.map((d: any) => String(d).slice(0, 10)) : []
        )
        const mergedHolidays = (workSchedule.holidays || []).filter((h) => !removeSet.has(h.date))
        if (Array.isArray(p.add_holidays)) {
          for (const h of p.add_holidays) {
            const d = String(h?.date || '').slice(0, 10)
            if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
              const idx = mergedHolidays.findIndex((x) => x.date === d)
              const entry = { date: d, name: String(h?.name || 'Hari Libur').trim() || 'Hari Libur' }
              if (idx >= 0) mergedHolidays[idx] = entry
              else mergedHolidays.push(entry)
            }
          }
        }
        const saved = await updateWorkSchedule(
          {
            active_days: Array.isArray(p.active_days) && p.active_days.length > 0 ? p.active_days : workSchedule.active_days,
            window_start: p.window_start || workSchedule.window_start,
            window_end: p.window_end || workSchedule.window_end,
            enforce_checkin: typeof p.enforce_checkin === 'boolean' ? p.enforce_checkin : workSchedule.enforce_checkin,
            min_progress_chars: workSchedule.min_progress_chars,
            holidays: mergedHolidays,
          },
          profile.id
        )
        setWorkSchedule(saved)
        resultNote = `Jadwal jam kerja (${saved.window_start}-${saved.window_end} WIB) & ${saved.holidays.length} tanggal libur sudah diperbarui.`
      }

      updateThreadMessages(activeThreadId, (prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, actionStatus: 'executed', actionResultNote: resultNote } : m
        )
      )
      speakText(resultNote)
    } catch (err: any) {
      await showAlert('Gagal mengeksekusi aksi: ' + (err.message || 'Unknown error'), 'Error Eksekusi')
    } finally {
      setIsExecutingId(null)
    }
  }

  const cancelProposedAction = (msgId: string) => {
    if (!activeThreadId) return
    updateThreadMessages(activeThreadId, (prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, actionStatus: 'cancelled', actionResultNote: 'Dibatalkan oleh Direktur.' } : m
      )
    )
  }

  const handleLearnTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tplFile && !tplRawText.trim()) {
      await showAlert('Unggah file sample (.md / .docx / PDF / gambar) atau tempel teks dokumen terlebih dahulu.', 'Input Kosong')
      return
    }
    setIsLearning(true)
    try {
      const fd = new FormData()
      if (tplFile) fd.append('file', tplFile)
      if (tplRawText.trim()) fd.append('rawText', tplRawText.trim())
      if (tplName.trim()) fd.append('name', tplName.trim())
      fd.append('category', tplCategory)

      const res = await fetch(`${resolveApiBase()}/executive-agent/learn-template`, {
        method: 'POST',
        body: fd,
      })
      const learned = await res.json()
      if (!res.ok) throw new Error(learned.error || learned.message || `HTTP ${res.status}`)

      const { data: inserted, error } = await supabase
        .from('executive_doc_templates')
        .insert({
          name: learned.name,
          category: learned.category,
          sample_file_url: learned.sample_file_url || null,
          number_pattern: learned.number_pattern,
          style_guidelines: learned.style_guidelines,
          html_template: learned.html_template,
          is_active: true,
          created_by: profile?.id || null,
        })
        .select('*')
        .single()
      if (error) throw error

      setTemplates((prev) => [inserted as DocTemplate, ...prev])
      setTplName('')
      setTplRawText('')
      setTplFile(null)
      await showAlert(
        `Template "${inserted.name}" berhasil dipelajari dan disimpan ke Pustaka Dokumen.`,
        'Template Tersimpan'
      )
    } catch (err: any) {
      await showAlert('Gagal mempelajari sample dokumen: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsLearning(false)
    }
  }

  const handleDeleteTemplate = async (tpl: DocTemplate) => {
    const ok = await showConfirm(`Hapus template "${tpl.name}" dari pustaka AI?`, 'Hapus Template')
    if (!ok) return
    const { error } = await supabase.from('executive_doc_templates').delete().eq('id', tpl.id)
    if (error) {
      await showAlert('Gagal menghapus template: ' + error.message, 'Error')
      return
    }
    setTemplates((prev) => prev.filter((t) => t.id !== tpl.id))
  }

  const handleDeleteArchive = async (doc: GeneratedDoc) => {
    const ok = await showConfirm(`Hapus dokumen "${doc.title}" dari arsip?`, 'Hapus Dokumen')
    if (!ok) return
    const { error } = await supabase.from('executive_generated_docs').delete().eq('id', doc.id)
    if (error) {
      await showAlert('Gagal menghapus dokumen: ' + error.message, 'Error')
      return
    }
    setArchiveDocs((prev) => prev.filter((d) => d.id !== doc.id))
  }

  if (memberLoading || checkingAccess) {
    return (
      <div className="finance-workbench flex min-h-dvh items-center justify-center bg-[#F6F6F5] text-[#0B0B0D]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B0B0D]/15 border-t-[#0B0B0D]" />
      </div>
    )
  }

  if (!profile) return <Navigate to="/login" replace />
  if (profile.appRole === 'client') return <Navigate to="/portal" replace />

  if (!isDirector) {
    return (
      <div className="finance-workbench flex min-h-dvh items-center justify-center bg-[#F6F6F5] p-6 text-[#0B0B0D]">
        <div className="w-full max-w-md rounded-2xl border border-[#0B0B0D]/12 bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F6F6F5] text-[#0B0B0D]">
            <LockKey size={24} weight="bold" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-[#0B0B0D]">Akses Eksklusif Direktur Umum</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#4B4B52]">
            Mode Agentic Asisten Dirut terkunci khusus untuk Direktur Umum / Pemegang Saham Mayoritas (&gt; 51%) sesuai kebijakan Rinz Group.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold !text-white"
          >
            <ArrowLeft size={14} weight="bold" /> Kembali ke Dashboard
          </Link>
        </div>
      </div>
    )
  }

  const renderPromptBar = (centered: boolean) => (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void sendToAgent({ text: inputText })
      }}
      className={`w-full rounded-[28px] border border-[#0B0B0D]/12 bg-white px-3 py-2 shadow-sm transition-shadow focus-within:border-[#0B0B0D]/30 focus-within:shadow-md ${
        centered ? 'max-w-2xl' : 'mx-auto max-w-3xl'
      }`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveView('templates')}
          title="Ajarkan Sample Dokumen"
          aria-label="Ajarkan Sample Dokumen"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#4B4B52] transition-colors hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
        >
          <Plus size={19} weight="bold" />
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          disabled={isSending || isRecording}
          placeholder={
            isRecording
              ? 'Mendengarkan perintah suara... klik tombol merah untuk kirim.'
              : 'Tanya atau kasih arahan ke Rinz AI...'
          }
          style={{ outline: 'none', boxShadow: 'none', border: 'none' }}
          className="h-10 min-w-0 flex-1 !border-0 bg-transparent px-1 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52]/75 !outline-none !ring-0 !shadow-none focus:!border-0 focus:!outline-none focus:!ring-0"
        />

        <button
          type="button"
          disabled={isSending}
          onClick={() => void toggleRecording()}
          aria-label={isRecording ? 'Hentikan rekaman suara' : 'Rekam perintah suara'}
          title={isRecording ? 'Klik untuk kirim suara' : 'Bicara langsung (Jarvis Mode)'}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
            isRecording
              ? 'animate-pulse bg-red-600 text-white'
              : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
          } disabled:opacity-40`}
        >
          {isRecording ? <StopCircle size={20} weight="fill" /> : <Microphone size={19} weight="regular" />}
        </button>

        <button
          type="submit"
          disabled={isSending || isRecording || !inputText.trim()}
          aria-label="Kirim perintah"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B0B0D] text-white transition-opacity hover:opacity-90 disabled:opacity-25"
        >
          <ArrowUp size={18} weight="bold" />
        </button>
      </div>
    </form>
  )

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white text-[#0B0B0D]">
      {/* Sidebar Header */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <button
          type="button"
          onClick={startNewChat}
          className="flex items-center gap-2.5 text-left"
        >
          <img
            src="/assets/logo/RINZ.png"
            alt="Rinz Group"
            width={26}
            height={26}
            className="h-6 w-6 object-contain"
          />
          <span className="text-sm font-bold tracking-tight text-[#0B0B0D]">Rinz AI</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false)
            setMobileDrawerOpen(false)
          }}
          aria-label="Tutup sidebar"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
        >
          <SidebarSimple size={18} weight="regular" />
        </button>
      </div>

      {/* Primary Action: New Chat */}
      <div className="px-3 pt-1">
        <button
          type="button"
          onClick={startNewChat}
          className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
            activeView === 'chat' && !activeThreadId
              ? 'bg-[#0B0B0D] text-white'
              : 'bg-[#F6F6F5] text-[#0B0B0D] hover:bg-[#0B0B0D]/10'
          }`}
        >
          <NotePencil size={17} weight="regular" />
          <span>Percakapan baru</span>
        </button>
      </div>

      {/* AI Context Navigation */}
      <nav aria-label="Menu Konteks AI" className="mt-3 space-y-0.5 px-3">
        <button
          type="button"
          onClick={() => {
            setActiveView('templates')
            setMobileDrawerOpen(false)
          }}
          className={`flex min-h-[38px] w-full items-center justify-between rounded-xl px-3 text-xs font-medium transition-colors ${
            activeView === 'templates'
              ? 'bg-[#0B0B0D] text-white'
              : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <FileArrowUp size={16} weight={activeView === 'templates' ? 'fill' : 'regular'} />
            Pustaka Sample
          </span>
          <span className="text-[11px] opacity-70">{templates.length}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView('archive')
            setMobileDrawerOpen(false)
          }}
          className={`flex min-h-[38px] w-full items-center justify-between rounded-xl px-3 text-xs font-medium transition-colors ${
            activeView === 'archive'
              ? 'bg-[#0B0B0D] text-white'
              : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <FolderOpen size={16} weight={activeView === 'archive' ? 'fill' : 'regular'} />
            Arsip Dokumen
          </span>
          <span className="text-[11px] opacity-70">{archiveDocs.length}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowContextModal(true)
            setMobileDrawerOpen(false)
          }}
          className="flex min-h-[38px] w-full items-center justify-between rounded-xl px-3 text-xs font-medium text-[#4B4B52] transition-colors hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
        >
          <span className="flex items-center gap-2.5">
            <Database size={16} weight="regular" />
            Konteks Live
          </span>
          <span className="text-[11px] opacity-70">{employees.length} tim</span>
        </button>
      </nav>

      {/* Thread History ("Semua") */}
      <div className="mt-5 flex min-h-0 flex-1 flex-col border-t border-[#0B0B0D]/8 pt-4">
        <p className="px-5 text-[11px] font-semibold text-[#4B4B52]">Semua</p>
        <div className="mt-2 flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
          {threads.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-[#4B4B52]/70">Belum ada riwayat percakapan.</p>
          ) : (
            threads.map((t) => {
              const isSelected = activeView === 'chat' && activeThreadId === t.id
              return (
                <div
                  key={t.id}
                  className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                    isSelected
                      ? 'bg-[#0B0B0D]/8 font-semibold text-[#0B0B0D]'
                      : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveThreadId(t.id)
                      setActiveView('chat')
                      setMobileDrawerOpen(false)
                    }}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {t.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteThread(t.id)}
                    aria-label={`Hapus percakapan ${t.title}`}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#4B4B52] opacity-0 transition-opacity hover:bg-white hover:text-red-600 group-hover:opacity-100"
                  >
                    <Trash size={13} />
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Sidebar Footer: Director Profile + Back to Dashboard */}
      <div className="shrink-0 space-y-2 border-t border-[#0B0B0D]/8 p-3">
        <div className="flex items-center gap-2.5 px-2 py-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0B0B0D] text-xs font-bold text-white">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt={profile.name} className="h-full w-full object-cover" />
            ) : (
              profile.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#0B0B0D]">{profile.name}</p>
            <p className="truncate text-[10px] text-[#4B4B52]">Direktur Umum</p>
          </div>
        </div>
        <Link
          to="/"
          className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-[#0B0B0D]/14 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:!text-white"
        >
          <ArrowLeft size={14} weight="bold" />
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>
    </div>
  )

  return (
    <div className="finance-workbench flex h-dvh w-full overflow-hidden bg-[#F6F6F5] text-[#0B0B0D]">
      {/* DESKTOP LEFT SIDEBAR */}
      {sidebarOpen && (
        <aside className="hidden w-[264px] shrink-0 border-r border-[#0B0B0D]/10 md:block">
          {sidebarContent}
        </aside>
      )}

      {/* MOBILE SLIDE-OVER SIDEBAR */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/40 md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="h-full w-[280px] max-w-[85vw] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* MAIN STAGE */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimalist Gemini-style Topbar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu AI"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#0B0B0D] hover:bg-white md:hidden"
            >
              <List size={20} weight="bold" />
            </button>
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka sidebar AI"
                className="hidden h-9 w-9 items-center justify-center rounded-lg text-[#0B0B0D] hover:bg-white md:flex"
              >
                <SidebarSimple size={19} weight="regular" />
              </button>
            )}
            <span className="text-sm font-bold tracking-tight text-[#0B0B0D]">
              {activeView === 'templates'
                ? 'Pustaka Sample Dokumen'
                : activeView === 'archive'
                ? 'Arsip Dokumen Resmi'
                : 'Rinz Executive AI'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (ttsEnabled) stopAudio()
                setTtsEnabled((v) => !v)
              }}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                ttsEnabled
                  ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                  : 'border-[#0B0B0D]/14 bg-white text-[#4B4B52] hover:text-[#0B0B0D]'
              }`}
            >
              {ttsEnabled ? <SpeakerHigh size={14} weight="bold" /> : <SpeakerSlash size={14} weight="bold" />}
              <span className="hidden sm:inline">{ttsEnabled ? 'Suara Aktif' : 'Bisu'}</span>
            </button>

            <Link
              to="/"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#0B0B0D]/14 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:!text-white md:hidden"
            >
              <ArrowLeft size={13} weight="bold" />
              <span>Dashboard</span>
            </Link>
          </div>
        </header>

        {/* VIEW 1: CHAT (GEMINI EMPTY STATE OR ACTIVE STREAM) */}
        {activeView === 'chat' && (
          <>
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-4 pb-16">
                <div className="w-full max-w-2xl text-center">
                  <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#0B0B0D]/10 bg-white px-3 py-1 text-[11px] font-semibold text-[#4B4B52]">
                    <Sparkle size={13} weight="fill" className="text-[#0B0B0D]" />
                    <span>Jarvis Mode · Persetujuan Wajib 1 Klik</span>
                  </div>
                  <h1 className="text-3xl font-bold tracking-tight text-[#0B0B0D] sm:text-4xl">
                    {getWibGreeting()}, {firstName}!
                  </h1>
                </div>

                <div className="mt-7 w-full flex justify-center">{renderPromptBar(true)}</div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={isSending || isRecording}
                      onClick={() => void sendToAgent({ text: item.prompt })}
                      className="rounded-full border border-[#0B0B0D]/12 bg-white px-4 py-2 text-xs font-medium text-[#4B4B52] transition-colors hover:border-[#0B0B0D]/30 hover:text-[#0B0B0D] disabled:opacity-40"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                  <div className="mx-auto max-w-3xl space-y-6 pb-6">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        {msg.role === 'user' ? (
                          <div className="max-w-[85%] rounded-2xl bg-[#0B0B0D] px-4 py-3 text-sm leading-relaxed text-white break-words [overflow-wrap:anywhere]">
                            {msg.viaVoice && (
                              <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-70">
                                <Microphone size={12} weight="fill" /> Perintah Suara
                              </span>
                            )}
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        ) : (
                          <div className="flex w-full items-start gap-3">
                            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0B0B0D]/12 bg-white text-[#0B0B0D]">
                              <Sparkle size={14} weight="fill" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-3">
                              {msg.usedTools && msg.usedTools.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {msg.usedTools.map((t, idx) => (
                                    <span
                                      key={`${t.name}-${idx}`}
                                      className="inline-flex items-center gap-1 rounded-full border border-[#0B0B0D]/12 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#4B4B52]"
                                    >
                                      {t.name === 'web_search' ? 'Web Search' : 'HTTP Fetch'}: {t.label}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#0B0B0D] break-words [overflow-wrap:anywhere]">
                                {msg.content}
                              </p>

                              {/* MANDATORY APPROVAL CARD */}
                              {msg.proposedAction && (
                                <div className="w-full rounded-2xl border border-[#0B0B0D]/15 bg-white p-4 shadow-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B0B0D]/10 pb-2.5">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0B0B0D]">
                                      <Sparkle size={14} weight="fill" />
                                      Usulan Aksi: {msg.proposedAction.type.replace(/_/g, ' ')}
                                    </span>
                                    <span
                                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                        msg.actionStatus === 'executed'
                                          ? 'bg-[#0B0B0D] text-white'
                                          : msg.actionStatus === 'cancelled'
                                          ? 'bg-[#F6F6F5] text-[#4B4B52]'
                                          : 'border border-[#0B0B0D]/20 bg-[#F6F6F5] text-[#0B0B0D]'
                                      }`}
                                    >
                                      {msg.actionStatus === 'executed'
                                        ? 'Dieksekusi'
                                        : msg.actionStatus === 'cancelled'
                                        ? 'Dibatalkan'
                                        : 'Menunggu Persetujuan'}
                                    </span>
                                  </div>

                                  <p className="mt-2.5 text-xs font-medium text-[#0B0B0D]">
                                    {msg.proposedAction.summary}
                                  </p>

                                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-xl bg-[#F6F6F5] p-3 text-xs text-[#4B4B52] sm:grid-cols-2">
                                    {Object.entries(msg.proposedAction.payload || {})
                                      .filter(([k, v]) => k !== 'rendered_html' && v !== null && v !== '')
                                      .slice(0, 8)
                                      .map(([k, v]) => (
                                        <div key={k} className="truncate">
                                          <span className="font-semibold text-[#0B0B0D]">
                                            {k.replace(/_/g, ' ')}:
                                          </span>{' '}
                                          {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                                        </div>
                                      ))}
                                  </div>

                                  {msg.proposedAction.payload?.rendered_html && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewDoc({
                                          title: msg.proposedAction?.payload?.title || 'Pratinjau Dokumen',
                                          docNumber: msg.proposedAction?.payload?.doc_number,
                                          html: msg.proposedAction?.payload?.rendered_html,
                                        })
                                      }
                                      className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B0B0D] underline underline-offset-4 hover:opacity-75"
                                    >
                                      <FileText size={14} /> Pratinjau Dokumen A4
                                    </button>
                                  )}

                                  {msg.actionStatus === 'pending' && (
                                    <div className="mt-3.5 flex flex-wrap gap-2">
                                      <button
                                        type="button"
                                        disabled={isExecutingId === msg.id}
                                        onClick={() => void executeApprovedAction(msg.id, msg.proposedAction!)}
                                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                                      >
                                        <Check size={14} weight="bold" />
                                        <span>{isExecutingId === msg.id ? 'Menjalankan...' : 'Setujui & Eksekusi'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isExecutingId === msg.id}
                                        onClick={() => cancelProposedAction(msg.id)}
                                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#0B0B0D]/15 bg-white px-4 text-xs font-semibold text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
                                      >
                                        <X size={14} weight="bold" />
                                        <span>Batal</span>
                                      </button>
                                    </div>
                                  )}

                                  {msg.actionResultNote && (
                                    <p className="mt-2.5 text-xs font-semibold text-[#0B0B0D]">
                                      {msg.actionResultNote}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    {isSending && (
                      <div className="flex items-center gap-3 text-xs text-[#4B4B52]">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#0B0B0D]/12 bg-white text-[#0B0B0D]">
                          <Sparkle size={14} weight="fill" className="animate-pulse" />
                        </div>
                        <span>Asisten Dirut sedang berpikir...</span>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                </div>

                {/* Sticky Bottom Pill Prompt Bar */}
                <div className="shrink-0 bg-gradient-to-t from-[#F6F6F5] via-[#F6F6F5] to-transparent px-4 pt-2 pb-4 sm:px-6">
                  {renderPromptBar(false)}
                </div>
              </>
            )}
          </>
        )}

        {/* VIEW 2: PUSTAKA SAMPLE DOKUMEN */}
        {activeView === 'templates' && (
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleLearnTemplate}
                className="space-y-4 rounded-2xl border border-[#0B0B0D]/10 bg-white p-6 lg:col-span-5"
              >
                <div>
                  <h2 className="text-base font-bold text-[#0B0B0D]">Ajarkan Sample Dokumen Baru</h2>
                  <p className="mt-1 text-xs text-[#4B4B52]">
                    Unggah file Markdown (.md), Word (.docx), PDF, atau gambar dokumen resmi agar AI meniru kop, penomoran, dan gaya hukumnya.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#0B0B0D]">Nama Template (Opsional)</label>
                  <input
                    type="text"
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="mis. Kontrak Retainer IT Rinz Group"
                    className="h-10 w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#0B0B0D]">Kategori Dokumen</label>
                  <CustomSelect value={tplCategory} onChange={setTplCategory} options={DOC_CATEGORIES} />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#0B0B0D]">Unggah File Sample (.md / .docx / PDF / Gambar)</label>
                  <input
                    type="file"
                    accept=".md,.markdown,.txt,.docx,.pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => setTplFile(e.target.files?.[0] || null)}
                    className="block w-full rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-3 text-xs text-[#0B0B0D] file:mr-3 file:rounded-md file:border-0 file:bg-[#0B0B0D] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#0B0B0D]">Atau Tempel Teks Sample Dokumen</label>
                  <textarea
                    rows={5}
                    value={tplRawText}
                    onChange={(e) => setTplRawText(e.target.value)}
                    placeholder="Tempel isi surat / kontrak contoh di sini jika tidak mengunggah file..."
                    className="w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] p-3 text-xs text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLearning}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <FileArrowUp size={16} weight="bold" />
                  <span>{isLearning ? 'AI Sedang Mempelajari Sample...' : 'Pelajari & Simpan Template'}</span>
                </button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                {templates.length === 0 ? (
                  <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-8 text-center text-xs text-[#4B4B52]">
                    Belum ada template sample. Unggah sample dokumen pertama Anda di sebelah kiri agar AI meniru standar dokumen Rinz Group 100%.
                  </div>
                ) : (
                  templates.map((tpl) => (
                    <div key={tpl.id} className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <span className="rounded-md bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4B4B52]">
                            {tpl.category}
                          </span>
                          <h3 className="mt-1.5 text-sm font-bold text-[#0B0B0D]">{tpl.name}</h3>
                          <p className="mt-0.5 text-xs text-[#4B4B52]">Pola Nomor: {tpl.number_pattern}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({ title: tpl.name, docNumber: tpl.number_pattern, html: tpl.html_template })
                            }
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                          >
                            <FileText size={14} /> Pratinjau
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTemplate(tpl)}
                            aria-label={`Hapus template ${tpl.name}`}
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-red-600"
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      </div>
                      {tpl.style_guidelines && (
                        <p className="mt-3 rounded-lg bg-[#F6F6F5] p-3 text-xs leading-relaxed text-[#4B4B52]">
                          {tpl.style_guidelines}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: ARSIP DOKUMEN RESMI */}
        {activeView === 'archive' && (
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto max-w-4xl rounded-2xl border border-[#0B0B0D]/10 bg-white">
              {archiveDocs.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#4B4B52]">
                  Belum ada dokumen resmi yang dihasilkan. Minta Asisten Dirut membuat surat tugas, MoU, memo, atau kontrak klien.
                </div>
              ) : (
                <div className="divide-y divide-[#0B0B0D]/8">
                  {archiveDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4B4B52]">
                            {doc.category}
                          </span>
                          {doc.doc_number && (
                            <span className="text-xs font-semibold text-[#4B4B52]">{doc.doc_number}</span>
                          )}
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-[#0B0B0D]">{doc.title}</h3>
                        <p className="mt-0.5 text-[11px] text-[#4B4B52]">
                          Dibuat {new Date(doc.created_at).toLocaleString('id-ID')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({ title: doc.title, docNumber: doc.doc_number, html: doc.rendered_html })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:opacity-90"
                        >
                          <Printer size={14} weight="bold" /> Preview &amp; Cetak PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteArchive(doc)}
                          aria-label={`Hapus dokumen ${doc.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-red-600"
                        >
                          <Trash size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* LIVE CONTEXT MODAL */}
      {showContextModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konteks Real-Time Aktif"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setShowContextModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#0B0B0D]/12 bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#0B0B0D]/10 pb-3">
              <h2 className="text-sm font-bold text-[#0B0B0D]">Konteks Real-Time Aktif</h2>
              <button
                type="button"
                onClick={() => setShowContextModal(false)}
                aria-label="Tutup konteks"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B4B52] hover:bg-[#F6F6F5]"
              >
                <X size={16} weight="bold" />
              </button>
            </div>
            <p className="mt-2.5 text-xs text-[#4B4B52]">
              Data yang dibaca langsung oleh Asisten Dirut saat menjawab dan mengeksekusi perintah.
            </p>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-[#0B0B0D]/8 pb-2">
                <dt className="text-[#4B4B52]">Karyawan Aktif</dt>
                <dd className="font-bold text-[#0B0B0D]">{employees.length} orang</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0B0B0D]/8 pb-2">
                <dt className="text-[#4B4B52]">Hadir Hari Ini (WIB)</dt>
                <dd className="font-bold text-[#0B0B0D]">{String(opsSummary.checked_in_today ?? 0)} orang</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0B0B0D]/8 pb-2">
                <dt className="text-[#4B4B52]">Klien CRM Terdaftar</dt>
                <dd className="font-bold text-[#0B0B0D]">{accounts.length} akun</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0B0B0D]/8 pb-2">
                <dt className="text-[#4B4B52]">Tiket Aktif</dt>
                <dd className="font-bold text-[#0B0B0D]">{String(opsSummary.open_tickets_count ?? 0)} tiket</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#4B4B52]">Template Sample Dipelajari</dt>
                <dd className="font-bold text-[#0B0B0D]">{templates.length} template</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* A4 DOCUMENT PREVIEW & PRINT MODAL */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Dokumen A4"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#0B0B0D]/15 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#0B0B0D]/10 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#0B0B0D]">{previewDoc.title}</h3>
                {previewDoc.docNumber && (
                  <p className="text-xs text-[#4B4B52]">{previewDoc.docNumber}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPrintWindow(previewDoc.title, previewDoc.html)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:opacity-90"
                >
                  <Printer size={15} weight="bold" /> Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="Tutup pratinjau"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#F6F6F5] p-6">
              <div
                className="mx-auto min-h-[700px] max-w-[210mm] rounded-lg border border-[#0B0B0D]/12 bg-white p-10 text-[#0B0B0D] shadow-xs"
                dangerouslySetInnerHTML={{ __html: previewDoc.html }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
