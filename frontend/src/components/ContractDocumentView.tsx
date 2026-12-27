import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  ChatCircleText,
  Check,
  CheckCircle,
  Eraser,
  LockSimple,
  PenNib,
  PencilSimple,
  Printer,
  ShieldCheck,
  Sparkle,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react'
import { formatIDR } from '../services/finance'
import {
  cancelContractDeletionRequest,
  confirmContractDeletion,
  fetchContractComments,
  postContractComment,
  requestContractDeletion,
  resolveContractRevision,
  signClientContract,
  signRinzContract,
  updateContract,
} from '../services/psa'
import { useMember } from '../context/MemberContext'
import { useUI } from '../context/UIContext'
import type { Contract, ContractComment, ContractTerms, ExternalBusinessAsset, IpOwnershipMode } from '../types/psa'

export const DEFAULT_CONTRACT_TERMS: Required<ContractTerms> = {
  scope_items:
    '1. Pemeliharaan rutin, perbaikan bug, dan pembaruan fitur minor sesuai katalog layanan.\n2. Pemantauan stabilitas sistem dan dukungan teknis melalui Client Portal resmi.\n3. Laporan progres berkala dan dokumentasi setiap pekerjaan yang diselesaikan.',
  out_of_scope_policy:
    'Pekerjaan di luar ruang lingkup utama atau melebihi kuota bulanan hanya akan dikerjakan setelah kedua belah pihak menyepakati estimasi waktu dan biaya secara tertulis terlebih dahulu (tidak ada tagihan mendadak).',
  rinz_responsibilities:
    '1. Menjaga kualitas pengerjaan, keamanan sistem, dan memenuhi target waktu respons SLA.\n2. Memberikan transparansi progres, jam kerja, dan laporan keuangan/bagi hasil secara terbuka.\n3. Menanggapi masukan serta permintaan revisi dari Pihak Kedua secara konstruktif.',
  client_responsibilities:
    '1. Menyediakan akses, materi, informasi, dan umpan balik yang dibutuhkan tepat waktu agar jadwal tidak terhambat.\n2. Berhak meninjau hasil pekerjaan, mengajukan catatan diskusi, serta meminta klarifikasi tagihan.\n3. Melaksanakan komitmen pembayaran atau rekonsiliasi bagi hasil sesuai termin yang disepakati.',
  payment_terms:
    'Tagihan diterbitkan secara transparan melalui ERP Billing Rinz Group dengan termin pembayaran Net 14 hari kalender sejak invoice diterima. Untuk skema bagi hasil, rekonsiliasi omzet/profit dilakukan bersama setiap akhir bulan sebelum penarikan.',
  late_payment_policy:
    'Apabila pembayaran melewati jatuh tempo, diberikan masa tenggang (grace period) 7 hari kalender disertai pengingat tertulis. Jika melewati masa tenggang tanpa kesepakatan penjadwalan ulang, PIHAK PERTAMA berhak mengenakan denda keterlambatan sebesar 1% per minggu (maksimal 5% dari nilai tagihan) dan/atau menangguhkan sementara layanan non-darurat hingga kewajiban diselesaikan.',
  revenue_share_pct: 0,
  revenue_share_basis: 'gross_revenue',
  revenue_share_label: '',
  ip_ownership_mode: 'client_full',
  nda_duration_years: 2,
  termination_notice_days: 30,
  included_service_ids: [],
  full_markdown: '',
}

const REVISION_FIELD_OPTIONS = [
  { value: '', label: 'Diskusi Umum (Tanpa Ubah Isi Otomatis)' },
  { value: 'scope_items', label: 'Bab 2: Ruang Lingkup & Deliverables (In-Scope)' },
  { value: 'out_of_scope_policy', label: 'Bab 2: Aturan Di Luar Scope (Out-of-Scope)' },
  { value: 'rinz_responsibilities', label: 'Bab 3: Tanggung Jawab Rinz Group' },
  { value: 'client_responsibilities', label: 'Bab 3: Tanggung Jawab Klien' },
  { value: 'revenue_share_pct', label: 'Bab 4: Persentase Bagi Hasil Rinz (%)' },
  { value: 'payment_terms', label: 'Bab 4: Termin Pembayaran & Rekonsiliasi' },
  { value: 'late_payment_policy', label: 'Bab 4: Konsekuensi Keterlambatan Pembayaran' },
  { value: 'ip_ownership_mode', label: 'Bab 5: Skema Kepemilikan HKI / IP' },
  { value: 'nda_duration_years', label: 'Bab 5: Durasi Mutual NDA (Tahun)' },
  { value: 'termination_notice_days', label: 'Bab 6: Notice Pengakhiran (Hari)' },
  { value: 'custom_clauses', label: 'Bab 6: Ketentuan Khusus / Addendum' },
]

function ipOwnershipCopy(mode: IpOwnershipMode, clientName: string, linkedAsset?: ExternalBusinessAsset): string {
  if (mode === 'joint_revenue_share') {
    return `Seluruh aset digital, kode sumber, dan pengembangan yang dihasilkan dalam skema kemitraan ini dimiliki secara bersama (Joint IP) antara Rinz Group Inovasi dan ${clientName} sesuai proporsi kemitraan${
      linkedAsset ? ` (${Number(linkedAsset.ownership_pct)}% porsi Rinz Group pada ${linkedAsset.name})` : ''
    }, dan pemanfaatannya di luar ekosistem bersama wajib disepakati tertulis oleh kedua belah pihak.`
  }
  if (mode === 'rinz_licensed') {
    return `Komponen inti, kerangka kerja, dan platform milik Rinz Group Inovasi tetap menjadi Hak Kekayaan Intelektual PIHAK PERTAMA, sementara ${clientName} memperoleh lisensi penggunaan penuh non-eksklusif selama masa kerja sama aktif untuk seluruh kebutuhan operasional bisnisnya.`
  }
  return `Seluruh hasil karya, kode sumber khusus, desain, dan aset kustom yang dibangun khusus untuk ${clientName} menjadi hak milik penuh PIHAK KEDUA setelah kewajiban pembayaran terkait diselesaikan, dengan tetap menghormati pustaka open-source atau modul internal generik milik PIHAK PERTAMA.`
}

function fmtLongDate(dateStr?: string | null): string {
  const d = dateStr ? new Date(dateStr) : new Date()
  if (Number.isNaN(d.getTime())) return String(dateStr || '')
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

function cleanLatexFormula(raw: string): string {
  return raw
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\max\\Big\(/g, 'max(')
    .replace(/\\Big\)/g, ')')
    .replace(/\\;/g, ' ')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\s+/g, ' ')
    .trim()
}

function renderInlineMd(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  let last = 0
  let match: RegExpExecArray | null
  let k = 0
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) tokens.push(text.slice(last, match.index))
    const tok = match[0]
    if (tok.startsWith('**')) {
      tokens.push(<strong key={k++}>{tok.slice(2, -2)}</strong>)
    } else if (tok.startsWith('*')) {
      tokens.push(<em key={k++}>{tok.slice(1, -1)}</em>)
    } else if (tok.startsWith('`')) {
      tokens.push(
        <span key={k++} style={{ fontFamily: 'monospace', fontSize: '12.5px' }}>
          {tok.slice(1, -1)}
        </span>
      )
    }
    last = re.lastIndex
  }
  if (last < text.length) tokens.push(text.slice(last))
  return tokens
}

