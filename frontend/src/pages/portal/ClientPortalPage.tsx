import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ChatCircleText, FileText, Paperclip, PenNib, SignOut, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { ContractDocumentView } from '../../components/ContractDocumentView'
import { PaginationBar } from '../../components/PaginationBar'
import { TicketMediaGrid, TicketMediaItem } from '../../components/TicketMediaBlock'
import { CustomSelect } from '../../components/ui/CustomSelect'
import {
  createValidatedTicket,
  fetchContracts,
  fetchInvoices,
  fetchServiceCatalog,
  fetchTicketMessages,
  fetchTickets,
  sendTicketMessage,
} from '../../services/psa'
import {
  TICKET_MAX_ATTACHMENTS,
  TICKET_MEDIA_ACCEPT,
  uploadTicketMedia,
  validateTicketMediaFile,
} from '../../services/ticketMedia'
import { formatIDR } from '../../services/finance'
import type { Contract, Invoice, ServiceCatalogItem, Ticket, TicketAttachment, TicketMessage } from '../../types/psa'

const PORTAL_PAGE_SIZE = 5

export function ClientPortalPage() {
  const { profile, isLoading: authLoading } = useMember()
  const { showAlert } = useUI()

  const [contracts, setContracts] = useState<Contract[]>([])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([])
  const [viewingContract, setViewingContract] = useState<Contract | null>(null)
  const [docInitialFocus, setDocInitialFocus] = useState<'document' | 'discussion' | 'sign'>('document')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [ticketPage, setTicketPage] = useState(1)
  const [invoicePage, setInvoicePage] = useState(1)

  const [serviceId, setServiceId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [ticketFiles, setTicketFiles] = useState<File[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Client Ticket Detail & Chat Modal
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null)
  const [ticketMsgs, setTicketMsgs] = useState<TicketMessage[]>([])
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [replyFile, setReplyFile] = useState<File | null>(null)
  const [isSendingReply, setIsSendingReply] = useState(false)

  useEffect(() => {
    if (profile) void loadPortal()
  }, [profile?.id])

  const loadPortal = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [cons, tkts, invs, svcs] = await Promise.all([
        fetchContracts(),
        fetchTickets(),
        fetchInvoices(),
        fetchServiceCatalog(),
      ])
      setContracts(cons)
      setTickets(tkts)
      setInvoices(invs)
      const activeSvcs = svcs.filter((s) => s.is_active)
      setCatalog(activeSvcs)
      if (!serviceId && activeSvcs.length > 0) setServiceId(activeSvcs[0].id)
      setTicketPage(1)
      setInvoicePage(1)
    } catch (err: any) {
      setLoadError(err?.message || 'Gagal memuat data portal klien. Periksa koneksi Anda.')
    } finally {
      setIsLoading(false)
    }
  }

  if (authLoading) {
    return (
      <div className="finance-workbench flex min-h-screen items-center justify-center bg-[#F6F6F5]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B0B0D]/15 border-t-[#0B0B0D]" />
      </div>
    )
  }

  if (!profile) return <Navigate to="/portal/login" replace />

  const activeContract = contracts.find((c) => c.status === 'active') || contracts[0]
  const accountId = profile.accountId || activeContract?.account_id

  // Dynamic services following active contract's included_service_ids (or full active catalog if unrestricted)
  const contractIncludedIds = activeContract?.contract_terms?.included_service_ids
  const hasRestrictedServices = Array.isArray(contractIncludedIds) && contractIncludedIds.length > 0
  const contractServices = activeContract
    ? hasRestrictedServices
      ? catalog.filter((s) => contractIncludedIds.includes(s.id))
      : catalog
    : []

  const isRevenueShareOnly =
    Boolean(activeContract) &&
    Number(activeContract?.contract_terms?.revenue_share_pct || 0) > 0 &&
    Number(activeContract?.monthly_retainer_idr || 0) === 0

  const serviceSelectOptions = contractServices.map((s) => {
    const sublabel = s.is_covered_by_retainer
      ? isRevenueShareOnly
        ? 'Termasuk Kemitraan Bagi Hasil · Kuota Kontrak'
        : 'Termasuk Retainer · Kuota Kontrak'
      : `Out-of-Scope · ${
          s.standard_rate_idr > 0
            ? formatIDR(s.standard_rate_idr)
            : `Overage ${formatIDR(activeContract?.overage_hourly_rate_idr || 0)}/jam`
        }`
    return { value: s.id, label: s.name, sublabel }
  })

  useEffect(() => {
    if (contractServices.length === 0) {
      if (serviceId) setServiceId('')
      return
    }
    if (!contractServices.some((s) => s.id === serviceId)) {
      setServiceId(contractServices[0].id)
    }
  }, [activeContract?.id, catalog.length, hasRestrictedServices])

  const ticketPct = activeContract?.monthly_ticket_quota
    ? Math.min(100, Math.round((activeContract.tickets_used / activeContract.monthly_ticket_quota) * 100))
    : 0
  const hourPct = activeContract?.monthly_hour_quota
    ? Math.min(100, Math.round((Number(activeContract.hours_used) / Number(activeContract.monthly_hour_quota)) * 100))
    : 0

  const pagedTickets = tickets.slice((ticketPage - 1) * PORTAL_PAGE_SIZE, ticketPage * PORTAL_PAGE_SIZE)
  const pagedInvoices = invoices.slice((invoicePage - 1) * PORTAL_PAGE_SIZE, invoicePage * PORTAL_PAGE_SIZE)

  const handleAddTicketFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const next = [...ticketFiles]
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
    setTicketFiles(next)
  }

  const openTicketChat = async (t: Ticket) => {
    setActiveTicket(t)
    setReplyText('')
    setReplyFile(null)
    setLoadingMsgs(true)
    try {
      const msgs = await fetchTicketMessages(t.id)
      setTicketMsgs(msgs)
    } catch {
      setTicketMsgs([])
    } finally {
      setLoadingMsgs(false)
    }
  }

  const handleSendPortalReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeTicket || !profile || (!replyText.trim() && !replyFile)) return
    setIsSendingReply(true)
    try {
      let uploaded: TicketAttachment | null = null
      if (replyFile) {
        uploaded = await uploadTicketMedia(replyFile)
      }
      await sendTicketMessage({
        ticketId: activeTicket.id,
        senderId: profile.id,
        content: replyText.trim() || (uploaded?.type === 'video' ? '[Lampiran Video]' : '[Lampiran Gambar]'),
        isInternalNote: false,
        imageUrl: uploaded?.url || null,
        attachmentType: uploaded?.type || null,
      })
      setReplyText('')
      setReplyFile(null)
      const msgs = await fetchTicketMessages(activeTicket.id)
      setTicketMsgs(msgs)
    } catch (err: any) {
      await showAlert('Gagal mengirim balasan: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsSendingReply(false)
    }
  }

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accountId || !title.trim()) {
      await showAlert('Akun perusahaan Anda belum tertaut ke kontrak aktif. Hubungi tim kami.', 'Perhatian')
      return
    }
    setIsSubmitting(true)
    try {
      const uploadedAttachments: TicketAttachment[] = []
      for (const f of ticketFiles) {
        uploadedAttachments.push(await uploadTicketMedia(f))
      }
      await createValidatedTicket({
        accountId,
        serviceId: serviceId || null,
        title,
        description,
        attachments: uploadedAttachments,
      })
      setTitle('')
      setDescription('')
      setTicketFiles([])
      await showAlert('Tiket layanan berhasil dibuat dan masuk antrean SLA.', 'Terkirim')
      await loadPortal()
    } catch (err: any) {
      await showAlert(err.message || 'Gagal membuat tiket.', 'Validasi Kontrak')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="finance-workbench min-h-screen overflow-x-clip bg-[#F6F6F5] text-[#0B0B0D]">
      <header className="sticky top-0 z-30 border-b border-[#0B0B0D]/10 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/logo/RINZ.png"
              alt="Rinz Group"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 object-contain"
            />
            <span className="truncate text-sm font-bold text-[#0B0B0D]">RINZ GROUP</span>
            <span className="hidden rounded border border-[#0B0B0D]/12 bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4B4B52] sm:inline-block">
              Client Portal
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {profile.appRole !== 'client' && (
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[#0B0B0D]/18 px-3 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#F6F6F5] sm:min-h-[38px]"
              >
                <span className="hidden sm:inline">Kembali ke Internal</span>
                <span className="sm:hidden">Internal</span>
              </Link>
            )}
            <Link
              to="/portal/login"
              onClick={() => import('../../services/supabase').then((s) => s.supabase.auth.signOut())}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold !text-white transition-colors hover:bg-[#27272A] sm:min-h-[38px]"
            >
              <SignOut size={15} aria-hidden="true" />
              <span>Keluar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:px-8 md:py-8">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Halo, {profile.name}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Portal Layanan &amp; Tagihan Klien
          </h1>
        </div>

        {loadError && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#991B1B]/25 bg-white p-4 text-xs text-[#991B1B] sm:flex-row sm:items-center">
            <p className="font-semibold">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadPortal()}
              className="min-h-[44px] shrink-0 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white sm:min-h-[36px]"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Active Contract Summary */}
        <section className="on-dark rounded-xl bg-[#0B0B0D] p-5 text-white sm:p-6">
          {isLoading ? (
            <p className="text-xs text-white/75">Memuat ringkasan kontrak aktif...</p>
          ) : activeContract ? (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase text-white/65">Kontrak Aktif</p>
                  <h2 className="mt-1 break-words text-lg font-bold sm:text-xl">{activeContract.title}</h2>
                  <p className="mt-0.5 text-xs text-white/75">
                    {activeContract.contract_number} · Berlaku s/d {activeContract.end_date}
                  </p>
                  {activeContract.delete_requested_by && (
                    <p className="mt-2 inline-block rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white">
                      {activeContract.delete_requested_by === 'rinz'
                        ? 'Rinz Group mengajukan hapus kontrak (klik Lihat Kontrak untuk konfirmasi)'
                        : 'Pengajuan hapus kontrak Anda menunggu persetujuan Rinz Group'}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  {!activeContract.client_signed_at && (
                    <button
                      type="button"
                      onClick={() => {
                        setDocInitialFocus('discussion')
                        setViewingContract(activeContract)
                      }}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:min-h-[40px] sm:w-auto"
                    >
                      <ChatCircleText size={15} weight="bold" aria-hidden="true" />
                      <span>Ajukan Diskusi / Usul Revisi</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDocInitialFocus(activeContract.client_signed_at ? 'document' : 'sign')
                      setViewingContract(activeContract)
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-white px-4 text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-white/90 sm:min-h-[40px] sm:w-auto"
                  >
                    {activeContract.client_signed_at ? (
                      <>
                        <FileText size={15} weight="bold" aria-hidden="true" />
                        <span>Lihat Kontrak (Terkunci · Sah)</span>
                      </>
                    ) : (
                      <>
                        <PenNib size={15} weight="bold" aria-hidden="true" />
                        <span>Setujui &amp; Tandatangani</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-white/12 pt-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-white/70">Kuota tiket bulanan</span>
                    <span className="font-bold tabular-nums">
                      {activeContract.tickets_used} / {activeContract.monthly_ticket_quota}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div className="h-full rounded-full bg-white" style={{ width: `${ticketPct}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-white/70">Kuota jam kerja</span>
                    <span className="font-bold tabular-nums">
                      {Number(activeContract.hours_used).toFixed(1)} / {Number(activeContract.monthly_hour_quota).toFixed(0)} jam
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div className="h-full rounded-full bg-white" style={{ width: `${hourPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/80">Belum ada kontrak aktif yang tertaut ke akun Anda.</p>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Submit Ticket Form */}
          <section className="h-fit rounded-xl border border-[#0B0B0D]/10 bg-white p-5 sm:p-6 lg:col-span-5">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Buat Tiket / Request Update Service</h2>
            <p className="mt-1 text-xs text-[#4B4B52]">
              Setiap tiket otomatis dihitung terhadap SLA dan kuota kontrak aktif Anda.
            </p>
            <form onSubmit={handleSubmitTicket} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="portal-svc" className="mb-1 block font-semibold text-[#27272A]">
                  Jenis Layanan
                </label>
                <CustomSelect
                  id="portal-svc"
                  value={serviceId}
                  onChange={setServiceId}
                  options={serviceSelectOptions}
                  disabled={!activeContract || serviceSelectOptions.length === 0}
                  placeholder={
                    !activeContract
                      ? 'Belum ada kontrak aktif'
                      : 'Pilih jenis layanan sesuai kontrak...'
                  }
                />
                {activeContract && (
                  <p className="mt-1 text-[10px] text-[#4B4B52]">
                    {hasRestrictedServices
                      ? `Menampilkan ${contractServices.length} layanan yang tercakup dalam kontrak ${activeContract.contract_number}.`
                      : `Menyesuaikan skema kontrak ${activeContract.contract_number}.`}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="portal-title" className="mb-1 block font-semibold text-[#27272A]">
                  Ringkasan Kendala / Permintaan
                </label>
                <input
                  id="portal-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="mis. Perbaikan form login aplikasi"
                  className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm text-[#0B0B0D] focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="portal-desc" className="mb-1 block font-semibold text-[#27272A]">
                  Detail
                </label>
                <textarea
                  id="portal-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan langkah reproduksi atau kebutuhan perubahan..."
                  className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm text-[#0B0B0D] focus:bg-white"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#27272A]">Lampiran Gambar / Video (Opsional)</span>
                  <span className="text-[10px] text-[#4B4B52]">Maks 3 file · Foto 5MB / Video 15MB</span>
                </div>
                <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-white">
                  <Paperclip size={15} weight="bold" aria-hidden="true" />
                  <span>
                    {ticketFiles.length >= TICKET_MAX_ATTACHMENTS
                      ? 'Batas 3 lampiran tercapai'
                      : 'Pilih Gambar / Video (JPG, PNG, MP4, WebM)'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept={TICKET_MEDIA_ACCEPT}
                    disabled={isSubmitting || ticketFiles.length >= TICKET_MAX_ATTACHMENTS}
                    onChange={(e) => {
                      void handleAddTicketFiles(e.target.files)
                      e.target.value = ''
                    }}
                    className="hidden"
                  />
                </label>
                {ticketFiles.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {ticketFiles.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] px-3 py-1.5 text-[11px]"
                      >
                        <span className="truncate font-medium text-[#0B0B0D]">
                          {f.name} ({(f.size / (1024 * 1024)).toFixed(1)} MB)
                        </span>
                        <button
                          type="button"
                          onClick={() => setTicketFiles((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Hapus ${f.name}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#4B4B52] hover:bg-white hover:text-[#0B0B0D]"
                        >
                          <X size={13} weight="bold" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={isSubmitting || !accountId}
                className="min-h-[44px] w-full rounded-lg bg-[#0B0B0D] text-xs font-bold text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSubmitting ? 'Mengunggah & Mengirim...' : 'Kirim Tiket Layanan'}
              </button>
            </form>
          </section>

          {/* Tickets + Invoices */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#0B0B0D]">Tiket Layanan Anda ({tickets.length})</h2>
              </div>
              {isLoading ? (
                <p className="text-xs text-[#4B4B52]">Memuat daftar tiket...</p>
              ) : tickets.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#0B0B0D]/15 bg-[#F6F6F5]/60 p-5 text-center text-xs text-[#4B4B52]">
                  Belum ada tiket yang diajukan.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-[#0B0B0D]/8">
                    {pagedTickets.map((t) => {
                      const isDone = t.status === 'resolved' || t.status === 'closed'
                      const attCount = Array.isArray(t.attachments) ? t.attachments.length : 0
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => void openTicketChat(t)}
                          className="flex w-full flex-col justify-between gap-2 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:opacity-80 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="break-words text-sm font-bold text-[#0B0B0D]">{t.title}</p>
                            <p className="mt-0.5 text-[11px] text-[#4B4B52]">
                              {t.ticket_number} · SLA:{' '}
                              {t.resolution_due_at ? new Date(t.resolution_due_at).toLocaleDateString('id-ID') : '-'}
                              {attCount > 0 ? ` · ${attCount} lampiran` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-fit shrink-0 rounded px-2.5 py-1 text-[10px] font-bold uppercase ${
                                isDone
                                  ? 'bg-[#0B0B0D] text-white'
                                  : 'border border-[#0B0B0D]/15 bg-[#F6F6F5] text-[#0B0B0D]'
                              }`}
                            >
                              {t.status.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] font-semibold text-[#0B0B0D] underline">Diskusi</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                  <PaginationBar
                    page={ticketPage}
                    totalItems={tickets.length}
                    pageSize={PORTAL_PAGE_SIZE}
                    onPageChange={setTicketPage}
                    itemLabel="tiket"
                  />
                </>
              )}
            </section>

            <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5 sm:p-6">
              <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">Tagihan / Invoices ({invoices.length})</h2>
              {isLoading ? (
                <p className="text-xs text-[#4B4B52]">Memuat daftar tagihan...</p>
              ) : invoices.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#0B0B0D]/15 bg-[#F6F6F5]/60 p-5 text-center text-xs text-[#4B4B52]">
                  Belum ada tagihan.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-[#0B0B0D]/8">
                    {pagedInvoices.map((inv) => {
                      const paid = Number(inv.paid_amount_idr || 0)
                      const remaining = Math.max(0, Number(inv.total_idr || 0) - paid)
                      const isPaid = inv.status === 'paid' || remaining === 0
                      return (
                        <div key={inv.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                            <div className="min-w-0">
                              <p className="break-all font-mono text-xs font-bold text-[#0B0B0D]">
                                {inv.invoice_number}
                                {inv.billing_period ? ` · ${inv.billing_period}` : ''}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#4B4B52]">Jatuh tempo: {inv.due_date}</p>
                            </div>
                            <div className="flex items-center justify-between gap-2 sm:block sm:text-right">
                              <p className="text-sm font-bold tabular-nums text-[#0B0B0D]">
                                {formatIDR(inv.total_idr)}
                              </p>
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isPaid
                                    ? 'bg-[#0B0B0D] text-white'
                                    : 'border border-[#0B0B0D]/15 bg-[#F6F6F5] text-[#0B0B0D]'
                                }`}
                              >
                                {inv.status}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-wrap justify-between gap-2 text-[11px] text-[#4B4B52]">
                            <span>
                              Sudah diterima: <strong className="tabular-nums text-[#0B0B0D]">{formatIDR(paid)}</strong>
                            </span>
                            <span>
                              Sisa tagihan: <strong className="tabular-nums text-[#0B0B0D]">{formatIDR(remaining)}</strong>
                            </span>
                          </div>
                          {inv.payment_instructions && remaining > 0 && (
                            <p className="break-words rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] px-3 py-2 text-[11px] text-[#27272A]">
                              Transfer ke: <strong>{inv.payment_instructions}</strong>
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <PaginationBar
                    page={invoicePage}
                    totalItems={invoices.length}
                    pageSize={PORTAL_PAGE_SIZE}
                    onPageChange={setInvoicePage}
                    itemLabel="tagihan"
                  />
                </>
              )}
            </section>
          </div>
        </div>
      </main>

      {activeTicket && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Diskusi tiket ${activeTicket.ticket_number}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5"
          onClick={() => setActiveTicket(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#0B0B0D]/15 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#0B0B0D]/10 px-5 py-3.5">
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-bold text-[#4B4B52]">{activeTicket.ticket_number}</p>
                <h2 className="truncate text-sm font-bold text-[#0B0B0D]">{activeTicket.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                aria-label="Tutup diskusi tiket"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto bg-[#F6F6F5] p-4 sm:p-5">
              <div className="rounded-xl border border-[#0B0B0D]/10 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase text-[#4B4B52]">Deskripsi Kendala</p>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#0B0B0D]">
                  {activeTicket.description || 'Tidak ada deskripsi tambahan.'}
                </p>
                <TicketMediaGrid attachments={activeTicket.attachments} />
              </div>

              <div className="space-y-2.5">
                {loadingMsgs ? (
                  <p className="py-6 text-center text-xs text-[#4B4B52]">Memuat percakapan...</p>
                ) : ticketMsgs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#4B4B52]">Belum ada balasan. Kirim pesan atau lampiran di bawah.</p>
                ) : (
                  ticketMsgs.map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#0B0B0D]/10 bg-white p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0B0B0D]">{m.employee_profiles?.name || 'Tim Rinz'}</span>
                        <span className="text-[10px] text-[#4B4B52]">
                          {new Date(m.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      {m.content && <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#18181B]">{m.content}</p>}
                      {m.image_url && (
                        <div className="mt-2.5 max-w-sm">
                          <TicketMediaItem url={m.image_url} type={m.attachment_type} />
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleSendPortalReply} className="shrink-0 space-y-2 border-t border-[#0B0B0D]/10 bg-white p-4">
              {replyFile && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 py-1.5 text-xs">
                  <span className="truncate font-medium text-[#0B0B0D]">
                    {replyFile.name} ({(replyFile.size / (1024 * 1024)).toFixed(1)} MB)
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyFile(null)}
                    aria-label="Hapus lampiran balasan"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#4B4B52] hover:bg-white"
                  >
                    <X size={13} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <label
                  title="Lampirkan gambar (maks 5 MB) atau video (maks 15 MB)"
                  className="flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#0B0B0D]/18 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]"
                >
                  <Paperclip size={18} weight="bold" aria-hidden="true" />
                  <input
                    type="file"
                    accept={TICKET_MEDIA_ACCEPT}
                    disabled={isSendingReply}
                    onChange={async (e) => {
                      const f = e.target.files?.[0] || null
                      e.target.value = ''
                      if (!f) return
                      const check = validateTicketMediaFile(f)
                      if (!check.ok) {
                        await showAlert(check.error, 'Batas Lampiran')
                        return
                      }
                      setReplyFile(f)
                    }}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Tulis balasan atau kirim foto/video..."
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={isSendingReply || (!replyText.trim() && !replyFile)}
                  className="min-h-[44px] shrink-0 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white disabled:opacity-45"
                >
                  {isSendingReply ? 'Mengirim...' : 'Kirim'}
                </button>
              </div>
              <p className="text-[10px] text-[#4B4B52]">Mendukung gambar (maks 5 MB) dan video (maks 15 MB).</p>
            </form>
          </div>
        </div>
      )}

      {viewingContract && (
        <ContractDocumentView
          contract={viewingContract}
          clientName={viewingContract.accounts?.name || profile.name}
          canSign={true}
          initialFocus={docInitialFocus}
          onSigned={(updated) => {
            setViewingContract(updated)
            setContracts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
          }}
          onContractUpdated={(updated) => {
            setViewingContract(updated)
            setContracts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
          }}
          onContractDeleted={(deletedId) => {
            setViewingContract(null)
            setContracts((prev) => prev.filter((c) => c.id !== deletedId))
          }}
          onClose={() => setViewingContract(null)}
        />
      )}
    </div>
  )
}
