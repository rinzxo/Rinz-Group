import { useEffect, useMemo, useState } from 'react'
import { Copy, Plus, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import {
  createManualInvoice,
  fetchAccounts,
  fetchCanManageBilling,
  fetchExternalBusinessAssets,
  fetchInvoices,
  fetchWorkExpenses,
  fetchWorkTimeLogs,
  recordInvoicePayment,
  updateInvoiceStatus,
} from '../../services/psa'
import { formatIDR } from '../../services/finance'
import type {
  Account,
  ExternalBusinessAsset,
  Invoice,
  WorkExpense,
  WorkTimeLog,
} from '../../types/psa'

export function ErpBillingPage() {
  const { profile } = useMember()
  const { showAlert } = useUI()

  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [assets, setAssets] = useState<ExternalBusinessAsset[]>([])
  const [timeLogs, setTimeLogs] = useState<WorkTimeLog[]>([])
  const [expenses, setExpenses] = useState<WorkExpense[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Modal Buat Tagihan
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [billMode, setBillMode] = useState<'asset_share' | 'manual'>('asset_share')
  const [selectedAssetId, setSelectedAssetId] = useState('')
  const [selectedAccountId, setSelectedAccountId] = useState('')
  const [billingPeriod, setBillingPeriod] = useState(
    new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  )
  const [grossRevenue, setGrossRevenue] = useState('')
  const [manualAmount, setManualAmount] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  )
  const [paymentInstructions, setPaymentInstructions] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // Modal Catat Pembayaran Masuk (Parsial / Penuh)
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payNote, setPayNote] = useState('')
  const [syncBankMutation, setSyncBankMutation] = useState(true)
  const [canManageInvoices, setCanManageInvoices] = useState(false)

  useEffect(() => {
    void loadAll()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCreateOpen(false)
        setPayingInvoice(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const loadAll = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [invs, accs, assetList, logs, exps, canBill] = await Promise.all([
        fetchInvoices(),
        fetchAccounts(),
        fetchExternalBusinessAssets(),
        fetchWorkTimeLogs(),
        fetchWorkExpenses(),
        fetchCanManageBilling(),
      ])
      setInvoices(invs)
      setAccounts(accs)
      setAssets(assetList)
      setTimeLogs(logs)
      setExpenses(exps)
      setCanManageInvoices(canBill || profile?.appRole === 'finance')
      if (!selectedAssetId && assetList.length > 0) setSelectedAssetId(assetList[0].id)
      if (!selectedAccountId && accs.length > 0) setSelectedAccountId(accs[0].id)
    } catch (err: any) {
      setLoadError(
        err?.message?.includes('does not exist')
          ? 'Tabel ERP Billing belum dibuat di Supabase. Jalankan supabase_psa_phase3_work_erp.sql dan supabase_psa_phase4_asset_billing.sql.'
          : err?.message || 'Gagal memuat data billing & costing.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) || null,
    [assets, selectedAssetId]
  )

  const computedShareAmount = useMemo(() => {
    if (billMode !== 'asset_share') return Number(manualAmount) || 0
    if (manualAmount) return Number(manualAmount) || 0
    const rev = Number(grossRevenue) || 0
    const pct = Number(selectedAsset?.ownership_pct || 0)
    return Math.round((rev * pct) / 100)
  }, [billMode, grossRevenue, manualAmount, selectedAsset])

  const assetReconciliation = useMemo(() => {
    return assets.map((asset) => {
      const matched = invoices.filter(
        (inv) =>
          inv.status !== 'void' &&
          (inv.business_asset_id === asset.id ||
            inv.accounts?.code?.toUpperCase() === asset.ticker.toUpperCase())
      )
      const billed = matched.reduce((s, i) => s + Number(i.total_idr || 0), 0)
      const received = matched.reduce((s, i) => s + Number(i.paid_amount_idr || 0), 0)
      return {
        asset,
        billed,
        received,
        remaining: Math.max(0, billed - received),
        count: matched.length,
      }
    })
  }, [assets, invoices])

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return

    let targetAccountId = selectedAccountId
    let targetAssetId: string | null = null
    let finalDesc = description.trim()

    if (billMode === 'asset_share') {
      if (!selectedAsset) {
        await showAlert('Pilih aset eksternal terlebih dahulu.', 'Perhatian')
        return
      }
      targetAssetId = selectedAsset.id
      const linkedAcc = accounts.find(
        (a) =>
          a.business_asset_id === selectedAsset.id ||
          a.code.toUpperCase() === selectedAsset.ticker.toUpperCase()
      )
      if (!linkedAcc) {
        await showAlert(
          `Akun klien untuk ${selectedAsset.name} belum ditemukan di tabel accounts. Jalankan supabase_psa_phase4_asset_billing.sql atau tambahkan di halaman CRM.`,
          'Akun Belum Tertaut'
        )
        return
      }
      targetAccountId = linkedAcc.id
      if (!finalDesc) {
        finalDesc = grossRevenue
          ? `Bagi Hasil ${selectedAsset.name} (${selectedAsset.ownership_pct}% dari omzet ${formatIDR(Number(grossRevenue))}) · ${billingPeriod}`
          : `Penarikan Bagi Hasil ${selectedAsset.name} (${selectedAsset.ownership_pct}%) · ${billingPeriod}`
      }
    }

    if (!targetAccountId || computedShareAmount <= 0) {
      await showAlert('Pastikan klien dan nominal tagihan lebih dari Rp 0.', 'Perhatian')
      return
    }

    setIsSaving(true)
    try {
      await createManualInvoice({
        accountId: targetAccountId,
        businessAssetId: targetAssetId,
        billingPeriod: billingPeriod.trim(),
        dueDate,
        paymentInstructions: paymentInstructions.trim(),
        description: finalDesc || `Tagihan Layanan · ${billingPeriod}`,
        amountIdr: computedShareAmount,
        sourceType: billMode === 'asset_share' ? 'retainer' : 'manual',
        createdBy: profile.id,
      })
      setIsCreateOpen(false)
      setGrossRevenue('')
      setManualAmount('')
      setDescription('')
      await loadAll()
    } catch (err: any) {
      await showAlert('Gagal membuat tagihan: ' + err.message, 'Error')
    } finally {
      setIsSaving(false)
    }
  }

  const openPayModal = (inv: Invoice) => {
    const remaining = Math.max(0, Number(inv.total_idr || 0) - Number(inv.paid_amount_idr || 0))
    setPayingInvoice(inv)
    setPayAmount(String(remaining))
    setPayNote('')
    setSyncBankMutation(true)
  }

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!payingInvoice || Number(payAmount) <= 0) return
    setBusyId(payingInvoice.id)
    try {
      await recordInvoicePayment({
        invoiceId: payingInvoice.id,
        amountIdr: Number(payAmount),
        referenceNote: payNote.trim(),
        syncBankMutation,
      })
      setPayingInvoice(null)
      await loadAll()
    } catch (err: any) {
      await showAlert('Gagal mencatat pembayaran: ' + err.message, 'Error')
    } finally {
      setBusyId(null)
    }
  }

  const handleCopyBillingText = async (inv: Invoice) => {
    const paid = Number(inv.paid_amount_idr || 0)
    const remaining = Math.max(0, Number(inv.total_idr || 0) - paid)
    const lines = [
      `*TAGIHAN RINZ GROUP (${inv.invoice_number})*`,
      `Klien / Aset: ${inv.accounts?.name || '-'}`,
      inv.billing_period ? `Periode: ${inv.billing_period}` : '',
      `Total Tagihan: ${formatIDR(inv.total_idr)}`,
      paid > 0 ? `Sudah Diterima: ${formatIDR(paid)}` : '',
      `Sisa yang Perlu Ditransfer: *${formatIDR(remaining)}*`,
      `Jatuh Tempo: ${inv.due_date}`,
      inv.payment_instructions ? `Rekening Tujuan: ${inv.payment_instructions}` : '',
      '',
      'Mohon konfirmasi bukti transfer jika sudah dilakukan. Terima kasih.',
    ]
      .filter(Boolean)
      .join('\n')

    await navigator.clipboard.writeText(lines)
    setCopiedId(inv.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const totalLaborCost = timeLogs.reduce(
    (s, l) => s + Number(l.hours || 0) * Number(l.hourly_cost_idr || 0),
    0
  )
  const totalExpenseCost = expenses.reduce((s, e) => s + Number(e.amount_idr || 0), 0)
  const totalOperationalCost = totalLaborCost + totalExpenseCost
  const totalReceived = invoices.reduce((s, i) => s + Number(i.paid_amount_idr || 0), 0)
  const totalOutstanding = invoices
    .filter((i) => i.status !== 'void')
    .reduce((s, i) => s + Math.max(0, Number(i.total_idr || 0) - Number(i.paid_amount_idr || 0)), 0)

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">ERP Billing, Bagi Hasil &amp; Rekonsiliasi</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Invoicing &amp; Penarikan Aset Eksternal
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Buat tagihan bagi hasil (XENN, ROFERS, NEXORA) maupun klien proyek, kirim info ke PIC, dan pantau dana masuk rekening.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">{formatIDR(totalReceived, true)}</p>
            <p className="text-xs text-[#4B4B52]">Masuk rekening</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">{formatIDR(totalOutstanding, true)}</p>
            <p className="text-xs text-[#4B4B52]">Sisa piutang</p>
          </div>
          {canManageInvoices && (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
            >
              <Plus size={15} weight="bold" aria-hidden="true" />
              Buat Tagihan
            </button>
          )}
        </div>
      </header>

      {/* RINGKASAN PER ASET EKSTERNAL */}
      {!isLoading && !loadError && assetReconciliation.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[#4B4B52]">
            Rekonsiliasi per Aset Eksternal
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {assetReconciliation.map(({ asset, billed, received, remaining }) => (
              <article key={asset.id} className="rounded-xl border border-[#0B0B0D]/10 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0B0B0D]">{asset.ticker}</span>
                  <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold text-[#4B4B52]">
                    {asset.ownership_pct}% porsi
                  </span>
                </div>
                <p className="mt-1 truncate text-sm font-bold text-[#0B0B0D]">{asset.name}</p>
                <div className="mt-3 space-y-1 border-t border-[#0B0B0D]/8 pt-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#4B4B52]">Ditagihkan</span>
                    <span className="font-semibold text-[#0B0B0D]">{formatIDR(billed, true)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4B4B52]">Masuk Rekening</span>
                    <span className="font-bold text-[#0B0B0D]">{formatIDR(received, true)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4B4B52]">Sisa Belum Masuk</span>
                    <span className="font-bold text-[#1E40AF]">{formatIDR(remaining, true)}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-[#0B0B0D]/10 bg-white p-10 text-center text-sm text-[#4B4B52]">
          Memuat data ERP Billing &amp; Costing...
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-[#991B1B]/25 bg-white p-6 text-sm text-[#991B1B]">
          <p className="font-semibold">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="mt-3 min-h-[38px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* INVOICES LIST */}
          <section className="space-y-4 lg:col-span-8">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Daftar Tagihan ({invoices.length})</h2>
            {invoices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-10 text-center text-sm text-[#4B4B52]">
                Belum ada tagihan. Klik <strong>Buat Tagihan</strong> untuk menagih bagi hasil aset eksternal atau klien proyek.
              </div>
            ) : (
              <div className="space-y-4">
                {invoices.map((inv) => {
                  const paid = Number(inv.paid_amount_idr || 0)
                  const total = Number(inv.total_idr || 0)
                  const remaining = Math.max(0, total - paid)
                  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0

                  return (
                    <article key={inv.id} className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#0B0B0D]">
                              {inv.invoice_number}
                            </span>
                            <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                              {inv.status}
                            </span>
                            {inv.billing_period && (
                              <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-semibold text-[#4B4B52]">
                                {inv.billing_period}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-bold text-[#0B0B0D]">
                            {inv.accounts?.name || 'Klien'}
                          </p>
                          <p className="text-[11px] text-[#4B4B52]">
                            Terbit: {inv.issue_date} · Jatuh tempo: {inv.due_date}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyBillingText(inv)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                          >
                            <Copy size={14} aria-hidden="true" />
                            {copiedId === inv.id ? 'Tersalin' : 'Salin WA'}
                          </button>
                          {canManageInvoices && inv.status === 'draft' && (
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={async () => {
                                setBusyId(inv.id)
                                await updateInvoiceStatus(inv.id, 'sent')
                                setBusyId(null)
                                await loadAll()
                              }}
                              className="min-h-[36px] rounded-lg border border-[#0B0B0D]/20 bg-white px-3 text-xs font-bold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                            >
                              Kirim
                            </button>
                          )}
                          {canManageInvoices && remaining > 0 && inv.status !== 'void' && (
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={() => openPayModal(inv)}
                              className="min-h-[36px] rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:bg-[#27272A]"
                            >
                              Catat Masuk
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Progress Masuk Rekening */}
                      <div className="mt-4 rounded-lg bg-[#F6F6F5] p-3 text-xs">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span>
                            Total: <strong>{formatIDR(total)}</strong>
                          </span>
                          <span>
                            Masuk Rekening: <strong>{formatIDR(paid)}</strong> ({pct}%)
                          </span>
                          <span>
                            Sisa: <strong className="text-[#1E40AF]">{formatIDR(remaining)}</strong>
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-[#0B0B0D]/10">
                          <div
                            className="h-full rounded bg-[#0B0B0D] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {inv.invoice_items && inv.invoice_items.length > 0 && (
                        <div className="mt-3 divide-y divide-[#0B0B0D]/8 border-t border-[#0B0B0D]/8 pt-2.5 text-xs">
                          {inv.invoice_items.map((item) => (
                            <div key={item.id} className="flex justify-between gap-3 py-1.5">
                              <span className="text-[#27272A]">{item.description}</span>
                              <span className="shrink-0 font-semibold text-[#0B0B0D]">
                                {formatIDR(item.line_total_idr)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {inv.invoice_payments && inv.invoice_payments.length > 0 && (
                        <div className="mt-3 border-t border-[#0B0B0D]/8 pt-2.5 text-[11px] text-[#4B4B52]">
                          <p className="mb-1 font-semibold text-[#0B0B0D]">Riwayat Transfer Masuk:</p>
                          {inv.invoice_payments.map((p) => (
                            <div key={p.id} className="flex justify-between py-0.5">
                              <span>
                                {p.payment_date} {p.reference_note ? `· ${p.reference_note}` : ''}
                              </span>
                              <span className="font-bold text-[#0B0B0D]">
                                +{formatIDR(p.amount_idr)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          {/* COSTING SUMMARY */}
          <aside className="space-y-4 lg:col-span-4">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Ringkasan Project Costing</h2>
            <div className="space-y-3 rounded-xl border border-[#0B0B0D]/10 bg-white p-5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#4B4B52]">Total Jam Kerja Tercatat</span>
                <span className="font-bold text-[#0B0B0D]">
                  {timeLogs.reduce((s, l) => s + Number(l.hours || 0), 0).toFixed(1)} jam
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B4B52]">Biaya Tenaga Internal</span>
                <span className="font-bold text-[#0B0B0D]">{formatIDR(totalLaborCost)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B4B52]">Biaya Lisensi / Cloud / Aset</span>
                <span className="font-bold text-[#0B0B0D]">{formatIDR(totalExpenseCost)}</span>
              </div>
              <div className="flex justify-between border-t border-[#0B0B0D]/10 pt-3 text-sm">
                <span className="font-bold text-[#0B0B0D]">Total Costing</span>
                <span className="font-extrabold text-[#0B0B0D]">{formatIDR(totalOperationalCost)}</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* MODAL BUAT TAGIHAN */}
      {isCreateOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="create-inv-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="create-inv-title" className="text-lg font-bold">Buat Tagihan / Penarikan</h2>
              <button type="button" onClick={() => setIsCreateOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 inline-flex w-full rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-1 text-xs">
              <button
                type="button"
                onClick={() => setBillMode('asset_share')}
                className={`min-h-[36px] flex-1 rounded-md font-bold ${
                  billMode === 'asset_share' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                }`}
              >
                Bagi Hasil Aset Eksternal
              </button>
              <button
                type="button"
                onClick={() => setBillMode('manual')}
                className={`min-h-[36px] flex-1 rounded-md font-bold ${
                  billMode === 'manual' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                }`}
              >
                Tagihan Klien Manual
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="mt-4 space-y-3.5 text-xs">
              {billMode === 'asset_share' ? (
                <>
                  <div>
                    <label htmlFor="inv-asset" className="mb-1 block font-semibold text-[#27272A]">
                      Pilih Aset Eksternal
                    </label>
                    <select
                      id="inv-asset"
                      value={selectedAssetId}
                      onChange={(e) => setSelectedAssetId(e.target.value)}
                      className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm"
                    >
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.ownership_pct}% · {a.profit_source})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="inv-rev" className="mb-1 block font-semibold text-[#27272A]">
                        Total Omzet Periode (Rp)
                      </label>
                      <input
                        id="inv-rev"
                        type="number"
                        min={0}
                        value={grossRevenue}
                        onChange={(e) => {
                          setGrossRevenue(e.target.value)
                          setManualAmount('')
                        }}
                        placeholder="mis. 10000000"
                        className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="inv-override" className="mb-1 block font-semibold text-[#27272A]">
                        Atau Nominal Langsung (Rp)
                      </label>
                      <input
                        id="inv-override"
                        type="number"
                        min={0}
                        value={manualAmount}
                        onChange={(e) => setManualAmount(e.target.value)}
                        placeholder={String(computedShareAmount || 0)}
                        className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="inv-acc" className="mb-1 block font-semibold text-[#27272A]">
                      Klien / Account
                    </label>
                    <select
                      id="inv-acc"
                      required
                      value={selectedAccountId}
                      onChange={(e) => setSelectedAccountId(e.target.value)}
                      className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} · {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="inv-man-amt" className="mb-1 block font-semibold text-[#27272A]">
                      Nominal Tagihan (Rp)
                    </label>
                    <input
                      id="inv-man-amt"
                      type="number"
                      min={1000}
                      required
                      value={manualAmount}
                      onChange={(e) => setManualAmount(e.target.value)}
                      placeholder="mis. 2500000"
                      className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inv-period" className="mb-1 block font-semibold text-[#27272A]">Periode</label>
                  <input id="inv-period" value={billingPeriod} onChange={(e) => setBillingPeriod(e.target.value)} placeholder="Desember 2026" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
                <div>
                  <label htmlFor="inv-due" className="mb-1 block font-semibold text-[#27272A]">Jatuh Tempo</label>
                  <input id="inv-due" type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm" />
                </div>
              </div>

              <div>
                <label htmlFor="inv-desc" className="mb-1 block font-semibold text-[#27272A]">Keterangan Tagihan (Opsional)</label>
                <input id="inv-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Otomatis terisi jika kosong" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>

              <div>
                <label htmlFor="inv-rek" className="mb-1 block font-semibold text-[#27272A]">Rekening Tujuan Transfer</label>
                <input id="inv-rek" value={paymentInstructions} onChange={(e) => setPaymentInstructions(e.target.value)} placeholder="mis. Bank Jago 1061xxxxxx a.n. Rinz Group" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>

              <div className="flex items-center justify-between rounded-lg bg-[#F6F6F5] px-3.5 py-2.5">
                <span className="font-semibold text-[#4B4B52]">Total yang Ditagihkan</span>
                <span className="text-base font-extrabold text-[#0B0B0D]">
                  {formatIDR(computedShareAmount)}
                </span>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isSaving || computedShareAmount <= 0} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">
                  {isSaving ? 'Membuat...' : 'Terbitkan Tagihan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CATAT PEMBAYARAN MASUK */}
      {payingInvoice && (
        <div role="dialog" aria-modal="true" aria-labelledby="pay-inv-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="pay-inv-title" className="text-lg font-bold">Catat Transfer Masuk</h2>
              <button type="button" onClick={() => setPayingInvoice(null)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#4B4B52]">
              {payingInvoice.invoice_number} · {payingInvoice.accounts?.name}
            </p>
            <form onSubmit={handleRecordPayment} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="pay-amt" className="mb-1 block font-semibold text-[#27272A]">
                  Nominal yang Masuk ke Rekening (Rp)
                </label>
                <input
                  id="pay-amt"
                  type="number"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-base font-bold focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="pay-note" className="mb-1 block font-semibold text-[#27272A]">
                  Catatan / Referensi Transfer
                </label>
                <input
                  id="pay-note"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="mis. Transfer Bank Jago tahap 1"
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
                />
              </div>
              <label className="flex items-start gap-2 font-semibold text-[#27272A]">
                <input
                  type="checkbox"
                  checked={syncBankMutation}
                  onChange={(e) => setSyncBankMutation(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0B0B0D]"
                />
                <span>
                  Catat otomatis sebagai pemasukan di Bank Mutations (/finance). Hapus centang jika sudah di-upload lewat PDF Bank Jago.
                </span>
              </label>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setPayingInvoice(null)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={busyId === payingInvoice.id} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">
                  Simpan Pembayaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
