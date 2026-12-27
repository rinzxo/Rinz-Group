import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ChatCircleText, FileText, PenNib, SignOut } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { ContractDocumentView } from '../../components/ContractDocumentView'
import {
  createValidatedTicket,
  fetchContracts,
  fetchInvoices,
  fetchServiceCatalog,
  fetchTickets,
} from '../../services/psa'
import { formatIDR } from '../../services/finance'
import type { Contract, Invoice, ServiceCatalogItem, Ticket } from '../../types/psa'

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

  const [serviceId, setServiceId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (profile) void loadPortal()
  }, [profile?.id])

  const loadPortal = async () => {
    setIsLoading(true)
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
      setCatalog(svcs.filter((s) => s.is_active))
      if (!serviceId && svcs.length > 0) setServiceId(svcs[0].id)
    } catch {
      // Handled gracefully by empty state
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

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accountId || !title.trim()) {
      await showAlert('Akun perusahaan Anda belum tertaut ke kontrak aktif. Hubungi tim kami.', 'Perhatian')
      return
    }
    setIsSubmitting(true)
    try {
      await createValidatedTicket({
        accountId,
        serviceId: serviceId || null,
        title,
        description,
      })
      setTitle('')
      setDescription('')
      await showAlert('Tiket layanan berhasil dibuat dan masuk antrean SLA.', 'Terkirim')
      await loadPortal()
    } catch (err: any) {
      await showAlert(err.message || 'Gagal membuat tiket.', 'Validasi Kontrak')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="finance-workbench min-h-screen bg-[#F6F6F5] text-[#0B0B0D]">
      <header className="flex h-16 items-center justify-between border-b border-[#0B0B0D]/10 bg-white px-5 md:px-8">
        <div className="flex items-center gap-2.5">
          <img src="/assets/logo/RINZ.png" alt="Rinz Group" width={28} height={28} className="h-7 w-7 object-contain" />
          <span className="text-sm font-bold text-[#0B0B0D]">RINZ GROUP</span>
          <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4B4B52]">
            Client Portal
          </span>
        </div>
        <div className="flex items-center gap-3">
          {profile.appRole !== 'client' && (
            <Link to="/" className="min-h-[36px] inline-flex items-center rounded-lg border border-[#0B0B0D]/18 px-3 text-xs font-semibold">
              Kembali ke Internal
            </Link>
          )}
          <Link
            to="/portal/login"
            onClick={() => import('../../services/supabase').then((s) => s.supabase.auth.signOut())}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3 text-xs font-bold !text-white"
          >
            <SignOut size={15} aria-hidden="true" />
            Keluar
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-5 md:p-8">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Halo, {profile.name}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D]">
            Portal Layanan &amp; Tagihan Klien
          </h1>
        </div>

        {/* Active Contract Summary */}
        <section className="on-dark rounded-xl bg-[#0B0B0D] p-6 text-white">
          {activeContract ? (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase text-white/65">Kontrak Aktif</p>
                <h2 className="mt-1 text-lg font-bold">{activeContract.title}</h2>
                <p className="text-xs text-white/75">
                  {activeContract.contract_number} · Berlaku s/d {activeContract.end_date}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <div>
                  <p className="text-2xl font-bold">
                    {activeContract.tickets_used}/{activeContract.monthly_ticket_quota}
                  </p>
                  <p className="text-[11px] text-white/70">Kuota tiket</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {Number(activeContract.hours_used).toFixed(1)}/{Number(activeContract.monthly_hour_quota).toFixed(0)}h
                  </p>
                  <p className="text-[11px] text-white/70">Kuota jam</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!activeContract.client_signed_at && (
                    <button
                      type="button"
                      onClick={() => {
                        setDocInitialFocus('discussion')
                        setViewingContract(activeContract)
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <ChatCircleText size={15} weight="bold" aria-hidden="true" />
                      Ajukan Diskusi / Usul Revisi
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDocInitialFocus(activeContract.client_signed_at ? 'document' : 'sign')
                      setViewingContract(activeContract)
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-4 text-xs font-bold text-[#0B0B0D] hover:bg-white/90"
                  >
                    {activeContract.client_signed_at ? (
                      <>
                        <FileText size={15} weight="bold" aria-hidden="true" />
                        Lihat Kontrak (Terkunci · Sah)
                      </>
                    ) : (
                      <>
                        <PenNib size={15} weight="bold" aria-hidden="true" />
                        Setujui &amp; Tandatangani
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/80">Belum ada kontrak aktif yang tertaut ke akun Anda.</p>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Submit Ticket Form */}
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6 lg:col-span-5">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Buat Tiket / Request Update Service</h2>
            <form onSubmit={handleSubmitTicket} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="portal-svc" className="mb-1 block font-semibold text-[#27272A]">Jenis Layanan</label>
                <select id="portal-svc" value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                  {catalog.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.is_covered_by_retainer ? 'Retainer' : 'Out-of-Scope'})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="portal-title" className="mb-1 block font-semibold text-[#27272A]">Ringkasan Kendala / Permintaan</label>
                <input id="portal-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="mis. Perbaikan form login aplikasi" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>
              <div>
                <label htmlFor="portal-desc" className="mb-1 block font-semibold text-[#27272A]">Detail</label>
                <textarea id="portal-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm focus:bg-white" />
              </div>
              <button type="submit" disabled={isSubmitting || !accountId} className="min-h-[42px] w-full rounded-lg bg-[#0B0B0D] text-xs font-bold text-white disabled:opacity-45">
                {isSubmitting ? 'Mengirim...' : 'Kirim Tiket Layanan'}
              </button>
            </form>
          </section>

          {/* Tickets + Invoices */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
              <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">Tiket Layanan Anda ({tickets.length})</h2>
              {isLoading ? (
                <p className="text-xs text-[#4B4B52]">Memuat...</p>
              ) : tickets.length === 0 ? (
                <p className="text-xs text-[#4B4B52]">Belum ada tiket yang diajukan.</p>
              ) : (
                <div className="divide-y divide-[#0B0B0D]/8">
                  {tickets.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0B0B0D]">{t.title}</p>
                        <p className="text-[11px] text-[#4B4B52]">
                          {t.ticket_number} · SLA: {t.resolution_due_at ? new Date(t.resolution_due_at).toLocaleDateString('id-ID') : '-'}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B0B0D]">
                        {t.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
              <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">Tagihan / Invoices ({invoices.length})</h2>
              {invoices.length === 0 ? (
                <p className="text-xs text-[#4B4B52]">Belum ada tagihan.</p>
              ) : (
                <div className="divide-y divide-[#0B0B0D]/8">
                  {invoices.map((inv) => {
                    const paid = Number(inv.paid_amount_idr || 0)
                    const remaining = Math.max(0, Number(inv.total_idr || 0) - paid)
                    return (
                      <div key={inv.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-mono text-xs font-bold text-[#0B0B0D]">
                              {inv.invoice_number}
                              {inv.billing_period ? ` · ${inv.billing_period}` : ''}
                            </p>
                            <p className="text-[11px] text-[#4B4B52]">Jatuh tempo: {inv.due_date}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-[#0B0B0D]">{formatIDR(inv.total_idr)}</p>
                            <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B0B0D]">
                              {inv.status}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-[#4B4B52]">
                          <span>Sudah diterima: <strong>{formatIDR(paid)}</strong></span>
                          <span>Sisa tagihan: <strong className="text-[#0B0B0D]">{formatIDR(remaining)}</strong></span>
                        </div>
                        {inv.payment_instructions && remaining > 0 && (
                          <p className="rounded bg-[#F6F6F5] px-2.5 py-1.5 text-[11px] text-[#27272A]">
                            Transfer ke: <strong>{inv.payment_instructions}</strong>
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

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
          onClose={() => setViewingContract(null)}
        />
      )}
    </div>
  )
}