function LegalMarkdownBody({ markdown }: { markdown: string }) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: React.ReactNode[] = []
  let i = 0
  let key = 0

  // Skip leading duplicate title/kop lines if they mirror our official Rinz Group Kop Surat
  while (i < lines.length) {
    const t = lines[i].trim()
    if (
      !t ||
      t === '---' ||
      /^#\s+PERJANJIAN/i.test(t) ||
      /^\*\*RINZ GROUP\*\*/i.test(t) ||
      /^Jl\.\s*Baru Perjuangan/i.test(t) ||
      /^E\s*:\s*contact\.rinzgroup/i.test(t) ||
      /^\*\*NOMOR\s*:/i.test(t)
    ) {
      i++
      continue
    }
    break
  }

  while (i < lines.length) {
    const raw = lines[i]
    const trimmed = raw.trim()

    if (!trimmed) {
      i++
      continue
    }

    // Skip duplicate signature table (official live signature block is rendered right below)
    if (trimmed.startsWith('|') && /PIHAK PERTAMA/i.test(trimmed) && /PIHAK KEDUA/i.test(trimmed)) {
      while (i < lines.length && lines[i].trim().startsWith('|')) i++
      continue
    }

    if (trimmed === '---' || trimmed === '***') {
      blocks.push(<hr key={key++} style={{ border: 0, borderTop: '1px solid #D4D4D8', margin: '18px 0' }} />)
      i++
      continue
    }

    if (trimmed.startsWith('$$')) {
      let formula = trimmed.slice(2)
      if (formula.endsWith('$$')) {
        formula = formula.slice(0, -2)
      } else {
        i++
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          formula += ' ' + lines[i].trim()
          i++
        }
        if (i < lines.length) formula += ' ' + lines[i].trim().slice(0, -2)
      }
      blocks.push(
        <div
          key={key++}
          style={{
            margin: '10px 0 12px 0',
            padding: '10px 14px',
            border: '1px solid #D4D4D8',
            backgroundColor: '#F9F9F9',
            fontWeight: 700,
            fontSize: '13px',
            textAlign: 'center',
          }}
        >
          {cleanLatexFormula(formula)}
        </div>
      )
      i++
      continue
    }

    if (trimmed.startsWith('## ')) {
      blocks.push(
        <div key={key++} style={{ textAlign: 'center', margin: '22px 0 10px 0' }}>
          <div style={{ fontSize: '13.5px', fontWeight: 800, letterSpacing: '0.02em' }}>
            {renderInlineMd(trimmed.slice(3).trim())}
          </div>
        </div>
      )
      i++
      continue
    }

    if (trimmed.startsWith('### ')) {
      blocks.push(
        <p key={key++} style={{ fontSize: '13.5px', fontWeight: 800, margin: '18px 0 8px 0', textTransform: 'uppercase' }}>
          {renderInlineMd(trimmed.slice(4).trim())}
        </p>
      )
      i++
      continue
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      blocks.push(
        <div
          key={key++}
          style={{
            margin: '10px 0 12px 0',
            padding: '10px 14px',
            borderLeft: '3px solid #000000',
            backgroundColor: '#F9F9F9',
            fontSize: '13px',
            textAlign: 'justify',
          }}
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} style={{ margin: idx === 0 ? 0 : '4px 0 0 0' }}>
              {renderInlineMd(ql)}
            </p>
          ))}
        </div>
      )
      continue
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: Array<{ num: string; text: string; sub: string[] }> = []
      while (i < lines.length) {
        const cur = lines[i].trim()
        const m = cur.match(/^(\d+)\.\s+(.*)$/)
        if (m) {
          items.push({ num: m[1], text: m[2], sub: [] })
          i++
          continue
        }
        if ((cur.startsWith('- ') || cur.startsWith('* ')) && items.length > 0) {
          items[items.length - 1].sub.push(cur.slice(2).trim())
          i++
          continue
        }
        break
      }
      blocks.push(
        <ol key={key++} style={{ paddingLeft: '22px', margin: '0 0 12px 0', listStyleType: 'decimal' }}>
          {items.map((it, idx) => (
            <li key={idx} value={Number(it.num)} style={{ marginBottom: '7px', textAlign: 'justify' }}>
              <span>{renderInlineMd(it.text)}</span>
              {it.sub.length > 0 && (
                <ul style={{ paddingLeft: '20px', marginTop: '5px', listStyleType: 'disc' }}>
                  {it.sub.map((s, si) => (
                    <li key={si} style={{ marginBottom: '4px', textAlign: 'justify' }}>
                      {renderInlineMd(s)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )
      continue
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const bullets: string[] = []
      while (i < lines.length && (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))) {
        bullets.push(lines[i].trim().slice(2).trim())
        i++
      }
      blocks.push(
        <ul key={key++} style={{ paddingLeft: '22px', margin: '0 0 12px 0', listStyleType: 'disc' }}>
          {bullets.map((b, bi) => (
            <li key={bi} style={{ marginBottom: '5px', textAlign: 'justify' }}>
              {renderInlineMd(b)}
            </li>
          ))}
        </ul>
      )
      continue
    }

    blocks.push(
      <p key={key++} style={{ textAlign: 'justify', margin: '0 0 10px 0' }}>
        {renderInlineMd(trimmed)}
      </p>
    )
    i++
  }

  return <div>{blocks}</div>
}

function resolveApiBase(): string {
  const isLocalHost =
    typeof window !== 'undefined' &&
    !Capacitor.isNativePlatform() &&
    (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
  const defaultApi = isLocalHost ? 'http://localhost:4000/api' : 'https://api.rinzgroup.biz.id/api'
  const raw = (import.meta.env.VITE_API_BASE_URL || defaultApi).replace(/\/$/, '')
  return raw.endsWith('/api') ? raw : `${raw}/api`
}

type LegalReviewResult = {
  overall_risk: 'low' | 'medium' | 'high'
  business_summary: string
  missing_clauses: string[]
  rows: Array<{
    clause: string
    status: 'aman' | 'negosiasi' | 'risiko_tinggi'
    finding: string
    fallback_suggestion: string
  }>
}

type CounterClauseSuggestion = {
  risk_level: 'aman' | 'negosiasi' | 'risiko_tinggi'
  negotiation_note: string
  suggested_reply: string
  fallback_clause: string
}

type Props = {
  contract: Contract
  clientName: string
  linkedAsset?: ExternalBusinessAsset
  canSign?: boolean
  canManageRevision?: boolean
  initialFocus?: 'document' | 'discussion' | 'sign'
  onSigned?: (updated: Contract) => void
  onContractUpdated?: (updated: Contract) => void
  onContractDeleted?: (contractId: string) => void
  onClose: () => void
}

export function ContractDocumentView({
  contract,
  clientName,
  linkedAsset,
  canSign = false,
  canManageRevision = false,
  initialFocus = 'document',
  onSigned,
  onContractUpdated,
  onContractDeleted,
  onClose,
}: Props) {
  const { profile } = useMember()
  const { showAlert, showConfirm } = useUI()
  const printRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const discussionRef = useRef<HTMLDivElement>(null)
  const signRef = useRef<HTMLFormElement>(null)

  const [signMode, setSignMode] = useState<'draw' | 'upload'>('draw')
  const [signerName, setSignerName] = useState(contract.client_signer_name || '')
  const [hasDrawn, setHasDrawn] = useState(false)
  const [uploadedSig, setUploadedSig] = useState<string>('')
  const [isDrawing, setIsDrawing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Rinz Group (First Party / Director) signature state
  const rinzCanvasRef = useRef<HTMLCanvasElement>(null)
  const [rinzSignMode, setRinzSignMode] = useState<'draw' | 'upload'>('upload')
  const [rinzSignerName, setRinzSignerName] = useState(contract.rinz_signer_name || 'LAKSMANA IBRAHIM RINO')
  const [rinzHasDrawn, setRinzHasDrawn] = useState(false)
  const [rinzIsDrawing, setRinzIsDrawing] = useState(false)
  const [rinzUploadedSig, setRinzUploadedSig] = useState<string>(() => {
    try {
      return localStorage.getItem('rinz_saved_director_sig') || ''
    } catch {
      return ''
    }
  })
  const [saveRinzSigLocally, setSaveRinzSigLocally] = useState(true)
  const [isRinzSigning, setIsRinzSigning] = useState(false)
  const [showRinzSignForm, setShowRinzSignForm] = useState(!contract.rinz_signature_url)

  const canSignRinz =
    Boolean(profile) &&
    profile?.appRole !== 'client' &&
    ((profile?.sharePct ?? 0) > 51 || profile?.appRole === 'holding_admin')

  // Collaborative discussion & live revision state
  const [comments, setComments] = useState<ContractComment[]>([])
  const [loadingComments, setLoadingComments] = useState(true)
  const [sectionField, setSectionField] = useState('')
  const [commentMsg, setCommentMsg] = useState('')
  const [proposedVal, setProposedVal] = useState('')
  const [isPostingComment, setIsPostingComment] = useState(false)
  const [resolvingId, setResolvingId] = useState<string | null>(null)

  // Internal AI Legal Review (Tabular Review + Fallback Clause Suggester + AI Auto-Fix)
  const [isReviewing, setIsReviewing] = useState(false)
  const [isAutoFixing, setIsAutoFixing] = useState(false)
  const [legalReview, setLegalReview] = useState<LegalReviewResult | null>(null)
  const [suggestingCommentId, setSuggestingCommentId] = useState<string | null>(null)
  const [counterByCommentId, setCounterByCommentId] = useState<Record<string, CounterClauseSuggestion>>({})

  // Mutual contract deletion state (requires both Rinz and Client approval)
  const [deleteReasonInput, setDeleteReasonInput] = useState('')
  const [isDeleteBusy, setIsDeleteBusy] = useState(false)

  const mySide: 'rinz' | 'client' = profile?.appRole === 'client' ? 'client' : 'rinz'
  const canUseDeleteFlow = profile?.appRole === 'client' || canManageRevision

  const terms: Required<ContractTerms> = {
    ...DEFAULT_CONTRACT_TERMS,
    ...(contract.contract_terms || {}),
  }

  const isSigned = Boolean(contract.client_signed_at && contract.client_signature_url)
  const docDateLabel = fmtLongDate(contract.start_date)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoadingComments(true)
      try {
        const list = await fetchContractComments(contract.id)
        if (active) setComments(list)
      } catch {
        // Ignore if table not yet created
      } finally {
        if (active) setLoadingComments(false)
      }
    })()
    return () => {
      active = false
    }
  }, [contract.id])

  useEffect(() => {
    const t = setTimeout(() => {
      if (initialFocus === 'discussion') discussionRef.current?.scrollIntoView({ behavior: 'smooth' })
      else if (initialFocus === 'sign') signRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 120)
    return () => clearTimeout(t)
  }, [initialFocus])

  const handleRunLegalReview = async () => {
    setIsReviewing(true)
    try {
      const res = await fetch(`${resolveApiBase()}/crm/review-contract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName,
          contract: {
            contract_number: contract.contract_number,
            title: contract.title,
            start_date: contract.start_date,
            end_date: contract.end_date,
            monthly_ticket_quota: contract.monthly_ticket_quota,
            monthly_hour_quota: contract.monthly_hour_quota,
            monthly_retainer_idr: contract.monthly_retainer_idr,
            overage_hourly_rate_idr: contract.overage_hourly_rate_idr,
            linked_asset: linkedAsset ? { name: linkedAsset.name, ownership_pct: linkedAsset.ownership_pct } : null,
            contract_terms: terms,
            custom_clauses: contract.custom_clauses || '',
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || data.message || `HTTP ${res.status}`)
      setLegalReview(data as LegalReviewResult)
    } catch (err: any) {
      await showAlert('Gagal melakukan Audit Risiko AI: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsReviewing(false)
    }
  }

  const handleAutoFixContract = async () => {
    if (!legalReview || isSigned) return
    const ok = await showConfirm(
      'AI akan memperbarui pasal-pasal yang berisiko pada draf kontrak ini sesuai hasil Audit Risiko dan Playbook Rinz Group. Lanjutkan?',
      'Perbaiki Kontrak dengan AI'
    )
    if (!ok) return
    setIsAutoFixing(true)
    try {
      const res = await fetch(`${resolveApiBase()}/crm/autofix-contract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName,
          legalReview,
          contract: {
            contract_number: contract.contract_number,
            title: contract.title,
            monthly_retainer_idr: contract.monthly_retainer_idr,
            overage_hourly_rate_idr: contract.overage_hourly_rate_idr,
            linked_asset: linkedAsset ? { name: linkedAsset.name, ownership_pct: linkedAsset.ownership_pct } : null,
            contract_terms: terms,
            custom_clauses: contract.custom_clauses || '',
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || data.message || `HTTP ${res.status}`)

      const updated = await updateContract(contract.id, {
        contract_terms: data.contract_terms,
        custom_clauses: data.custom_clauses,
      })
      const merged: Contract = {
        ...contract,
        ...updated,
        accounts: contract.accounts,
        sla_policies: contract.sla_policies,
      }
      onContractUpdated?.(merged)
      setLegalReview(null)
      const changeList = Array.isArray(data.changes) && data.changes.length > 0
        ? `\n\nPerubahan utama:\n- ${data.changes.join('\n- ')}`
        : ''
      await showAlert(
        `${data.summary || 'Pasal kontrak berhasil diperbaiki oleh AI.'}${changeList}`,
        'Kontrak Diperbarui AI'
      )
    } catch (err: any) {
      await showAlert('Gagal memperbaiki kontrak dengan AI: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsAutoFixing(false)
    }
  }

  const handleRequestDeletion = async () => {
    const ok = await showConfirm(
      'Ajukan penghapusan kontrak ini? Kontrak tidak akan langsung terhapus sebelum pihak lawan menyetujuinya.',
      'Ajukan Hapus Kontrak'
    )
    if (!ok) return
    setIsDeleteBusy(true)
    try {
      const updated = await requestContractDeletion(contract.id, deleteReasonInput.trim())
      const merged: Contract = {
        ...contract,
        ...updated,
        accounts: contract.accounts,
        sla_policies: contract.sla_policies,
      }
      setDeleteReasonInput('')
      onContractUpdated?.(merged)
      await showAlert(
        `Pengajuan hapus kontrak tercatat. Menunggu persetujuan pihak ${mySide === 'rinz' ? clientName : 'Rinz Group'}.`,
        'Menunggu Persetujuan'
      )
    } catch (err: any) {
      await showAlert('Gagal mengajukan penghapusan: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsDeleteBusy(false)
    }
  }

  const handleCancelDeletion = async () => {
    setIsDeleteBusy(true)
    try {
      const updated = await cancelContractDeletionRequest(contract.id)
      const merged: Contract = {
        ...contract,
        ...updated,
        accounts: contract.accounts,
        sla_policies: contract.sla_policies,
      }
      onContractUpdated?.(merged)
      await showAlert('Pengajuan penghapusan kontrak telah dibatalkan.', 'Dibatalkan')
    } catch (err: any) {
      await showAlert('Gagal membatalkan pengajuan: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsDeleteBusy(false)
    }
  }

  const handleConfirmDeletion = async () => {
    const ok = await showConfirm(
      `Anda menyetujui penghapusan permanen kontrak "${contract.title}" (${contract.contract_number})? Tindakan ini tidak dapat dibatalkan.`,
      'Setujui & Hapus Kontrak'
    )
    if (!ok) return
    setIsDeleteBusy(true)
    try {
      await confirmContractDeletion(contract.id)
      await showAlert('Kedua belah pihak telah menyetujui. Kontrak berhasil dihapus permanen.', 'Kontrak Dihapus')
      onContractDeleted?.(contract.id)
      onClose()
    } catch (err: any) {
      await showAlert('Gagal menyetujui penghapusan: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsDeleteBusy(false)
    }
  }

  const handleSuggestCounter = async (c: ContractComment) => {
    setSuggestingCommentId(c.id)
    try {
      const res = await fetch(`${resolveApiBase()}/crm/suggest-counter-clause`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName,
          sectionRef: c.section_ref,
          clientMessage: c.message,
          proposedValue: c.proposed_value || '',
          contract: {
            title: contract.title,
            monthly_retainer_idr: contract.monthly_retainer_idr,
            contract_terms: terms,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || data.message || `HTTP ${res.status}`)
      setCounterByCommentId((prev) => ({ ...prev, [c.id]: data as CounterClauseSuggestion }))
    } catch (err: any) {
      await showAlert('Gagal menyusun saran fallback AI: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setSuggestingCommentId(null)
    }
  }

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!commentMsg.trim()) return
    setIsPostingComment(true)
    try {
      const label =
        REVISION_FIELD_OPTIONS.find((o) => o.value === sectionField)?.label || 'Diskusi Umum'
      const created = await postContractComment({
        contractId: contract.id,
        authorId: profile?.id || null,
        authorName: profile?.name || clientName,
        authorRole: profile?.appRole || 'client',
        sectionRef: label,
        message: commentMsg.trim(),
        proposedField: sectionField,
        proposedValue: sectionField ? proposedVal.trim() : '',
      })
      setComments((prev) => [...prev, created])
      setCommentMsg('')
      setProposedVal('')
      setSectionField('')
    } catch (err: any) {
      await showAlert(
        'Gagal mengirim catatan diskusi: ' +
          (err.message || 'Pastikan supabase_contract_negotiation.sql sudah dijalankan di Supabase.'),
        'Error'
      )
    } finally {
      setIsPostingComment(false)
    }
  }

  const handleResolveRevision = async (comment: ContractComment, decision: 'approved' | 'rejected') => {
    setResolvingId(comment.id)
    try {
      const updated = await resolveContractRevision(comment.id, decision)
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id ? { ...c, status: decision, resolved_at: new Date().toISOString() } : c
        )
      )
      const merged: Contract = {
        ...contract,
        ...updated,
        accounts: contract.accounts,
        sla_policies: contract.sla_policies,
      }
      onContractUpdated?.(merged)
      if (decision === 'approved') {
        await showAlert(
          'Revisi disetujui dan isi dokumen kontrak langsung diperbarui secara otomatis.',
          'Revisi Diterapkan'
        )
      }
    } catch (err: any) {
      await showAlert('Gagal memproses revisi: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setResolvingId(null)
    }
  }

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    }
  }

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pt = getPoint(e)
    ctx.strokeStyle = '#0B0B0D'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(pt.x, pt.y)
    setIsDrawing(true)
    setHasDrawn(true)
  }

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d')
    if (!ctx) return
    const pt = getPoint(e)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
  }

  const endDraw = () => setIsDrawing(false)

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    setHasDrawn(false)
  }

  const handleUploadSig = (file: File | null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      void showAlert('Unggah file gambar tanda tangan (PNG / JPG / WebP).', 'Format Tidak Didukung')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxW = 520
        const scale = img.width > maxW ? maxW / img.width : 1
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        const ctx = c.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0, c.width, c.height)
        setUploadedSig(c.toDataURL('image/png'))
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  }

  const handleSignSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = signerName.trim()
    if (cleanName.length < 3) {
      await showAlert('Nama lengkap asli penandatangan wajib diisi (minimal 3 karakter).', 'Nama Wajib Diisi')
      return
    }

    let sigData = ''
    if (signMode === 'draw') {
      if (!hasDrawn || !canvasRef.current) {
        await showAlert('Silakan gambar tanda tangan Anda pada kotak kanvas terlebih dahulu.', 'Tanda Tangan Kosong')
        return
      }
      sigData = canvasRef.current.toDataURL('image/png')
    } else {
      if (!uploadedSig) {
        await showAlert('Silakan unggah gambar tanda tangan Anda terlebih dahulu.', 'Tanda Tangan Kosong')
        return
      }
      sigData = uploadedSig
    }

    setIsSubmitting(true)
    try {
      const updated = await signClientContract({
        contractId: contract.id,
        signerName: cleanName,
        signatureData: sigData,
      })
      const merged: Contract = {
        ...contract,
        ...updated,
        client_signer_name: updated.client_signer_name || cleanName,
        client_signature_url: updated.client_signature_url || sigData,
        client_signed_at: updated.client_signed_at || new Date().toISOString(),
        accounts: contract.accounts,
        sla_policies: contract.sla_policies,
      }
      onSigned?.(merged)
      onContractUpdated?.(merged)
      await showAlert(
        'Kontrak berhasil ditandatangani secara elektronik, ditempel ke dokumen resmi, dan dikunci otomatis.',
        'Kontrak Sah & Terkunci'
      )
    } catch (err: any) {
      await showAlert('Gagal menyimpan tanda tangan: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const startRinzDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = rinzCanvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * canvas.width) / rect.width
    const y = ((e.clientY - rect.top) * canvas.height) / rect.height
    ctx.strokeStyle = '#0B0B0D'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
    setRinzIsDrawing(true)
    setRinzHasDrawn(true)
  }

  const moveRinzDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!rinzIsDrawing || !rinzCanvasRef.current) return
    const canvas = rinzCanvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * canvas.width) / rect.width
    const y = ((e.clientY - rect.top) * canvas.height) / rect.height
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const clearRinzCanvas = () => {
    const canvas = rinzCanvasRef.current
    if (!canvas) return
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    setRinzHasDrawn(false)
  }

  const handleUploadRinzSig = (file: File | null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      void showAlert('Unggah file gambar tanda tangan (PNG / JPG / WebP).', 'Format Tidak Didukung')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxW = 520
        const scale = img.width > maxW ? maxW / img.width : 1
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        const ctx = c.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0, c.width, c.height)
        setRinzUploadedSig(c.toDataURL('image/png'))
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  }

  const handleRinzSignSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = rinzSignerName.trim()
    if (cleanName.length < 3) {
      await showAlert('Nama lengkap penandatangan Rinz Group wajib diisi.', 'Nama Wajib Diisi')
      return
    }
    let sigData = ''
    if (rinzSignMode === 'draw') {
      if (!rinzHasDrawn || !rinzCanvasRef.current) {
        await showAlert('Silakan gambar tanda tangan Anda pada kotak kanvas terlebih dahulu.', 'Tanda Tangan Kosong')
        return
      }
      sigData = rinzCanvasRef.current.toDataURL('image/png')
    } else {
      if (!rinzUploadedSig) {
        await showAlert('Silakan unggah gambar tanda tangan Anda terlebih dahulu.', 'Tanda Tangan Kosong')
        return
      }
      sigData = rinzUploadedSig
    }

    setIsRinzSigning(true)
    try {
      const updated = await signRinzContract({
        contractId: contract.id,
        signerName: cleanName,
        signatureData: sigData,
      })
      if (saveRinzSigLocally) {
        try {
          localStorage.setItem('rinz_saved_director_sig', sigData)
        } catch {
          // Ignore storage quota errors
        }
      }
      const merged: Contract = {
        ...contract,
        ...updated,
        rinz_signer_name: updated.rinz_signer_name || cleanName,
        rinz_signature_url: updated.rinz_signature_url || sigData,
        rinz_signed_at: updated.rinz_signed_at || new Date().toISOString(),
        accounts: contract.accounts,
        sla_policies: contract.sla_policies,
      }
      onContractUpdated?.(merged)
      setShowRinzSignForm(false)
      await showAlert('Tanda tangan Pihak Pertama (Rinz Group) berhasil ditempel ke dokumen kontrak.', 'Tersimpan')
    } catch (err: any) {
      await showAlert('Gagal menyimpan tanda tangan Rinz Group: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsRinzSigning(false)
    }
  }

  const [hasRg3cLogo, setHasRg3cLogo] = useState(true)

  const handlePrint = async () => {
    const sourceEl = printRef.current
    if (!sourceEl) return
    const win = window.open('', '_blank', 'width=920,height=1100')
    if (!win) return

    // Clone and inline all <img> sources as base64 data URLs so PDF/print never misses logos or signatures
    const clone = sourceEl.cloneNode(true) as HTMLElement
    const liveImgs = Array.from(sourceEl.querySelectorAll('img'))
    const cloneImgs = Array.from(clone.querySelectorAll('img'))
    await Promise.all(
      cloneImgs.map(async (cImg, idx) => {
        const src = cImg.getAttribute('src') || ''
        if (!src || src.startsWith('data:')) return
        try {
          const liveImg = liveImgs[idx]
          if (liveImg && liveImg.complete && liveImg.naturalWidth > 0) {
            const c = document.createElement('canvas')
            c.width = liveImg.naturalWidth
            c.height = liveImg.naturalHeight
            const ctx = c.getContext('2d')
            if (ctx) {
              ctx.drawImage(liveImg, 0, 0)
              cImg.setAttribute('src', c.toDataURL('image/png'))
              return
            }
          }
          const resp = await fetch(new URL(src, window.location.origin).href)
          if (resp.ok) {
            const blob = await resp.blob()
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const r = new FileReader()
              r.onload = () => resolve(String(r.result || ''))
              r.onerror = () => reject(new Error('read failed'))
              r.readAsDataURL(blob)
            })
            if (dataUrl) cImg.setAttribute('src', dataUrl)
          }
        } catch {
          cImg.setAttribute('src', new URL(src, window.location.origin).href)
        }
      })
    )

    const origin = window.location.origin
    win.document.open()
    win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${contract.contract_number} - ${contract.title}</title>
  <base href="${origin}/" />
  <style>
    @page { size: A4; margin: 18mm 20mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Arial, 'Liberation Sans', 'Plus Jakarta Sans', sans-serif; font-size: 11pt; line-height: 1.55; }
    img { max-width: 100%; }
  </style>
