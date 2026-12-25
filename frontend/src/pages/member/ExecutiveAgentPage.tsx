import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  Check,
  FileArrowUp,
  FileText,
  FolderOpen,
  LockKey,
  Microphone,
  PaperPlaneTilt,
  Printer,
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
import { fetchTeamAttendanceByDate, getWibParts } from '../../services/attendance'
import { sendPushNotification } from '../../services/notify'
import { CustomSelect } from '../../components/ui/CustomSelect'

type ExecTab = 'jarvis' | 'templates' | 'archive'

type ProposedAction = {
  type: 'delegate_mission' | 'create_contract' | 'generate_document' | 'broadcast_announcement'
  summary: string
  payload: Record<string, any>
}

type ChatTurn = {
  id: string
  role: 'user' | 'assistant'
  content: string
  viaVoice?: boolean
  proposedAction?: ProposedAction | null
  actionStatus?: 'pending' | 'executed' | 'cancelled'
  actionResultNote?: string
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

function resolveApiBase(): string {
  const isLocalHost =
    typeof window !== 'undefined' &&
    !Capacitor.isNativePlatform() &&
    (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
  const defaultApi = isLocalHost ? 'http://localhost:4000/api' : 'https://api.rinzgroup.biz.id/api'
  const raw = (import.meta.env.VITE_API_BASE_URL || defaultApi).replace(/\/$/, '')
  return raw.endsWith('/api') ? raw : `${raw}/api`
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
  const { profile } = useMember()
  const { showAlert, showConfirm } = useUI()

  const [checkingAccess, setCheckingAccess] = useState(true)
  const [isDirector, setIsDirector] = useState(false)
  const [tab, setTab] = useState<ExecTab>('jarvis')

  // Live organization context
  const [employees, setEmployees] = useState<Array<{ id: string; name: string; position: string; app_role: string }>>([])
  const [positions, setPositions] = useState<Array<{ id: string; title: string; category: string }>>([])
  const [accounts, setAccounts] = useState<Array<{ id: string; name: string; code: string }>>([])
  const [opsSummary, setOpsSummary] = useState<Record<string, unknown>>({})
  const [templates, setTemplates] = useState<DocTemplate[]>([])
  const [archiveDocs, setArchiveDocs] = useState<GeneratedDoc[]>([])

  // Jarvis chat + voice state
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Halo Direktur. Saya siap menerima perintah suara maupun teks untuk cek operasional hari ini, mendelegasikan misi, menyusun kontrak klien, atau menerbitkan dokumen resmi sesuai standar Rinz Group. Setiap aksi tulis tetap menunggu persetujuan Anda.',
    },
  ])
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isExecutingId, setIsExecutingId] = useState<string | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [ttsEnabled, setTtsEnabled] = useState(true)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const chatEndRef = useRef<HTMLDivElement>(null)

  // Template learning state
  const [tplName, setTplName] = useState('')
  const [tplCategory, setTplCategory] = useState('kontrak')
  const [tplRawText, setTplRawText] = useState('')
  const [tplFile, setTplFile] = useState<File | null>(null)
  const [isLearning, setIsLearning] = useState(false)

  // Preview modal
  const [previewDoc, setPreviewDoc] = useState<{ title: string; docNumber?: string; html: string } | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && previewDoc) setPreviewDoc(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [previewDoc])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const loadExecutiveData = async () => {
    const today = getWibParts().dateStr
    const [empRes, posRes, accList, attList, openTicketsRes, unpaidInvRes, tplRes, docRes] =
      await Promise.all([
        supabase
          .from('employee_profiles')
          .select('id, name, app_role, job_positions(title)')
          .eq('is_approved', true)
          .neq('app_role', 'client')
          .order('name'),
        supabase.from('job_positions').select('id, title, category').order('title'),
        fetchAccounts().catch(() => []),
        fetchTeamAttendanceByDate(today).catch(() => []),
        supabase.from('tickets').select('id, status').in('status', ['open', 'in_progress']),
        supabase.from('invoices').select('total_idr, status').in('status', ['draft', 'sent', 'overdue']),
        supabase.from('executive_doc_templates').select('*').order('created_at', { ascending: false }),
        supabase.from('executive_generated_docs').select('*').order('created_at', { ascending: false }).limit(50),
      ])

    const empMapped = (empRes.data || []).map((e: any) => ({
      id: e.id,
      name: e.name,
      app_role: e.app_role || 'delivery_staff',
      position: Array.isArray(e.job_positions) ? e.job_positions[0]?.title || '-' : e.job_positions?.title || '-',
    }))
    setEmployees(empMapped)
    setPositions((posRes.data || []) as Array<{ id: string; title: string; category: string }>)
    setAccounts(accList.map((a) => ({ id: a.id, name: a.name, code: a.code })))

    const unpaidTotal = (unpaidInvRes.data || []).reduce((sum: number, i: any) => sum + Number(i.total_idr || 0), 0)
    const checkedInIds = new Set(attList.map((a) => a.employee_id))
    setOpsSummary({
      date_wib: today,
      total_active_employees: empMapped.length,
      checked_in_today: attList.length,
      completed_progress_today: attList.filter((a) => a.status === 'completed').length,
      not_checked_in_names: empMapped.filter((e) => !checkedInIds.has(e.id)).map((e) => e.name),
      open_tickets_count: (openTicketsRes.data || []).length,
      unpaid_invoices_count: (unpaidInvRes.data || []).length,
      unpaid_invoices_total_idr: unpaidTotal,
    })

    if (!tplRes.error && tplRes.data) setTemplates(tplRes.data as DocTemplate[])
    if (!docRes.error && docRes.data) setArchiveDocs(docRes.data as GeneratedDoc[])
  }

  useEffect(() => {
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

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = 'id-ID'
      utter.rate = 1.04
      window.speechSynthesis.speak(utter)
    } catch {
      // Ignore TTS errors on unsupported devices
    }
  }

  const buildContextPayload = () => ({
    directorName: profile?.name || 'Direktur Umum',
    employees,
    positions,
    accounts,
    opsSummary,
    templates: templates.map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      number_pattern: t.number_pattern,
      style_guidelines: t.style_guidelines,
      html_template: t.html_template,
    })),
  })

  const sendToAgent = async (opts: { text?: string; audioBlob?: Blob; mimeType?: string }) => {
    const cleanText = (opts.text || '').trim()
    if (!cleanText && !opts.audioBlob) return
    setIsSending(true)

    const userMsgId = 'u-' + Date.now()
    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        content: cleanText || 'Memproses perintah suara...',
        viaVoice: Boolean(opts.audioBlob),
      },
    ])
    setInputText('')

    try {
      const historyPayload = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }))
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
        setMessages((prev) =>
          prev.map((m) => (m.id === userMsgId ? { ...m, content: data.transcript } : m))
        )
      }

      const replyText = String(data.reply || 'Siap, perintah telah diproses.')
      setMessages((prev) => [
        ...prev,
        {
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: replyText,
          proposedAction: data.proposed_action || null,
          actionStatus: data.proposed_action ? 'pending' : undefined,
        },
      ])
      speakText(replyText)
    } catch (err: any) {
      setMessages((prev) => [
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
    setIsExecutingId(msgId)
    try {
      const p = action.payload || {}
      let resultNote = 'Aksi berhasil dieksekusi.'

      if (action.type === 'delegate_mission') {
        const targetType = p.target_type || (p.target_employee_id ? 'individual' : p.target_position_id ? 'position' : 'global')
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
          `Direktur Umum menugaskan misi baru. Cek detailnya di menu Work & Missions.`,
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
      }

      setMessages((prev) =>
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
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, actionStatus: 'cancelled', actionResultNote: 'Dibatalkan oleh Direktur.' } : m
      )
    )
  }

  const handleLearnTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tplFile && !tplRawText.trim()) {
      await showAlert('Unggah file sample (PDF/gambar) atau tempel teks dokumen terlebih dahulu.', 'Input Kosong')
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
      await showAlert(`Template "${inserted.name}" berhasil dipelajari dan disimpan ke Pustaka Dokumen.`, 'Template Tersimpan')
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

  if (checkingAccess) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#0B0B0D]/15 border-t-[#0B0B0D]" />
      </div>
    )
  }

  if (!isDirector) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#0B0B0D]/12 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F6F6F5] text-[#0B0B0D]">
          <LockKey size={24} weight="bold" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-[#0B0B0D]">Akses Eksklusif Direktur Umum</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#4B4B52]">
          Modul Asisten AI Agentic Dirut terkunci khusus untuk Direktur Umum / Pemegang Saham Mayoritas (&gt; 51%) sesuai kebijakan tata kelola Rinz Group.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Executive Command Center</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Asisten AI Dirut (Jarvis Mode)
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Perintah suara atau teks untuk delegasi tugas, kontrak klien, dan dokumen resmi berstandar Rinz Group dengan persetujuan 1 klik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (ttsEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel()
              setTtsEnabled((v) => !v)
            }}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
              ttsEnabled
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#4B4B52] hover:text-[#0B0B0D]'
            }`}
          >
            {ttsEnabled ? <SpeakerHigh size={16} weight="bold" /> : <SpeakerSlash size={16} weight="bold" />}
            <span>{ttsEnabled ? 'Suara Jarvis: Aktif' : 'Suara Jarvis: Bisu'}</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Tab Asisten Dirut" className="inline-flex flex-wrap rounded-lg border border-[#0B0B0D]/12 bg-white p-1">
        {[
          { id: 'jarvis' as ExecTab, label: 'Asisten Jarvis', Icon: Sparkle },
          { id: 'templates' as ExecTab, label: `Pustaka Sample (${templates.length})`, Icon: FileArrowUp },
          { id: 'archive' as ExecTab, label: `Arsip Dokumen (${archiveDocs.length})`, Icon: FolderOpen },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-md px-3.5 text-xs font-semibold transition-colors ${
              tab === item.id
                ? 'bg-[#0B0B0D] text-white'
                : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
            }`}
          >
            <item.Icon size={15} weight={tab === item.id ? 'fill' : 'regular'} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: JARVIS VOICE & TEXT AGENT */}
      {tab === 'jarvis' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col rounded-2xl border border-[#0B0B0D]/10 bg-white lg:col-span-8">
            <div className="max-h-[540px] flex-1 space-y-4 overflow-y-auto p-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#0B0B0D] text-white'
                        : 'border border-[#0B0B0D]/10 bg-[#F6F6F5] text-[#0B0B0D]'
                    }`}
                  >
                    {msg.viaVoice && (
                      <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-70">
                        <Microphone size={12} weight="fill" /> Perintah Suara
                      </span>
                    )}
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>

                  {/* MANDATORY APPROVAL CARD */}
                  {msg.proposedAction && (
                    <div className="mt-2.5 w-full max-w-[92%] rounded-xl border border-[#0B0B0D]/20 bg-white p-4 shadow-xs">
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

                      <p className="mt-2.5 text-xs font-medium text-[#0B0B0D]">{msg.proposedAction.summary}</p>

                      <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-lg bg-[#F6F6F5] p-3 text-xs text-[#4B4B52] sm:grid-cols-2">
                        {Object.entries(msg.proposedAction.payload || {})
                          .filter(([k, v]) => k !== 'rendered_html' && v !== null && v !== '')
                          .slice(0, 8)
                          .map(([k, v]) => (
                            <div key={k} className="truncate">
                              <span className="font-semibold text-[#0B0B0D]">{k.replace(/_/g, ' ')}:</span>{' '}
                              {String(v)}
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
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            <Check size={14} weight="bold" />
                            <span>{isExecutingId === msg.id ? 'Menjalankan...' : 'Setujui & Eksekusi'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isExecutingId === msg.id}
                            onClick={() => cancelProposedAction(msg.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/15 bg-white px-4 text-xs font-semibold text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
                          >
                            <X size={14} weight="bold" />
                            <span>Batal</span>
                          </button>
                        </div>
                      )}

                      {msg.actionResultNote && (
                        <p className="mt-2.5 text-xs font-semibold text-[#0B0B0D]">{msg.actionResultNote}</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Prompts + Voice & Text Composer */}
            <div className="border-t border-[#0B0B0D]/10 p-4">
              <div className="mb-3 flex flex-wrap gap-1.5">
                {[
                  'Laporan singkat absen hari ini, tiket aktif, dan total piutang.',
                  'Delegasikan misi audit sistem ke tim dengan deadline 3 hari lagi.',
                  'Buatkan draf Surat Tugas resmi sesuai standar Rinz Group.',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending || isRecording}
                    onClick={() => void sendToAgent({ text: prompt })}
                    className="rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] px-2.5 py-1.5 text-[11px] font-medium text-[#4B4B52] transition-colors hover:border-[#0B0B0D]/30 hover:text-[#0B0B0D] disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void sendToAgent({ text: inputText })
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => void toggleRecording()}
                  aria-label={isRecording ? 'Hentikan rekaman suara' : 'Rekam perintah suara'}
                  title={isRecording ? 'Klik untuk kirim suara' : 'Klik untuk bicara (Jarvis Mode)'}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isRecording
                      ? 'animate-pulse bg-red-600 text-white'
                      : 'bg-[#0B0B0D] text-white hover:opacity-90'
                  } disabled:opacity-50`}
                >
                  {isRecording ? <StopCircle size={22} weight="fill" /> : <Microphone size={20} weight="fill" />}
                </button>

                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isSending || isRecording}
                  placeholder={
                    isRecording
                      ? 'Mendengarkan suara Anda... klik tombol merah untuk kirim.'
                      : 'Tulis perintah atau tekan ikon mikrofon untuk mode suara...'
                  }
                  className="h-11 min-w-0 flex-1 rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52]/70 focus:border-[#0B0B0D] focus:bg-white focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={isSending || isRecording || !inputText.trim()}
                  aria-label="Kirim perintah"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#0B0B0D]/15 bg-white text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:text-white disabled:opacity-40"
                >
                  <PaperPlaneTilt size={18} weight="fill" />
                </button>
              </form>
            </div>
          </div>

          {/* Right Context Snapshot */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-5">
              <h2 className="text-sm font-bold text-[#0B0B0D]">Konteks Real-Time Aktif</h2>
              <p className="mt-1 text-xs text-[#4B4B52]">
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

            <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-5">
              <h2 className="text-sm font-bold text-[#0B0B0D]">Aturan Pengamanan Aksi</h2>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#4B4B52]">
                <li>1. Semua perintah tulis selalu memunculkan kartu persetujuan sebelum masuk database.</li>
                <li>2. Dokumen & kontrak meniru 100% template dari tab Pustaka Sample.</li>
                <li>3. Riwayat dokumen resmi tersimpan permanen di tab Arsip Dokumen dan bisa dicetak A4.</li>
              </ul>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: PUSTAKA SAMPLE DOKUMEN */}
      {tab === 'templates' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleLearnTemplate}
            className="space-y-4 rounded-2xl border border-[#0B0B0D]/10 bg-white p-6 lg:col-span-5"
          >
            <div>
              <h2 className="text-base font-bold text-[#0B0B0D]">Ajarkan Sample Dokumen Baru</h2>
              <p className="mt-1 text-xs text-[#4B4B52]">
                Unggah PDF/gambar dokumen resmi atau tempel teksnya. AI akan mengekstrak kop, nomor surat, gaya hukum, dan layout A4 agar ditiru 100%.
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
              <label className="text-xs font-semibold text-[#0B0B0D]">Unggah File Sample (PDF / PNG / JPG)</label>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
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
                <div
                  key={tpl.id}
                  className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-5"
                >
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
      )}

      {/* TAB 3: ARSIP DOKUMEN RESMI */}
      {tab === 'archive' && (
        <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white">
          {archiveDocs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#4B4B52]">
              Belum ada dokumen resmi yang dihasilkan. Minta Asisten Jarvis membuat surat tugas, MoU, memo, atau kontrak klien.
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
