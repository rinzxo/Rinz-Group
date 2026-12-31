import { useEffect, useMemo, useState } from 'react'
import { Bank, Copy, LockSimple, Plus, Star, Trash, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'
import { PeriodFilterBar } from '../../components/PeriodFilterBar'
import {
  createManualInvoice,
  deleteCompanyBankAccount,
  fetchAccounts,
  fetchCanManageBilling,
  fetchCompanyBankAccounts,
  fetchContracts,
  fetchExternalBusinessAssets,
  fetchInvoices,
  fetchIsMajorityDirector,
  fetchWorkExpenses,
  fetchWorkTimeLogs,
  recordInvoicePayment,
  saveCompanyBankAccount,
  setDefaultCompanyBank,
  updateInvoiceStatus,
} from '../../services/psa'
import {
  createDefaultDateFilter,
  fetchBusinessLiveFeeds,
  formatIDR,
  getDateFilterRange,
  getFeedBucketForDateFilter,
  matchesDateFilter,
  mergeLiveFeeds,
  readCachedLiveFeeds,
} from '../../services/finance'
import type { BusinessLiveFeed, DateFilterState } from '../../types/finance'
import type {
  Account,
  CompanyBankAccount,
  Contract,
  ExternalBusinessAsset,
  Invoice,
  WorkExpense,
  WorkTimeLog,
} from '../../types/psa'

function formatBankInstruction(acc: CompanyBankAccount): string {
  return `${acc.bank_name} ${acc.account_number} a.n. ${acc.account_holder} (${acc.label})`
}

const ID_MONTH_MAP: Record<string, string> = {
  januari: '01', jan: '01',
  februari: '02', feb: '02',
  maret: '03', mar: '03',
  april: '04', apr: '04',
  mei: '05',
  juni: '06', jun: '06',
  juli: '07', jul: '07',
  agustus: '08', agu: '08', agt: '08',
  september: '09', sep: '09',
  oktober: '10', okt: '10',
  november: '11', nov: '11',
  desember: '12', des: '12',
}

function matchesInvoiceBillingPeriod(inv: Invoice, filter: DateFilterState): boolean {
  if (filter.mode === 'all_time') return true

  const periodText = String(inv.billing_period || '').toLowerCase().trim()
  const yearMatch = periodText.match(/\b(20\d{2})\b/)
  const yearStr = yearMatch?.[1]

  let monthNum: string | null = null
  for (const [name, num] of Object.entries(ID_MONTH_MAP)) {
    if (new RegExp(`\\b${name}\\b`, 'i').test(periodText)) {
      monthNum = num
      break
    }
  }

  if (filter.mode === 'year') {
    if (yearStr) return yearStr === filter.year
    return matchesDateFilter(inv.issue_date || inv.created_at, filter)
  }

  if (filter.mode === 'month') {
    if (yearStr && monthNum) return `${yearStr}-${monthNum}` === filter.month
    return matchesDateFilter(inv.issue_date || inv.created_at, filter)
  }

  // date_range mode: check overlap with explicit day range or month in billing_period
  if (yearStr && monthNum) {
    const dayRangeMatch = periodText.match(/\b(\d{1,2})\s*(?:-|s\.?d\.?|sampai)\s*(\d{1,2})\b/)
    const lastDay = new Date(Number(yearStr), Number(monthNum), 0).getDate()
    const pStart = dayRangeMatch
      ? `${yearStr}-${monthNum}-${String(Math.min(lastDay, Math.max(1, Number(dayRangeMatch[1])))).padStart(2, '0')}`
      : `${yearStr}-${monthNum}-01`
    const pEnd = dayRangeMatch
      ? `${yearStr}-${monthNum}-${String(Math.min(lastDay, Math.max(1, Number(dayRangeMatch[2])))).padStart(2, '0')}`
      : `${yearStr}-${monthNum}-${String(lastDay).padStart(2, '0')}`
    const fFrom = filter.from <= filter.to ? filter.from : filter.to
    const fTo = filter.from <= filter.to ? filter.to : filter.from
    return pStart <= fTo && pEnd >= fFrom
  }

  return matchesDateFilter(inv.issue_date || inv.created_at, filter)
}

export function ErpBillingPage() {
  const { profile } = useMember()
  const { showAlert } = useUI()

  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [assets, setAssets] = useState<ExternalBusinessAsset[]>([])
  const [liveFeeds, setLiveFeeds] = useState<BusinessLiveFeed[]>(() => readCachedLiveFeeds())
  const [pageFilter, setPageFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all_time'))
  const [modalFilter, setModalFilter] = useState<DateFilterState>(() => createDefaultDateFilter('month'))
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
  const [isMajorityDirector, setIsMajorityDirector] = useState(false)
  const [companyBanks, setCompanyBanks] = useState<CompanyBankAccount[]>([])
  const [selectedBankId, setSelectedBankId] = useState('')
  const [isBankModalOpen, setIsBankModalOpen] = useState(false)
  const [bankForm, setBankForm] = useState({
    label: '',
    bank_name: '',
    account_number: '',
    account_holder: '',
    notes: '',
  })
  const [isSavingBank, setIsSavingBank] = useState(false)

  useEffect(() => {
    void loadAll()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCreateOpen(false)
        setPayingInvoice(null)
        setIsBankModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const loadAll = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [invs, accs, cons, assetList, logs, exps, canBill, isMajDir, banks] = await Promise.all([
        fetchInvoices(),
        fetchAccounts(),
        fetchContracts(),
        fetchExternalBusinessAssets(),
        fetchWorkTimeLogs(),
        fetchWorkExpenses(),
        fetchCanManageBilling(),
        fetchIsMajorityDirector(),
        fetchCompanyBankAccounts(),
      ])
      setInvoices(invs)
      setAccounts(accs)
      setContracts(cons)
      setAssets(assetList)
      setTimeLogs(logs)
      setExpenses(exps)
      setCanManageInvoices(canBill || profile?.appRole === 'finance')
      setIsMajorityDirector(isMajDir)
      setCompanyBanks(banks)
      // Pull live asset revenue feeds in background so modal doesn't block
      void fetchBusinessLiveFeeds().then((incoming) => {
        if (incoming.length > 0) {
          setLiveFeeds((prev) => mergeLiveFeeds(prev, incoming))
        }
      })
      const activeBanks = banks.filter((b) => b.is_active)
      const defaultBank = activeBanks.find((b) => b.is_default) || activeBanks[0]
      if (defaultBank) {
        setSelectedBankId((prev) => (prev && activeBanks.some((b) => b.id === prev) ? prev : defaultBank.id))
        setPaymentInstructions(formatBankInstruction(defaultBank))
      }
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

  const selectedAssetFeed = useMemo(() => {
    if (!selectedAsset) return undefined
    return liveFeeds.find((f) => f.ticker.toUpperCase() === selectedAsset.ticker.toUpperCase())
  }, [liveFeeds, selectedAsset])

  const selectedAssetLookup = useMemo(
    () => getFeedBucketForDateFilter(selectedAssetFeed, modalFilter),
    [selectedAssetFeed, modalFilter]
  )
  const selectedAssetBucket = selectedAssetLookup.bucket

  const modalAssetPaidSummary = useMemo(() => {
    if (!selectedAsset) return { paidInPeriod: 0, paidCount: 0 }
    const matched = invoices.filter(
      (inv) =>
        inv.status !== 'void' &&
        Number(inv.paid_amount_idr || 0) > 0 &&
        (inv.business_asset_id === selectedAsset.id ||
          inv.accounts?.code?.toUpperCase() === selectedAsset.ticker.toUpperCase()) &&
        matchesInvoiceBillingPeriod(inv, modalFilter)
    )
    const paidInPeriod = matched.reduce((s, inv) => s + Number(inv.paid_amount_idr || 0), 0)
    return { paidInPeriod, paidCount: matched.length }
  }, [invoices, selectedAsset, modalFilter])

  // Re-fetch live feeds with date range whenever modalFilter changes to a specific range
  useEffect(() => {
    if (!isCreateOpen) return
    const { from, to, label } = getDateFilterRange(modalFilter)
    if (modalFilter.mode !== 'all_time') {
      setBillingPeriod(label)
    }
    void fetchBusinessLiveFeeds(from && to ? { from, to } : null).then((incoming) => {
      if (incoming.length > 0) {
        setLiveFeeds((prev) => mergeLiveFeeds(prev, incoming))
      }
    })
  }, [isCreateOpen, modalFilter])

  const selectedClientContract = useMemo(() => {
    if (!selectedAccountId) return null
    return contracts.find((c) => c.account_id === selectedAccountId && c.status === 'active') || null
  }, [contracts, selectedAccountId])

  // Auto-fill dynamic nominal from live database/API feeds (deducting partial payments already done) or active contract (manual)
  useEffect(() => {
    if (!isCreateOpen) return
    if (billMode === 'asset_share' && selectedAsset) {
      const basis = selectedAssetBucket.net_profit_idr > 0
        ? selectedAssetBucket.net_profit_idr
        : selectedAssetBucket.gross_revenue_idr
      const grossShare = selectedAssetBucket.rinz_share_idr > 0
        ? Math.round(selectedAssetBucket.rinz_share_idr)
        : Math.round((basis * Number(selectedAsset.ownership_pct || 0)) / 100)
      const remainingShare = Math.max(0, grossShare - modalAssetPaidSummary.paidInPeriod)
      setGrossRevenue(basis > 0 ? String(Math.round(basis)) : '')
      setManualAmount(remainingShare > 0 ? String(remainingShare) : grossShare > 0 ? '0' : '')
    } else if (billMode === 'manual' && selectedAccountId) {
      const retainer = Number(selectedClientContract?.monthly_retainer_idr || 0)
      if (retainer > 0) {
        setManualAmount(String(retainer))
      } else {
        const acc = accounts.find((a) => a.id === selectedAccountId)
        const linkedAsset = acc?.business_asset_id
          ? assets.find((a) => a.id === acc.business_asset_id)
          : undefined
        const feed = linkedAsset
          ? liveFeeds.find((f) => f.ticker.toUpperCase() === linkedAsset.ticker.toUpperCase())
          : undefined
        const bucket = getFeedBucketForDateFilter(feed, modalFilter).bucket
        setManualAmount(bucket.rinz_share_idr > 0 ? String(Math.round(bucket.rinz_share_idr)) : '')
      }
    }
  }, [isCreateOpen, billMode, selectedAssetId, modalFilter, selectedAccountId, selectedAssetBucket, selectedClientContract, modalAssetPaidSummary])

  const computedShareAmount = useMemo(() => {
    if (billMode !== 'asset_share') return Number(manualAmount) || 0
    if (manualAmount !== '') return Number(manualAmount) || 0
    const rev = Number(grossRevenue) || 0
    const pct = Number(selectedAsset?.ownership_pct || 0)
    return Math.max(0, Math.round((rev * pct) / 100) - modalAssetPaidSummary.paidInPeriod)
  }, [billMode, grossRevenue, manualAmount, selectedAsset, modalAssetPaidSummary.paidInPeriod])

  const filteredInvoices = useMemo(
    () => invoices.filter((i) => matchesDateFilter(i.issue_date || i.created_at, pageFilter)),
    [invoices, pageFilter]
  )
  const filteredTimeLogs = useMemo(
    () => timeLogs.filter((l) => matchesDateFilter(l.work_date || l.created_at, pageFilter)),
    [timeLogs, pageFilter]
  )
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => matchesDateFilter(e.created_at, pageFilter)),
    [expenses, pageFilter]
  )
  const pagePeriodLabel = useMemo(() => getDateFilterRange(pageFilter).label, [pageFilter])

  const assetReconciliation = useMemo(() => {
    return assets.map((asset) => {
      const matched = filteredInvoices.filter(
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
  }, [assets, filteredInvoices])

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
        const partialNote =
          modalAssetPaidSummary.paidInPeriod > 0
            ? ` (Sisa setelah parsial masuk ${formatIDR(modalAssetPaidSummary.paidInPeriod)})`
            : ''
        finalDesc = grossRevenue
          ? `Bagi Hasil ${selectedAsset.name} (${selectedAsset.ownership_pct}% dari omzet ${formatIDR(Number(grossRevenue))})${partialNote} · ${billingPeriod}`
          : `Penarikan Bagi Hasil ${selectedAsset.name} (${selectedAsset.ownership_pct}%)${partialNote} · ${billingPeriod}`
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

  const totalLaborCost = filteredTimeLogs.reduce(
    (s, l) => s + Number(l.hours || 0) * Number(l.hourly_cost_idr || 0),
    0
  )
  const totalExpenseCost = filteredExpenses.reduce((s, e) => s + Number(e.amount_idr || 0), 0)
  const totalOperationalCost = totalLaborCost + totalExpenseCost
  const totalReceived = filteredInvoices.reduce((s, i) => s + Number(i.paid_amount_idr || 0), 0)
  const totalOutstanding = filteredInvoices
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
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsBankModalOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/18 bg-white px-3.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <Bank size={15} weight="bold" aria-hidden="true" />
                Rekening Perusahaan ({companyBanks.filter((b) => b.is_active).length})
              </button>
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
              >
                <Plus size={15} weight="bold" aria-hidden="true" />
                Buat Tagihan
              </button>
            </div>
          )}
        </div>
      </header>

      {/* FILTER PERIODE DATA BILLING & COSTING (BULANAN / HARIAN / TAHUNAN / SEMUA) */}
      <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#0B0B0D]/10 bg-white p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold text-[#0B0B0D]">Filter Periode Data</p>
          <p className="text-[11px] text-[#4B4B52]">Menampilkan: <strong>{pagePeriodLabel}</strong></p>
        </div>
        <PeriodFilterBar value={pageFilter} onChange={setPageFilter} compact />
      </div>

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
            <h2 className="text-sm font-bold text-[#0B0B0D]">
              Daftar Tagihan ({filteredInvoices.length}) · {pagePeriodLabel}
            </h2>
            {filteredInvoices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-10 text-center text-sm text-[#4B4B52]">
                Belum ada tagihan pada periode <strong>{pagePeriodLabel}</strong>. Ubah filter periode atau klik <strong>Buat Tagihan</strong>.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredInvoices.map((inv) => {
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
                  {filteredTimeLogs.reduce((s, l) => s + Number(l.hours || 0), 0).toFixed(1)} jam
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
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#0B0B0D]/12 bg-white text-[#0B0B0D] shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-6 py-4">
              <h2 id="create-inv-title" className="text-lg font-bold">Buat Tagihan / Penarikan</h2>
              <button type="button" onClick={() => setIsCreateOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="inline-flex w-full rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-1 text-xs">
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
                    <CustomSelect
                      id="inv-asset"
                      size="sm"
                      value={selectedAssetId}
                      onChange={setSelectedAssetId}
                      placeholder="Pilih aset eksternal..."
                      options={assets.map((a) => {
                        const feed = liveFeeds.find((f) => f.ticker.toUpperCase() === a.ticker.toUpperCase())
                        const b = getFeedBucketForDateFilter(feed, modalFilter).bucket
                        return {
                          value: a.id,
                          label: `${a.name} (${a.ownership_pct}%)`,
                          sublabel:
                            b.rinz_share_idr > 0
                              ? `Live: ${formatIDR(b.rinz_share_idr)} (${b.tx_count} tx)`
                              : a.profit_source,
                        }
                      })}
                    />
                  </div>

                  {/* DATA LIVE DATABASE / API ASET (BULANAN / HARIAN / TAHUNAN / SEMUA) */}
                  {selectedAsset && (
                    <div className="space-y-2.5 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-3">
                      <div className="flex flex-col gap-2">
                        <span className="text-[11px] font-bold text-[#0B0B0D]">
                          Data Live Database ({selectedAsset.ticker}) · {getDateFilterRange(modalFilter).label}
                        </span>
                        <PeriodFilterBar value={modalFilter} onChange={setModalFilter} compact />
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <span className="text-[#4B4B52]">Transaksi</span>
                          <p className="font-bold tabular-nums text-[#0B0B0D]">{selectedAssetBucket.tx_count}</p>
                        </div>
                        <div>
                          <span className="text-[#4B4B52]">Basis Omzet / Net</span>
                          <p className="font-bold tabular-nums text-[#0B0B0D]">
                            {formatIDR(
                              selectedAssetBucket.net_profit_idr > 0
                                ? selectedAssetBucket.net_profit_idr
                                : selectedAssetBucket.gross_revenue_idr,
                              true
                            )}
                          </p>
                        </div>
                        <div>
                          <span className="text-[#4B4B52]">Hak Rinz ({selectedAsset.ownership_pct}%)</span>
                          <p className="font-bold tabular-nums text-[#0B0B0D]">
                            {formatIDR(selectedAssetBucket.rinz_share_idr)}
                          </p>
                        </div>
                      </div>
                      {modalAssetPaidSummary.paidInPeriod > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#0B0B0D]/10 bg-white px-2.5 py-2 text-[11px]">
                          <span className="text-[#4B4B52]">
                            Sudah Masuk / Parsial ({modalAssetPaidSummary.paidCount} inv):{' '}
                            <strong className="tabular-nums text-[#0B0B0D]">
                              -{formatIDR(modalAssetPaidSummary.paidInPeriod)}
                            </strong>
                          </span>
                          <span className="text-[#4B4B52]">
                            Sisa Perlu Ditagih:{' '}
                            <strong className="tabular-nums text-[#0B0B0D]">
                              {formatIDR(Math.max(0, Math.round(selectedAssetBucket.rinz_share_idr) - modalAssetPaidSummary.paidInPeriod))}
                            </strong>
                          </span>
                        </div>
                      )}
                      {!selectedAssetLookup.exact && selectedAssetLookup.note && (
                        <p className="text-[10px] leading-snug text-[#4B4B52]">{selectedAssetLookup.note}</p>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="inv-rev" className="mb-1 block font-semibold text-[#27272A]">
                        Total Omzet / Net Periode (Rp)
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
                        placeholder="Otomatis dari database"
                        className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm tabular-nums focus:bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="inv-override" className="mb-1 block font-semibold text-[#27272A]">
                        Nominal Tagihan Rinz (Rp)
                      </label>
                      <input
                        id="inv-override"
                        type="number"
                        min={0}
                        value={manualAmount}
                        onChange={(e) => setManualAmount(e.target.value)}
                        placeholder={String(computedShareAmount || 0)}
                        className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm font-bold tabular-nums focus:bg-white"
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
                    <CustomSelect
                      id="inv-acc"
                      size="sm"
                      value={selectedAccountId}
                      onChange={setSelectedAccountId}
                      placeholder="Pilih klien..."
                      options={accounts.map((a) => {
                        const c = contracts.find((x) => x.account_id === a.id && x.status === 'active')
                        return {
                          value: a.id,
                          label: `${a.code} · ${a.name}`,
                          sublabel: c
                            ? Number(c.monthly_retainer_idr) > 0
                              ? `Retainer Kontrak: ${formatIDR(c.monthly_retainer_idr)}/bln`
                              : `Kontrak ${c.contract_number} (Bagi Hasil)`
                            : 'Belum ada kontrak aktif',
                        }
                      })}
                    />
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
                      placeholder="Otomatis dari kontrak / aset"
                      className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm font-bold tabular-nums focus:bg-white"
                    />
                    {selectedClientContract && Number(selectedClientContract.monthly_retainer_idr) > 0 && (
                      <p className="mt-1 text-[10px] text-[#4B4B52]">
                        Otomatis mengikuti Retainer Kontrak aktif ({selectedClientContract.contract_number}). Anda tetap bisa mengubah nominal jika perlu.
                      </p>
                    )}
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
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="inv-rek" className="font-semibold text-[#27272A]">
                    Rekening Tujuan Transfer (Resmi Perusahaan)
                  </label>
                  {isMajorityDirector && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreateOpen(false)
                        setIsBankModalOpen(true)
                      }}
                      className="text-[11px] font-bold text-[#0B0B0D] underline underline-offset-2"
                    >
                      Atur Rekening
                    </button>
                  )}
                </div>
                {companyBanks.filter((b) => b.is_active).length > 0 ? (
                  <CustomSelect
                    id="inv-rek"
                    size="sm"
                    value={selectedBankId}
                    onChange={(val) => {
                      setSelectedBankId(val)
                      const picked = companyBanks.find((b) => b.id === val)
                      if (picked) setPaymentInstructions(formatBankInstruction(picked))
                    }}
                    placeholder="Pilih rekening resmi perusahaan..."
                    options={companyBanks
                      .filter((b) => b.is_active)
                      .map((b) => ({
                        value: b.id,
                        label: `${b.label}${b.is_default ? ' (Utama)' : ''}`,
                        sublabel: `${b.bank_name} · ${b.account_number} a.n. ${b.account_holder}`,
                      }))}
                  />
                ) : (
                  <div className="rounded-lg border border-dashed border-[#0B0B0D]/20 bg-[#F6F6F5] px-3 py-2.5 text-[11px] text-[#4B4B52]">
                    Belum ada rekening perusahaan terdaftar.{' '}
                    {isMajorityDirector
                      ? 'Klik "Atur Rekening" di atas untuk menambahkan rekening resmi.'
                      : 'Hubungi Direktur Umum / Pemegang Saham Mayoritas (>51%) untuk mendaftarkan rekening resmi.'}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg bg-[#F6F6F5] px-3.5 py-2.5">
                <span className="font-semibold text-[#4B4B52]">Total yang Ditagihkan</span>
                <span className="text-base font-extrabold text-[#0B0B0D]">
                  {formatIDR(computedShareAmount)}
                </span>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button
                  type="submit"
                  disabled={
                    isSaving ||
                    computedShareAmount <= 0 ||
                    companyBanks.filter((b) => b.is_active).length === 0
                  }
                  className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45"
                >
                  {isSaving ? 'Membuat...' : 'Terbitkan Tagihan'}
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KELOLA REKENING PERUSAHAAN (KHUSUS DIREKTUR MAYORITAS > 51%) */}
      {isBankModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="bank-modal-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#0B0B0D]/12 bg-white text-[#0B0B0D] shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-6 py-4">
              <div>
                <h2 id="bank-modal-title" className="text-base font-bold">Rekening Resmi Perusahaan</h2>
                <p className="text-[11px] text-[#4B4B52]">
                  Daftar rekening tujuan transfer yang dikunci untuk seluruh tagihan ERP.
                </p>
              </div>
              <button type="button" onClick={() => setIsBankModalOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {!isMajorityDirector && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] p-3.5 text-xs text-[#4B4B52]">
                  <LockSimple size={16} weight="bold" className="mt-0.5 shrink-0 text-[#0B0B0D]" aria-hidden="true" />
                  <span>
                    Mode lihat saja. Penambahan atau perubahan rekening tujuan transfer hanya diizinkan untuk <strong className="text-[#0B0B0D]">Direktur Umum / Pemegang Saham Mayoritas (&gt;51%)</strong>.
                  </span>
                </div>
              )}

              <div className="space-y-2.5">
                {companyBanks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#0B0B0D]/18 py-8 text-center text-xs text-[#4B4B52]">
                    Belum ada rekening perusahaan yang terdaftar.
                  </p>
                ) : (
                  companyBanks.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5]/60 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-[#0B0B0D]">{b.label}</p>
                          {b.is_default && (
                            <span className="rounded bg-[#0B0B0D] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                              Utama
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#4B4B52]">
                          {b.bank_name} · <span className="font-mono font-bold text-[#0B0B0D]">{b.account_number}</span>
                        </p>
                        <p className="text-[11px] text-[#4B4B52]">a.n. {b.account_holder}</p>
                      </div>

                      {isMajorityDirector && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          {!b.is_default && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await setDefaultCompanyBank(b.id)
                                  await loadAll()
                                } catch (err: any) {
                                  await showAlert(err.message, 'Error')
                                }
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 text-[11px] font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
                            >
                              <Star size={12} weight="bold" aria-hidden="true" />
                              Jadikan Utama
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Hapus rekening ${b.label}`}
                            onClick={async () => {
                              try {
                                await deleteCompanyBankAccount(b.id)
                                await loadAll()
                              } catch (err: any) {
                                await showAlert(err.message, 'Error')
                              }
                            }}
                            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 bg-white text-[#4B4B52] hover:border-[#991B1B]/30 hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                          >
                            <Trash size={14} weight="bold" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {isMajorityDirector && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (!bankForm.label.trim() || !bankForm.bank_name.trim() || !bankForm.account_number.trim() || !bankForm.account_holder.trim()) return
                    setIsSavingBank(true)
                    try {
                      await saveCompanyBankAccount({
                        label: bankForm.label.trim(),
                        bank_name: bankForm.bank_name.trim(),
                        account_number: bankForm.account_number.trim(),
                        account_holder: bankForm.account_holder.trim(),
                        notes: bankForm.notes.trim(),
                        is_default: companyBanks.length === 0,
                        is_active: true,
                      })
                      setBankForm({ label: '', bank_name: '', account_number: '', account_holder: '', notes: '' })
                      await loadAll()
                    } catch (err: any) {
                      await showAlert('Gagal menyimpan rekening: ' + err.message, 'Error')
                    } finally {
                      setIsSavingBank(false)
                    }
                  }}
                  className="space-y-3 border-t border-[#0B0B0D]/10 pt-5 text-xs"
                >
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#0B0B0D]">
                    Tambah Rekening Resmi Baru
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="cb-label" className="mb-1 block font-semibold text-[#4B4B52]">Label / Kantong</label>
                      <input id="cb-label" required value={bankForm.label} onChange={(e) => setBankForm({ ...bankForm, label: e.target.value })} placeholder="mis. Kantong Bagi Hasil Aset" className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs focus:bg-white" />
                    </div>
                    <div>
                      <label htmlFor="cb-bank" className="mb-1 block font-semibold text-[#4B4B52]">Nama Bank / E-Wallet</label>
                      <input id="cb-bank" required value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} placeholder="mis. Bank Jago / BCA" className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs focus:bg-white" />
                    </div>
                    <div>
                      <label htmlFor="cb-num" className="mb-1 block font-semibold text-[#4B4B52]">Nomor Rekening</label>
                      <input id="cb-num" required value={bankForm.account_number} onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })} placeholder="mis. 106116448880" className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 font-mono text-xs focus:bg-white" />
                    </div>
                    <div>
                      <label htmlFor="cb-holder" className="mb-1 block font-semibold text-[#4B4B52]">Atas Nama</label>
                      <input id="cb-holder" required value={bankForm.account_holder} onChange={(e) => setBankForm({ ...bankForm, account_holder: e.target.value })} placeholder="mis. Rinz Group / Laksmana" className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs focus:bg-white" />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingBank}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                  >
                    <Plus size={14} weight="bold" aria-hidden="true" />
                    {isSavingBank ? 'Menyimpan...' : 'Simpan Rekening Resmi'}
                  </button>
                </form>
              )}
            </div>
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