</head>
<body>${clone.innerHTML}</body>
</html>`)
    win.document.close()

    const imgs = Array.from(win.document.images)
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve()
              img.onerror = () => resolve()
              setTimeout(resolve, 1500)
            })
      )
    )
    win.focus()
    setTimeout(() => win.print(), 150)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dokumen Perjanjian Kemitraan Resmi Rinz Group"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#0B0B0D]/15 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#0B0B0D]/10 px-5 py-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#0B0B0D]">
                Perjanjian Kemitraan · {contract.contract_number}
              </h2>
              {isSigned && (
                <span className="inline-flex items-center gap-1 rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold text-white">
                  <LockSimple size={11} weight="bold" /> Terkunci (Sah)
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#4B4B52]">
              {isSigned
                ? `Ditandatangani oleh ${contract.client_signer_name} pada ${fmtLongDate(contract.client_signed_at)}`
                : 'Draf kolaboratif dua arah, silakan diskusikan pasal atau ajukan revisi sebelum tanda tangan'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canManageRevision && (
              <button
                type="button"
                disabled={isReviewing}
                onClick={() => void handleRunLegalReview()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/20 bg-white px-3 text-xs font-bold text-[#0B0B0D] hover:bg-[#F6F6F5] disabled:opacity-45"
              >
                <ShieldCheck size={15} weight="bold" aria-hidden="true" />
                {isReviewing ? 'Mengaudit...' : 'Audit Risiko AI'}
              </button>
            )}
            {!isSigned && (
              <button
                type="button"
                onClick={() => discussionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <ChatCircleText size={15} weight="bold" aria-hidden="true" />
                Diskusi ({comments.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => void handlePrint()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:bg-[#27272A]"
            >
              <Printer size={15} weight="bold" aria-hidden="true" />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dokumen"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
            >
              <X size={16} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto bg-[#F6F6F5] p-4 sm:p-6">
          {/* BANNER PERSETUJUAN HAPUS KONTRAK (DUA PIHAK) */}
          {contract.delete_requested_by && (
            <section className="mx-auto max-w-[210mm] rounded-xl border border-red-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      Pengajuan Hapus Kontrak
                    </span>
                    <span className="text-xs font-bold text-[#0B0B0D]">
                      Diajukan oleh {contract.delete_requested_by === 'rinz' ? 'Rinz Group' : clientName}
                    </span>
                  </div>
                  {contract.delete_reason && (
                    <p className="text-xs text-[#27272A]">Alasan: {contract.delete_reason}</p>
                  )}
                  <p className="text-[11px] text-[#4B4B52]">
                    {contract.delete_requested_by === mySide
                      ? `Menunggu persetujuan pihak ${mySide === 'rinz' ? clientName : 'Rinz Group'} agar kontrak terhapus permanen.`
                      : 'Kontrak hanya akan dihapus permanen setelah Anda menyetujui pengajuan ini.'}
                  </p>
                </div>

                {canUseDeleteFlow && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {contract.delete_requested_by !== mySide && (
                      <button
                        type="button"
                        disabled={isDeleteBusy}
                        onClick={() => void handleConfirmDeletion()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-45"
                      >
                        <Trash size={14} weight="bold" aria-hidden="true" />
                        {isDeleteBusy ? 'Memproses...' : 'Setujui & Hapus Permanen'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isDeleteBusy}
                      onClick={() => void handleCancelDeletion()}
                      className="inline-flex min-h-[40px] items-center rounded-lg border border-[#0B0B0D]/20 bg-white px-3.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5] disabled:opacity-45"
                    >
                      {contract.delete_requested_by === mySide ? 'Batalkan Pengajuan' : 'Tolak Pengajuan'}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* INTERNAL TABULAR LEGAL REVIEW (Hanya tampil untuk manajemen Rinz Group) */}
          {canManageRevision && legalReview && (
            <section className="mx-auto max-w-[210mm] space-y-4 rounded-xl border border-[#0B0B0D]/15 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B0B0D]/10 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={17} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0B0B0D]">Audit Risiko Kontrak (Tabular Review · Internal)</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      legalReview.overall_risk === 'high'
                        ? 'bg-red-600 text-white'
                        : legalReview.overall_risk === 'medium'
                        ? 'bg-[#0B0B0D] text-white'
                        : 'bg-[#F6F6F5] text-[#0B0B0D] border border-[#0B0B0D]/15'
                    }`}
                  >
                    Risiko: {legalReview.overall_risk}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLegalReview(null)}
                    aria-label="Tutup hasil audit"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[#4B4B52] hover:bg-[#F6F6F5]"
                  >
                    <X size={14} weight="bold" />
                  </button>
                </div>
              </div>

              {legalReview.business_summary && (
                <p className="text-xs leading-relaxed text-[#0B0B0D]">{legalReview.business_summary}</p>
              )}

              {legalReview.missing_clauses.length > 0 && (
                <div className="rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-3 text-xs">
                  <span className="font-bold text-[#0B0B0D]">Klausul Disarankan untuk Ditambahkan:</span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {legalReview.missing_clauses.map((mc, i) => (
                      <span
                        key={i}
                        className="rounded-md border border-[#0B0B0D]/15 bg-white px-2 py-0.5 text-[11px] font-medium text-[#0B0B0D]"
                      >
                        {mc}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-lg border border-[#0B0B0D]/10">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#0B0B0D]/10 bg-[#F6F6F5] text-[10px] font-bold uppercase text-[#4B4B52]">
                    <tr>
                      <th className="px-3 py-2">Pasal</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Temuan</th>
                      <th className="px-3 py-2">Saran Fallback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B0B0D]/8">
                    {legalReview.rows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2.5 align-top font-bold text-[#0B0B0D]">{row.clause}</td>
                        <td className="px-3 py-2.5 align-top whitespace-nowrap">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              row.status === 'risiko_tinggi'
                                ? 'bg-red-600 text-white'
                                : row.status === 'negosiasi'
                                ? 'bg-[#0B0B0D] text-white'
                                : 'bg-[#F6F6F5] text-[#0B0B0D]'
                            }`}
                          >
                            {row.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 align-top text-[#27272A]">{row.finding}</td>
                        <td className="px-3 py-2.5 align-top text-[#4B4B52]">{row.fallback_suggestion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* TAWARAN PERBAIKAN OTOMATIS OLEH AI */}
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] p-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B0B0D]">
                    {isSigned
                      ? 'Kontrak sudah ditandatangani dan terkunci'
                      : 'Ingin AI bantu perbaiki pasal yang berisiko secara otomatis?'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#4B4B52]">
                    {isSigned
                      ? 'Perbaikan otomatis dinonaktifkan untuk kontrak sah. Buat kontrak baru atau addendum jika ingin menerapkan saran audit.'
                      : 'AI akan menyempurnakan pasal di draf kontrak ini sesuai hasil audit dan standar Playbook Rinz Group tanpa mengubah angka komersial inti.'}
                  </p>
                </div>
                {!isSigned && (
                  <button
                    type="button"
                    disabled={isAutoFixing}
                    onClick={() => void handleAutoFixContract()}
                    className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-colors hover:bg-[#27272A] disabled:opacity-45"
                  >
                    <PencilSimple size={14} weight="bold" aria-hidden="true" />
                    <span>{isAutoFixing ? 'AI Memperbaiki Pasal...' : 'Perbaiki Otomatis dengan AI'}</span>
                  </button>
                )}
              </div>
            </section>
          )}

          {/* A4 PAPER: 6-CHAPTER COLLABORATIVE RINZ GROUP FORMAT */}
          <div
            ref={printRef}
            style={{
              fontFamily: "Arial, 'Liberation Sans', 'Plus Jakarta Sans', sans-serif",
              color: '#000000',
              backgroundColor: '#FFFFFF',
              lineHeight: 1.55,
              fontSize: '14px',
            }}
            className="mx-auto max-w-[210mm] rounded-lg border border-[#0B0B0D]/12 bg-white px-7 py-8 shadow-xs sm:px-14 sm:py-12"
          >
            {/* KOP SURAT RESMI RINZ GROUP */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
                borderBottom: '2.5px solid #000000',
                paddingBottom: '12px',
                marginBottom: '22px',
              }}
            >
              <img
                src="/assets/logo/RINZ.png"
                alt="RINZ GROUP"
                style={{ width: '58px', height: '58px', objectFit: 'contain', flexShrink: 0 }}
              />
              <div style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: '15.5px', fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.25 }}>
                  PERJANJIAN KERJA SAMA &amp; KEMITRAAN LAYANAN
                </div>
                <div style={{ fontSize: '14.5px', fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.25 }}>
                  RINZ GROUP INOVASI
                </div>
                <div style={{ fontSize: '10.5px', marginTop: '4px', lineHeight: 1.35 }}>
                  Jl. Baru Perjuangan No.70 01/07, Marga Mulya, Bekasi Utara, Kota Bks 17121.
                  <br />
                  E : contact.rinzgroup@gmail.com &nbsp; W : rinzgroup.web.id
                </div>
              </div>
              {hasRg3cLogo ? (
                <img
                  src="/assets/logo/RG3C.png"
                  alt="RG3C+"
                  onError={() => setHasRg3cLogo(false)}
                  style={{ height: '42px', width: 'auto', maxWidth: '96px', objectFit: 'contain', flexShrink: 0 }}
                />
              ) : (
                <div style={{ fontWeight: 900, fontSize: '20px', letterSpacing: '-0.04em', flexShrink: 0, lineHeight: 1 }}>
                  RG3C+<sup style={{ fontSize: '9px' }}>TM</sup>
                </div>
              )}
            </div>

            {/* NOMOR & TANGGAL */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                fontWeight: 700,
                fontSize: '13.5px',
                marginBottom: '20px',
              }}
            >
              <span>NOMOR: {contract.contract_number}</span>
              <span>Bekasi, {docDateLabel}</span>
            </div>

            {/* SIFAT & HAL */}
            <div style={{ marginBottom: '20px', fontSize: '13.5px' }}>
              <p style={{ fontWeight: 700, margin: '0 0 6px 0' }}>
                SIFAT: PERJANJIAN KEMITRAAN DUA ARAH &amp; TRANSPARAN
              </p>
              <p style={{ fontWeight: 700, margin: 0 }}>
                HAL: {contract.title.toUpperCase()}
              </p>
            </div>

            {terms.full_markdown && terms.full_markdown.trim().length > 0 ? (
              <LegalMarkdownBody markdown={terms.full_markdown} />
            ) : (
              <>
            <p style={{ marginBottom: '14px' }}>Salam Sinergi, Salam Perubahan,</p>

            {/* BAB 1 */}
            <div style={{ textAlign: 'center', margin: '24px 0 10px 0' }}>
              <div style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1.1 }}>1</div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, marginTop: '6px', letterSpacing: '0.02em' }}>
                PARA PIHAK &amp; PRINSIP KEMITRAAN DUA ARAH
              </div>
            </div>
            <p style={{ textAlign: 'justify', marginBottom: '12px' }}>
              Perjanjian ini disepakati secara setara, terbuka, dan saling menguntungkan antara{' '}
              <strong>Rinz Group Inovasi</strong> (selanjutnya disebut <strong>PIHAK PERTAMA</strong>) dengan{' '}
              <strong>{clientName}</strong> (selanjutnya disebut <strong>PIHAK KEDUA</strong>). Kerja sama ini berlaku
              efektif sejak tanggal <strong>{fmtLongDate(contract.start_date)}</strong> sampai dengan{' '}
              <strong>{fmtLongDate(contract.end_date)}</strong> dan dapat ditinjau bersama secara berkala demi
              pertumbuhan bisnis kedua belah pihak.
            </p>

            {/* BAB 2 */}
            <div style={{ textAlign: 'center', margin: '26px 0 10px 0' }}>
              <div style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1.1 }}>2</div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, marginTop: '6px', letterSpacing: '0.02em' }}>
                RUANG LINGKUP PEKERJAAN (SCOPE) &amp; BATASAN OUT-OF-SCOPE
              </div>
            </div>
            <p style={{ fontWeight: 700, margin: '0 0 6px 0' }}>A. Ruang Lingkup &amp; Deliverables Utama (In-Scope)</p>
            <div style={{ whiteSpace: 'pre-wrap', textAlign: 'justify', marginBottom: '12px', paddingLeft: '10px' }}>
              {terms.scope_items}
            </div>
            <p style={{ fontWeight: 700, margin: '0 0 6px 0' }}>B. Kuota Layanan &amp; Standar SLA</p>
            <ul style={{ paddingLeft: '22px', margin: '0 0 12px 0', listStyleType: 'disc' }}>
              <li style={{ marginBottom: '6px', textAlign: 'justify' }}>
                <strong>Kebijakan SLA:</strong> {contract.sla_policies?.name || 'SLA Standar Rinz Group'}
                {contract.sla_policies
                  ? ` (Target respon pertama ${contract.sla_policies.first_response_minutes} menit, target penyelesaian ${contract.sla_policies.resolution_minutes} menit).`
                  : '.'}
              </li>
              <li style={{ marginBottom: '6px', textAlign: 'justify' }}>
                <strong>Kuota Bulanan:</strong> Hingga <strong>{contract.monthly_ticket_quota} tiket layanan</strong>{' '}
                dan <strong>{Number(contract.monthly_hour_quota)} jam kerja teknis</strong> per bulan melalui Client
                Portal.
              </li>
            </ul>
            <p style={{ fontWeight: 700, margin: '0 0 6px 0' }}>C. Batasan Di Luar Scope (Out-of-Scope)</p>
            <p style={{ textAlign: 'justify', marginBottom: '12px' }}>{terms.out_of_scope_policy}</p>

            {/* BAB 3 */}
            <div style={{ textAlign: 'center', margin: '26px 0 10px 0' }}>
              <div style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1.1 }}>3</div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, marginTop: '6px', letterSpacing: '0.02em' }}>
                PEMBAGIAN TANGGUNG JAWAB &amp; HAK DUA ARAH
              </div>
            </div>
            <p style={{ fontWeight: 700, margin: '0 0 6px 0' }}>A. Tanggung Jawab &amp; Komitmen Rinz Group (Pihak Pertama)</p>
            <div style={{ whiteSpace: 'pre-wrap', textAlign: 'justify', marginBottom: '12px', paddingLeft: '10px' }}>
              {terms.rinz_responsibilities}
            </div>
            <p style={{ fontWeight: 700, margin: '0 0 6px 0' }}>B. Tanggung Jawab &amp; Hak {clientName} (Pihak Kedua)</p>
            <div style={{ whiteSpace: 'pre-wrap', textAlign: 'justify', marginBottom: '12px', paddingLeft: '10px' }}>
              {terms.client_responsibilities}
            </div>

            {/* BAB 4 */}
            <div style={{ textAlign: 'center', margin: '26px 0 10px 0' }}>
              <div style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1.1 }}>4</div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, marginTop: '6px', letterSpacing: '0.02em' }}>
                SKEMA FINANSIAL, PEMBAYARAN &amp; TRANSPARANSI KEUANGAN
              </div>
            </div>
            <ul style={{ paddingLeft: '22px', margin: '0 0 12px 0', listStyleType: 'disc' }}>
              <li style={{ marginBottom: '6px', textAlign: 'justify' }}>
                <strong>Skema Komersial Utama:</strong>{' '}
                {(() => {
                  const pct = Number(terms.revenue_share_pct || linkedAsset?.ownership_pct || 0)
                  const basisLabel =
                    terms.revenue_share_basis === 'net_profit'
                      ? 'Laba Bersih (Net Profit)'
                      : 'Pendapatan Kotor (Gross Revenue)'
                  const assetName = terms.revenue_share_label || linkedAsset?.name || clientName
                  if (pct > 0) {
                    return Number(contract.monthly_retainer_idr) > 0 ? (
                      <>
                        Hybrid — Retainer tetap <strong>{formatIDR(contract.monthly_retainer_idr)}/bulan</strong>{' '}
                        ditambah skema bagi hasil porsi Rinz Group sebesar <strong>{pct}%</strong> dari{' '}
                        <strong>{basisLabel}</strong> ({assetName}).
                      </>
                    ) : (
                      <>
                        Kemitraan Bagi Hasil Murni — Porsi Rinz Group sebesar <strong>{pct}%</strong> dari{' '}
                        <strong>{basisLabel}</strong> ({assetName}), tanpa biaya retainer tetap bulanan.
                      </>
                    )
                  }
                  return (
                    <>
                      Retainer layanan sebesar <strong>{formatIDR(contract.monthly_retainer_idr)}/bulan</strong>.
                    </>
                  )
                })()}
              </li>
              <li style={{ marginBottom: '6px', textAlign: 'justify' }}>
                <strong>Tarif Overage / Out-of-Scope:</strong>{' '}
                {Number(contract.overage_hourly_rate_idr) > 0
                  ? `${formatIDR(contract.overage_hourly_rate_idr)}/jam — hanya berlaku setelah estimasi disetujui PIHAK KEDUA.`
                  : 'Disepakati secara terpisah melalui estimasi tertulis sebelum eksekusi.'}
              </li>
              <li style={{ marginBottom: '6px', textAlign: 'justify' }}>
                <strong>Termin &amp; Mekanisme Pembayaran:</strong> {terms.payment_terms}
              </li>
              <li style={{ marginBottom: '6px', textAlign: 'justify' }}>
                <strong>Konsekuensi Keterlambatan Pembayaran:</strong> {terms.late_payment_policy}
              </li>
            </ul>

            {/* BAB 5 */}
            <div style={{ textAlign: 'center', margin: '26px 0 10px 0' }}>
              <div style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1.1 }}>5</div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, marginTop: '6px', letterSpacing: '0.02em' }}>
                KERAHASIAAN DUA ARAH (MUTUAL NDA) &amp; HAK KEKAYAAN INTELEKTUAL
              </div>
            </div>
            <p style={{ textAlign: 'justify', marginBottom: '10px' }}>
              <strong>A. Kerahasiaan Timbal Balik (Mutual NDA):</strong> Baik PIHAK PERTAMA maupun PIHAK KEDUA wajib
              menjaga kerahasiaan seluruh informasi bisnis, data pelanggan, kredensial teknis, kode sumber, serta data
              finansial yang dipertukarkan. Kewajiban kerahasiaan ini berlaku selama masa kontrak dan tetap mengikat
              selama <strong>{terms.nda_duration_years} ({terms.nda_duration_years === 2 ? 'dua' : terms.nda_duration_years}) tahun</strong>{' '}
              setelah kerja sama berakhir.
            </p>
            <p style={{ textAlign: 'justify', marginBottom: '12px' }}>
              <strong>B. Kepemilikan Hak Kekayaan Intelektual (HKI / IP):</strong>{' '}
              {ipOwnershipCopy(terms.ip_ownership_mode, clientName, linkedAsset)}
            </p>

            {/* BAB 6 */}
            <div style={{ textAlign: 'center', margin: '26px 0 10px 0' }}>
              <div style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1.1 }}>6</div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, marginTop: '6px', letterSpacing: '0.02em' }}>
                REVISI, EVALUASI BERKALA &amp; PENGAKHIRAN YANG ADIL
              </div>
            </div>
            <p style={{ textAlign: 'justify', marginBottom: '10px' }}>
              Kedua belah pihak dapat meninjau ulang cakupan layanan maupun skema komersial kapan saja melalui diskusi
              terbuka dan dituangkan sebagai Addendum tertulis yang disetujui bersama. Masing-masing pihak berhak
              mengakhiri kerja sama dengan pemberitahuan tertulis sekurang-kurangnya{' '}
              <strong>{terms.termination_notice_days} hari kalender</strong> sebelumnya, dengan tetap menyelesaikan
              kewajiban pekerjaan dan pembayaran yang sudah berjalan secara adil. Segala perbedaan pendapat diselesaikan
              terlebih dahulu melalui musyawarah mufakat.
            </p>

            {contract.custom_clauses && contract.custom_clauses.trim().length > 0 && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '12px 14px',
                  borderLeft: '3px solid #000000',
                  backgroundColor: '#F9F9F9',
                  whiteSpace: 'pre-wrap',
                  textAlign: 'justify',
                }}
              >
                <strong>Ketentuan Khusus / Hasil Kesepakatan Tambahan:</strong>
                <br />
                {contract.custom_clauses}
              </div>
            )}
              </>
            )}

            {/* PENUTUP & TANDA TANGAN DUA PIHAK */}
            <div style={{ textAlign: 'center', margin: '28px 0 10px 0', fontSize: '13.5px', fontWeight: 800 }}>
              PENUTUP
            </div>
            <p style={{ textAlign: 'justify', marginBottom: '30px' }}>
              Demikian Perjanjian Kerja Sama ini disusun secara terbuka dan disahkan secara elektronik melalui platform
              resmi Rinz Group untuk dijalankan oleh kedua belah pihak dengan penuh tanggung jawab dan itikad baik.
            </p>

            <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '14px' }}>Bekasi, {docDateLabel}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', alignItems: 'end' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '10px' }}>
                  Rinz Group Executive Management,
                </div>
                <div
                  style={{
                    height: '86px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    fontStyle: 'italic',
                    fontSize: '11px',
                    color: '#4B4B52',
                  }}
                >
                  {contract.rinz_signature_url ? (
                    <img
                      src={contract.rinz_signature_url}
                      alt={`Tanda tangan ${contract.rinz_signer_name || 'Rinz Group'}`}
                      style={{ maxHeight: '82px', maxWidth: '220px', objectFit: 'contain' }}
                    />
                  ) : (
                    'Disahkan secara elektronik oleh Rinz Group Inovasi'
                  )}
                </div>
                <div style={{ fontWeight: 800, fontSize: '13.5px', textTransform: 'uppercase' }}>
                  {contract.rinz_signer_name || 'LAKSMANA IBRAHIM RINO'}
                </div>
                <div style={{ fontWeight: 700, fontSize: '12px', marginTop: '2px' }}>CHAIRMAN RINZ GROUP INOVASI</div>
                {contract.rinz_signed_at && (
                  <div style={{ fontSize: '10px', color: '#4B4B52', marginTop: '3px' }}>
                    TTD Elektronik: {new Date(contract.rinz_signed_at).toLocaleString('id-ID')}
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '10px' }}>
                  Pihak Kedua ({clientName}),
                </div>
                <div style={{ height: '86px', display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
                  {contract.client_signature_url ? (
                    <img
                      src={contract.client_signature_url}
                      alt={`Tanda tangan ${contract.client_signer_name}`}
                      style={{ maxHeight: '82px', maxWidth: '220px', objectFit: 'contain' }}
                    />
                  ) : (
                    <span
                      style={{
                        border: '1px dashed #9CA3AF',
                        padding: '10px 14px',
                        fontSize: '11px',
                        color: '#6B7280',
                      }}
                    >
                      Menunggu Kesepakatan &amp; TTD Klien
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 800, fontSize: '13.5px', textTransform: 'uppercase' }}>
                  {contract.client_signer_name || '( _______________________ )'}
                </div>
                <div style={{ fontWeight: 700, fontSize: '12px', marginTop: '2px' }}>
                  PERWAKILAN RESMI {clientName.toUpperCase()}
                </div>
                {contract.client_signed_at && (
                  <div style={{ fontSize: '10px', color: '#4B4B52', marginTop: '3px' }}>
                    TTD Elektronik: {new Date(contract.client_signed_at).toLocaleString('id-ID')}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* PANEL TANDA TANGAN PIHAK PERTAMA (RINZ GROUP — KHUSUS DIREKTUR / HOLDING ADMIN) */}
          {canSignRinz && (
            <section className="mx-auto max-w-[210mm] rounded-xl border border-[#0B0B0D]/15 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0B0B0D]">Tanda Tangan Pihak Pertama (Rinz Group)</h3>
                  <p className="text-[11px] text-[#4B4B52]">
                    {contract.rinz_signature_url
                      ? `Sudah ditempel atas nama ${contract.rinz_signer_name || 'LAKSMANA IBRAHIM RINO'}.`
                      : 'Upload gambar tanda tangan atau gambar langsung di kanvas agar tertempel resmi di kolom Pihak Pertama.'}
                  </p>
                </div>
                {contract.rinz_signature_url && (
                  <button
                    type="button"
                    onClick={() => setShowRinzSignForm((v) => !v)}
                    className="min-h-[36px] rounded-lg border border-[#0B0B0D]/20 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                  >
                    {showRinzSignForm ? 'Sembunyikan' : 'Ganti Tanda Tangan'}
                  </button>
                )}
              </div>

              {showRinzSignForm && (
                <form onSubmit={handleRinzSignSubmit} className="mt-4 space-y-4 border-t border-[#0B0B0D]/10 pt-4">
                  <div>
                    <label htmlFor="rinz-signer-name" className="mb-1.5 block text-xs font-bold text-[#0B0B0D]">
                      Nama Lengkap Penandatangan Rinz Group
                    </label>
                    <input
                      id="rinz-signer-name"
                      required
                      value={rinzSignerName}
                      onChange={(e) => setRinzSignerName(e.target.value)}
                      className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm font-semibold text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>

                  <div className="inline-flex rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-1">
                    <button
                      type="button"
                      onClick={() => setRinzSignMode('upload')}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                        rinzSignMode === 'upload' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                      }`}
                    >
                      <UploadSimple size={14} weight="bold" aria-hidden="true" /> Upload Gambar TTD
                    </button>
                    <button
                      type="button"
                      onClick={() => setRinzSignMode('draw')}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                        rinzSignMode === 'draw' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                      }`}
                    >
                      <PenNib size={14} weight="bold" aria-hidden="true" /> Gambar di Kanvas
                    </button>
                  </div>

                  {rinzSignMode === 'draw' ? (
                    <div className="space-y-2">
                      <div className="relative overflow-hidden rounded-xl border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5]">
                        <canvas
                          ref={rinzCanvasRef}
                          width={640}
                          height={190}
                          onPointerDown={startRinzDraw}
                          onPointerMove={moveRinzDraw}
                          onPointerUp={() => setRinzIsDrawing(false)}
                          onPointerCancel={() => setRinzIsDrawing(false)}
                          className="h-[160px] w-full cursor-crosshair touch-none bg-white"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#4B4B52]">
                        <span>Goreskan tanda tangan Anda di kotak putih di atas.</span>
                        <button
                          type="button"
                          onClick={clearRinzCanvas}
                          className="inline-flex items-center gap-1 rounded-md border border-[#0B0B0D]/15 bg-white px-2.5 py-1 font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                        >
                          <Eraser size={13} aria-hidden="true" /> Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleUploadRinzSig(e.target.files?.[0] || null)}
                        className="block w-full rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-3 text-xs text-[#0B0B0D] file:mr-3 file:rounded-md file:border-0 file:bg-[#0B0B0D] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                      />
                      {rinzUploadedSig && (
                        <div className="flex items-center justify-center rounded-xl border border-[#0B0B0D]/12 bg-white p-4">
                          <img src={rinzUploadedSig} alt="Pratinjau tanda tangan Rinz Group" className="max-h-24 object-contain" />
                        </div>
                      )}
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#27272A]">
                    <input
                      type="checkbox"
                      checked={saveRinzSigLocally}
                      onChange={(e) => setSaveRinzSigLocally(e.target.checked)}
                      className="h-4 w-4 accent-[#0B0B0D]"
                    />
                    Simpan tanda tangan ini di perangkat untuk kontrak berikutnya (1 klik tempel)
                  </label>

                  <button
                    type="submit"
                    disabled={isRinzSigning}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                  >
                    <CheckCircle size={16} weight="bold" aria-hidden="true" />
                    <span>{isRinzSigning ? 'Menempel Tanda Tangan...' : 'Tempel Tanda Tangan Rinz Group ke Dokumen'}</span>
                  </button>
                </form>
              )}
            </section>
          )}

          {/* PANEL DISKUSI & USULAN REVISI DUA ARAH */}
          <div
            ref={discussionRef}
            className="mx-auto max-w-[210mm] space-y-4 rounded-xl border border-[#0B0B0D]/15 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#0B0B0D]/10 pb-3">
              <div className="flex items-center gap-2">
                <ChatCircleText size={17} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold text-[#0B0B0D]">Diskusi &amp; Usulan Revisi Pasal</h3>
                  <p className="text-[11px] text-[#4B4B52]">
                    {isSigned
                      ? 'Kontrak sudah ditandatangani & terkunci otomatis. Riwayat diskusi tersimpan sebagai arsip.'
                      : 'Ajukan pertanyaan atau usulan perubahan pasal di sini. Saat usulan disetujui, isi kontrak di atas otomatis berubah.'}
                  </p>
                </div>
              </div>
            </div>

            {loadingComments ? (
              <p className="text-xs text-[#4B4B52]">Memuat riwayat diskusi...</p>
            ) : comments.length === 0 ? (
              <p className="rounded-lg bg-[#F6F6F5] px-3.5 py-3 text-xs text-[#4B4B52]">
                Belum ada catatan diskusi. Jika ada poin yang ingin disesuaikan sebelum tanda tangan, tulis di bawah.
              </p>
            ) : (
              <div className="space-y-3">
                {comments.map((c) => (
                  <div key={c.id} className="rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5]/70 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-[#0B0B0D]">{c.author_name}</span>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#4B4B52] border border-[#0B0B0D]/10">
                          {c.author_role === 'client' ? 'Klien' : 'Rinz Group'}
                        </span>
                        <span className="text-[10px] font-semibold text-[#4B4B52]">· {c.section_ref}</span>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          c.status === 'approved'
                            ? 'bg-[#0B0B0D] text-white'
                            : c.status === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-white text-[#4B4B52] border border-[#0B0B0D]/12'
                        }`}
                      >
                        {c.status === 'approved'
                          ? 'Disetujui & Diterapkan'
                          : c.status === 'rejected'
                          ? 'Ditolak'
                          : 'Diskusi'}
                      </span>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap text-[#0B0B0D]">{c.message}</p>

                    {c.proposed_field && c.proposed_value && (
                      <div className="mt-2 rounded-lg border border-[#0B0B0D]/12 bg-white p-2.5 text-[11px]">
                        <span className="font-bold text-[#0B0B0D]">Usulan Teks Baru:</span>
                        <p className="mt-1 whitespace-pre-wrap text-[#27272A]">{c.proposed_value}</p>
                      </div>
                    )}

                    {canManageRevision && !isSigned && c.status === 'open' && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {c.proposed_field && c.proposed_value && (
                          <>
                            <button
                              type="button"
                              disabled={resolvingId === c.id}
                              onClick={() => void handleResolveRevision(c, 'approved')}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#0B0B0D] px-3 text-[11px] font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                            >
                              <Check size={13} weight="bold" />
                              {resolvingId === c.id ? 'Menerapkan...' : 'Setujui & Terapkan ke Dokumen'}
                            </button>
                            <button
                              type="button"
                              disabled={resolvingId === c.id}
                              onClick={() => void handleResolveRevision(c, 'rejected')}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-[11px] font-semibold text-[#4B4B52] hover:text-[#0B0B0D]"
                            >
                              <X size={13} weight="bold" /> Tolak
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={suggestingCommentId === c.id}
                          onClick={() => void handleSuggestCounter(c)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-[11px] font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5] disabled:opacity-45"
                        >
                          <Sparkle size={13} weight="fill" />
                          {suggestingCommentId === c.id ? 'Menyusun Fallback...' : 'Saran Fallback AI'}
                        </button>
                      </div>
                    )}

                    {counterByCommentId[c.id] && (
                      <div className="mt-3 space-y-2 rounded-lg border border-[#0B0B0D]/15 bg-white p-3 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#0B0B0D]">Analisis &amp; Saran Fallback AI (Internal)</span>
                          <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B0B0D]">
                            {counterByCommentId[c.id].risk_level.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-[#4B4B52]">{counterByCommentId[c.id].negotiation_note}</p>
                        {counterByCommentId[c.id].fallback_clause && (
                          <div className="rounded bg-[#F6F6F5] p-2 text-[#0B0B0D]">
                            <strong>Fallback Clause:</strong> {counterByCommentId[c.id].fallback_clause}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const s = counterByCommentId[c.id]
                            setCommentMsg(s.suggested_reply)
                            if (c.proposed_field) {
                              setSectionField(c.proposed_field)
                              setProposedVal(s.fallback_clause)
                            }
                          }}
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-[#0B0B0D] px-2.5 text-[10px] font-bold text-white hover:bg-[#27272A]"
                        >
                          Pakai sebagai Balasan Diskusi
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {!isSigned && (
              <form onSubmit={handlePostComment} className="space-y-3 border-t border-[#0B0B0D]/10 pt-4 text-xs">
                <div>
                  <label htmlFor="rev-field" className="mb-1 block font-semibold text-[#27272A]">
                    Bagian / Pasal yang Didiskusikan
                  </label>
                  <select
                    id="rev-field"
                    value={sectionField}
                    onChange={(e) => {
                      const next = e.target.value
                      setSectionField(next)
                      if (next && next !== 'custom_clauses') {
                        setProposedVal(String((terms as any)[next] ?? ''))
                      } else if (next === 'custom_clauses') {
                        setProposedVal(contract.custom_clauses || '')
                      } else {
                        setProposedVal('')
                      }
                    }}
                    className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs text-[#0B0B0D]"
                  >
                    {REVISION_FIELD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="rev-msg" className="mb-1 block font-semibold text-[#27272A]">
                    Catatan Diskusi / Alasan Usulan
                  </label>
                  <textarea
                    id="rev-msg"
                    rows={2}
                    required
                    value={commentMsg}
                    onChange={(e) => setCommentMsg(e.target.value)}
                    placeholder="mis. Boleh kita ubah termin pembayaran jadi Net 14 hari?"
                    className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-2.5 text-xs text-[#0B0B0D] focus:bg-white"
                  />
                </div>

                {sectionField && (
                  <div>
                    <label htmlFor="rev-val" className="mb-1 block font-semibold text-[#27272A]">
                      Teks / Nilai Usulan Revisi (otomatis menggantikan isi pasal jika disetujui)
                    </label>
                    {sectionField === 'ip_ownership_mode' ? (
                      <select
                        id="rev-val"
                        value={proposedVal}
                        onChange={(e) => setProposedVal(e.target.value)}
                        className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs"
                      >
                        <option value="client_full">Milik Penuh Klien Setelah Lunas</option>
                        <option value="joint_revenue_share">Kepemilikan Bersama (Joint IP / Bagi Hasil)</option>
                        <option value="rinz_licensed">Lisensi Penggunaan (Platform Tetap Milik Rinz)</option>
                      </select>
                    ) : (
                      <textarea
                        id="rev-val"
                        rows={3}
                        value={proposedVal}
                        onChange={(e) => setProposedVal(e.target.value)}
                        className="w-full rounded-lg border border-[#0B0B0D]/18 bg-white p-2.5 text-xs text-[#0B0B0D]"
                      />
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isPostingComment}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                >
                  <ChatCircleText size={14} weight="bold" />
                  {isPostingComment ? 'Mengirim...' : 'Kirim Catatan / Usul Revisi'}
                </button>
              </form>
            )}
          </div>

          {/* PANEL TANDA TANGAN DIGITAL KLIEN (Otomatis terkunci setelah TTD) */}
          {canSign && !isSigned && (
            <form
              ref={signRef}
              onSubmit={handleSignSubmit}
              className="mx-auto max-w-[210mm] space-y-4 rounded-xl border border-[#0B0B0D]/15 bg-white p-6 shadow-xs"
            >
              <div className="border-b border-[#0B0B0D]/10 pb-3">
                <h3 className="text-sm font-bold text-[#0B0B0D]">Setujui &amp; Tandatangani Kontrak Secara Digital</h3>
                <p className="text-xs text-[#4B4B52]">
                  Jika seluruh pasal sudah sesuai kesepakatan bersama, isi nama lengkap asli dan bubuhkan tanda tangan. Setelah disahkan, isi kontrak akan terkunci otomatis.
                </p>
              </div>

              <div>
                <label htmlFor="sig-real-name" className="mb-1.5 block text-xs font-bold text-[#0B0B0D]">
                  Nama Lengkap Asli Penandatangan (Wajib)
                </label>
                <input
                  id="sig-real-name"
                  required
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm font-semibold text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                />
              </div>

              <div className="inline-flex rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-1">
                <button
                  type="button"
                  onClick={() => setSignMode('draw')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                    signMode === 'draw' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                  }`}
                >
                  <PenNib size={14} weight="bold" /> Gambar Tanda Tangan
                </button>
                <button
                  type="button"
                  onClick={() => setSignMode('upload')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                    signMode === 'upload' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                  }`}
                >
                  <UploadSimple size={14} weight="bold" /> Upload Gambar TTD
                </button>
              </div>

              {signMode === 'draw' ? (
                <div className="space-y-2">
                  <div className="relative overflow-hidden rounded-xl border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5]">
                    <canvas
                      ref={canvasRef}
                      width={640}
                      height={190}
                      onPointerDown={startDraw}
                      onPointerMove={moveDraw}
                      onPointerUp={endDraw}
                      onPointerCancel={endDraw}
                      className="h-[170px] w-full cursor-crosshair touch-none bg-white"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#4B4B52]">
                    <span>Goreskan tanda tangan Anda di kotak putih di atas (mendukung layar sentuh &amp; mouse).</span>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="inline-flex items-center gap-1 rounded-md border border-[#0B0B0D]/15 bg-white px-2.5 py-1 font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                    >
                      <Eraser size={13} /> Hapus
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleUploadSig(e.target.files?.[0] || null)}
                    className="block w-full rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-3 text-xs text-[#0B0B0D] file:mr-3 file:rounded-md file:border-0 file:bg-[#0B0B0D] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                  {uploadedSig && (
                    <div className="flex items-center justify-center rounded-xl border border-[#0B0B0D]/12 bg-white p-4">
                      <img src={uploadedSig} alt="Pratinjau tanda tangan" className="max-h-28 object-contain" />
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
              >
                <CheckCircle size={16} weight="bold" aria-hidden="true" />
                <span>{isSubmitting ? 'Menyimpan & Mengunci Kontrak...' : 'Sah & Tempel Tanda Tangan ke Dokumen'}</span>
              </button>
            </form>
          )}

          {/* PENGAJUAN HAPUS KONTRAK (WAJIB PERSETUJUAN DUA PIHAK) */}
          {canUseDeleteFlow && !contract.delete_requested_by && (
            <section className="mx-auto max-w-[210mm] rounded-xl border border-[#0B0B0D]/12 bg-white p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <h3 className="text-xs font-bold text-[#0B0B0D]">Hapus / Batalkan Kontrak (Persetujuan Dua Pihak)</h3>
                  <p className="text-[11px] text-[#4B4B52]">
                    Kontrak tidak bisa dihapus sepihak. Pengajuan dari {mySide === 'rinz' ? 'Rinz Group' : clientName} harus disetujui terlebih dahulu oleh pihak {mySide === 'rinz' ? clientName : 'Rinz Group'}.
                  </p>
                  <input
                    type="text"
                    value={deleteReasonInput}
                    onChange={(e) => setDeleteReasonInput(e.target.value)}
                    placeholder="Alasan penghapusan kontrak (opsional, mis. diganti kontrak baru)"
                    className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D] focus:bg-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={isDeleteBusy}
                  onClick={() => void handleRequestDeletion()}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 text-xs font-bold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-45"
                >
                  <Trash size={14} weight="bold" aria-hidden="true" />
                  <span>{isDeleteBusy ? 'Mengajukan...' : 'Ajukan Hapus Kontrak'}</span>
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
