import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Paperclip, Plus, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import {
  createValidatedTicket,
  fetchAccounts,
  fetchServiceCatalog,
  fetchTickets,
} from '../../services/psa'
import {
  TICKET_MAX_ATTACHMENTS,
  TICKET_MEDIA_ACCEPT,
  uploadTicketMedia,
  validateTicketMediaFile,
} from '../../services/ticketMedia'
import type { Account, PriorityLevel, ServiceCatalogItem, Ticket, TicketAttachment, TicketStatus } from '../../types/psa'

export function TicketsPage() {
  const { profile } = useMember()
  const { showAlert } = useUI()

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [isNewOpen, setIsNewOpen] = useState(false)
  const [newTicketFiles, setNewTicketFiles] = useState<File[]>([])
  const [form, setForm] = useState({
    accountId: '',
    serviceId: '',
    title: '',
    description: '',
    priority: 'medium' as PriorityLevel,
    allowOosWithoutContract: false,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const canAllowOos =
    profile?.appRole === 'holding_admin' ||
    profile?.appRole === 'marketing_sales'

  useEffect(() => {
    void loadAll()
  }, [])

  useEffect(() => {
    if (!isNewOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsNewOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isNewOpen])

  const loadAll = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [tList, accList, svcList] = await Promise.all([
        fetchTickets(),
        fetchAccounts(),
        fetchServiceCatalog(),
      ])
      setTickets(tList)
      setAccounts(accList)
      setCatalog(svcList)
      if (!form.accountId && accList.length > 0) {
        setForm((prev) => ({ ...prev, accountId: accList[0].id }))
      }
      if (!form.serviceId && svcList.length > 0) {
        setForm((prev) => ({ ...prev, serviceId: svcList[0].id }))
      }
    } catch (err: any) {
      setLoadError(
        err?.message?.includes('does not exist')
          ? 'Tabel Ticketing belum dibuat di Supabase. Jalankan supabase_psa_phase2_ticketing.sql.'
          : err?.message || 'Gagal memuat tiket.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const next = [...newTicketFiles]
    for (const f of Array.from(fileList)) {
      if (next.length >= TICKET_MAX_ATTACHMENTS) {
        await showAlert(`Maksimal ${TICKET_MAX_ATTACHMENTS} lampiran gambar/video per tiket.`, 'Batas Lampiran')
        break
      }
      const check = validateTicketMediaFile(f)
      if (!check.ok) {
        await showAlert(check.error, 'Batas Lampiran')
        continue
      }
      next.push(f)
    }
    setNewTicketFiles(next)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.accountId || !form.title.trim()) return
    setIsSubmitting(true)
    try {
      const uploadedAttachments: TicketAttachment[] = []
      for (const f of newTicketFiles) {
        uploadedAttachments.push(await uploadTicketMedia(f))
      }
      await createValidatedTicket({
        accountId: form.accountId,
        serviceId: form.serviceId || null,
        title: form.title,
        description: form.description,
        priority: form.priority,
        allowOosWithoutContract: form.allowOosWithoutContract,
        attachments: uploadedAttachments,
      })
      setIsNewOpen(false)
      setNewTicketFiles([])
      setForm((prev) => ({ ...prev, title: '', description: '' }))
      await loadAll()
    } catch (err: any) {
      await showAlert(err.message || 'Gagal membuat tiket.', 'Validasi Kontrak / SLA')
    } finally {
      setIsSubmitting(false)
    }
  }

  const visibleTickets =
    statusFilter === 'all' ? tickets : tickets.filter((t) => t.status === statusFilter)

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Enterprise Service Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Service Tickets &amp; SLA Queue
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Setiap tiket otomatis tervalidasi terhadap kontrak aktif CRM, kuota bulanan, dan tenggat SLA.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewOpen(true)}
          disabled={accounts.length === 0}
          className="inline-flex min-h-[42px] items-center gap-1.5 self-start rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
        >
          <Plus size={15} weight="bold" aria-hidden="true" />
          Buat Tiket Baru
        </button>
      </header>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter status tiket">
        {(
          [
            ['all', 'Semua'],
            ['open', 'Open'],
            ['in_progress', 'In Progress'],
            ['escalated_to_work', 'Eskalasi Work'],
            ['resolved', 'Resolved'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            role="tab"
            aria-selected={statusFilter === val}
            onClick={() => setStatusFilter(val)}
            className={`min-h-[38px] rounded-md px-3.5 text-xs font-semibold transition-colors ${
              statusFilter === val
                ? 'bg-[#0B0B0D] text-white'
                : 'border border-[#0B0B0D]/15 bg-white text-[#27272A] hover:bg-[#F6F6F5]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-[#0B0B0D]/10 bg-white p-10 text-center text-sm text-[#4B4B52]">
          Memuat antrean tiket...
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-[#991B1B]/25 bg-white p-6 text-sm text-[#991B1B]">
          <p className="font-semibold">{loadError}</p>
          <button type="button" onClick={() => void loadAll()} className="mt-3 min-h-[38px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white">
            Coba Lagi
          </button>
        </div>
      ) : visibleTickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-12 text-center text-sm text-[#4B4B52]">
          Tidak ada tiket pada kategori ini.
        </div>
      ) : (
        <div className="divide-y divide-[#0B0B0D]/8 overflow-hidden rounded-xl border border-[#0B0B0D]/10 bg-white">
          {visibleTickets.map((t) => {
            const isBreached =
              t.resolution_due_at &&
              !['resolved', 'closed'].includes(t.status) &&
              new Date(t.resolution_due_at).getTime() < Date.now()

            return (
              <Link
                key={t.id}
                to={`/tickets/${t.id}`}
                className="flex flex-col justify-between gap-3 p-5 transition-colors hover:bg-[#F6F6F5]/70 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#4B4B52]">
                      {t.ticket_number}
                    </span>
                    <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B0B0D]">
                      {t.priority}
                    </span>
                    {t.is_billable_oos && (
                      <span className="rounded bg-[#1E40AF] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        Out-of-Scope (Billable)
                      </span>
                    )}
                    {isBreached && (
                      <span className="rounded bg-[#991B1B] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        SLA Terlewat
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 truncate text-sm font-bold text-[#0B0B0D]">{t.title}</h2>
                  <p className="mt-0.5 text-xs text-[#4B4B52]">
                    {t.accounts?.name || '-'} · {t.service_catalog?.name || 'Umum'}
                    {t.linked_mission_id ? ' · Terhubung ke Work/Mission' : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3 text-right">
                  <div>
                    <span className="rounded bg-[#0B0B0D] px-2.5 py-1 text-[10px] font-bold uppercase text-white">
                      {t.status.replace(/_/g, ' ')}
                    </span>
                    {t.resolution_due_at && (
                      <p className="mt-1 text-[11px] text-[#4B4B52]">
                        SLA: {new Date(t.resolution_due_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {isNewOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="new-tkt-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="new-tkt-title" className="text-lg font-bold">Buat Tiket Layanan</h2>
              <button type="button" onClick={() => setIsNewOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#4B4B52]">
              Sistem akan memvalidasi kontrak aktif &amp; menghitung tenggat SLA secara otomatis.
            </p>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="tkt-acc" className="mb-1 block font-semibold text-[#27272A]">Klien / Account</label>
                <select id="tkt-acc" required value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.code} · {a.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="tkt-svc" className="mb-1 block font-semibold text-[#27272A]">Katalog Layanan</label>
                  <select id="tkt-svc" value={form.serviceId} onChange={(e) => setForm({ ...form, serviceId: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    <option value="">Umum</option>
                    {catalog.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tkt-prio" className="mb-1 block font-semibold text-[#27272A]">Prioritas</label>
                  <select id="tkt-prio" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="tkt-title" className="mb-1 block font-semibold text-[#27272A]">Judul Tiket</label>
                <input id="tkt-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="mis. Update halaman checkout web" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>
              <div>
                <label htmlFor="tkt-desc" className="mb-1 block font-semibold text-[#27272A]">Detail Permintaan</label>
                <textarea id="tkt-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm focus:bg-white" />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#27272A]">Lampiran Gambar / Video</span>
                  <span className="text-[10px] text-[#4B4B52]">Maks 3 file · Foto 5MB / Video 15MB</span>
                </div>
                <label className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-white">
                  <Paperclip size={15} weight="bold" aria-hidden="true" />
                  <span>
                    {newTicketFiles.length >= TICKET_MAX_ATTACHMENTS
                      ? 'Batas 3 lampiran tercapai'
                      : 'Pilih Gambar / Video (JPG, PNG, MP4, WebM)'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept={TICKET_MEDIA_ACCEPT}
                    disabled={isSubmitting || newTicketFiles.length >= TICKET_MAX_ATTACHMENTS}
                    onChange={(e) => {
                      void handleAddFiles(e.target.files)
                      e.target.value = ''
                    }}
                    className="hidden"
                  />
                </label>
                {newTicketFiles.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {newTicketFiles.map((f, idx) => (
                      <div key={`${f.name}-${idx}`} className="flex items-center justify-between gap-2 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] px-3 py-1.5 text-[11px]">
                        <span className="truncate font-medium text-[#0B0B0D]">
                          {f.name} ({(f.size / (1024 * 1024)).toFixed(1)} MB)
                        </span>
                        <button
                          type="button"
                          onClick={() => setNewTicketFiles((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Hapus ${f.name}`}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#4B4B52] hover:bg-white"
                        >
                          <X size={13} weight="bold" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {canAllowOos && (
                <label className="flex items-center gap-2 font-semibold text-[#27272A]">
                  <input type="checkbox" checked={form.allowOosWithoutContract} onChange={(e) => setForm({ ...form, allowOosWithoutContract: e.target.checked })} className="h-4 w-4 accent-[#0B0B0D]" />
                  Izinkan buat tiket Out-of-Scope meski belum ada kontrak aktif
                </label>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsNewOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isSubmitting} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">{isSubmitting ? 'Memvalidasi...' : 'Buat Tiket'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
