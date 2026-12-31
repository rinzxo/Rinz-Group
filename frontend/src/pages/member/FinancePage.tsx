import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useMember } from '../../context/MemberContext'
import { supabase } from '../../services/supabase'
import {
  createDefaultDateFilter,
  fetchBusinessLiveFeeds,
  filterMutationsByPeriod,
  formatIDR,
  getDateFilterRange,
  getFeedBucketForDateFilter,
  getFeedBucketForPeriod,
  isFinanceRole,
  matchesDateFilter,
  mergeLiveFeeds,
  readCachedLiveFeeds,
} from '../../services/finance'
import { PeriodFilterBar } from '../../components/PeriodFilterBar'
import { CustomSelect } from '../../components/ui/CustomSelect'
import type {
  BankMutation,
  BusinessAsset,
  BusinessLiveFeed,
  DateFilterState,
  EquityHolding,
  FinancePeriod,
} from '../../types/finance'

const MONO_DONUT_SHADES = ['#0B0B0D', '#52525B', '#A1A1AA', '#D4D4D8', '#27272A']

function DotMatrixMeter({
  ratio,
  inverted,
}: {
  ratio: number
  inverted: boolean
}) {
  // 12 columns x 5 rows dot matrix reflecting real contribution share (0..1)
  const cols = 12
  const rows = 5
  const clamped = Math.max(0, Math.min(1, ratio))
  const filledCols = clamped > 0 ? Math.max(1, Math.round(clamped * cols)) : 0

  return (
    <div
      className="grid grid-cols-12 gap-1.5"
      aria-hidden="true"
    >
      {Array.from({ length: cols }).map((_, colIdx) => {
        // Gentle stepped height profile weighted by real share
        const activeHeight =
          colIdx < filledCols
            ? Math.max(1, Math.min(rows, Math.round(((colIdx + 1) / Math.max(1, filledCols)) * rows)))
            : 0
        return (
          <div key={colIdx} className="flex flex-col-reverse gap-1.5">
            {Array.from({ length: rows }).map((__, rowIdx) => {
              const isLit = rowIdx < activeHeight
              return (
                <span
                  key={rowIdx}
                  className={`h-1.5 w-1.5 rounded-full transition-colors ${
                    inverted
                      ? isLit
                        ? 'bg-white'
                        : 'bg-white/20'
                      : isLit
                        ? 'bg-[#0B0B0D]'
                        : 'bg-[#0B0B0D]/12'
                  }`}
                />
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

export function FinancePage() {
  const { profile } = useMember()
  const [assets, setAssets] = useState<BusinessAsset[]>([])
  const [mutations, setMutations] = useState<BankMutation[]>([])
  const [equityHoldings, setEquityHoldings] = useState<EquityHolding[]>([])
  const [liveFeeds, setLiveFeeds] = useState<BusinessLiveFeed[]>(() => readCachedLiveFeeds())
  const [dateFilter, setDateFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all_time'))
  const [growthFilter, setGrowthFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all_time'))
  const [growthAssetId, setGrowthAssetId] = useState<string>('ALL')
  const [growthLiveFeeds, setGrowthLiveFeeds] = useState<BusinessLiveFeed[]>(() => readCachedLiveFeeds())
  const [selectedAssetId, setSelectedAssetId] = useState<string>('ALL')
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshingFeeds, setIsRefreshingFeeds] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date())

  const canManageTreasury = isFinanceRole(profile?.appRole, profile?.position?.title)

  const fetchFinanceData = async () => {
    try {
      setLoadError(null)
      const [assetsRes, mutationsRes, equityRes] = await Promise.all([
        supabase.from('business_assets').select('*').order('ownership_pct', { ascending: false }),
        supabase
          .from('bank_mutations')
          .select('*, business_asset:business_assets(id, ticker, name, ownership_pct)')
          .order('occurred_at', { ascending: false }),
        supabase.from('equity_holdings').select('*').order('share_pct', { ascending: false }),
      ])

      if (assetsRes.error) throw assetsRes.error
      if (mutationsRes.error) throw mutationsRes.error

      setAssets((assetsRes.data || []) as BusinessAsset[])
      if (!equityRes.error && equityRes.data) {
        setEquityHoldings(equityRes.data as EquityHolding[])
      }
      const normalized = (mutationsRes.data || []).map((row: Record<string, unknown>) => ({
        ...row,
        business_asset: Array.isArray(row.business_asset)
          ? row.business_asset[0]
          : row.business_asset,
      })) as BankMutation[]
      setMutations(normalized)
      setLastUpdated(new Date())
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat data keuangan dari Supabase.')
    } finally {
      setIsLoading(false)
    }
  }

  const refreshLiveFeeds = async () => {
    setIsRefreshingFeeds(true)
    const incoming = await fetchBusinessLiveFeeds()
    if (incoming.length > 0) {
      setLiveFeeds((prev) => mergeLiveFeeds(prev, incoming))
      setGrowthLiveFeeds((prev) => mergeLiveFeeds(prev, incoming))
    }
    setLastUpdated(new Date())
    setIsRefreshingFeeds(false)
  }

  useEffect(() => {
    void fetchFinanceData()
    void refreshLiveFeeds()

    const timer = window.setInterval(() => {
      void refreshLiveFeeds()
    }, 30_000)

    const channel = supabase
      .channel('rinz-finance-workbench-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bank_mutations' }, () => {
        void fetchFinanceData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'business_assets' }, () => {
        void fetchFinanceData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equity_holdings' }, () => {
        void fetchFinanceData()
      })
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED')
      })

    return () => {
      window.clearInterval(timer)
      void supabase.removeChannel(channel)
    }
  }, [])

  const feedByTicker = useMemo(() => {
    const map = new Map<string, BusinessLiveFeed>()
    for (const f of liveFeeds) {
      map.set(f.ticker.toUpperCase(), f)
    }
    return map
  }, [liveFeeds])

  // Re-fetch live feeds with date range whenever custom filter changes
  useEffect(() => {
    const { from, to } = getDateFilterRange(dateFilter)
    void fetchBusinessLiveFeeds(from && to ? { from, to } : null).then((incoming) => {
      if (incoming.length > 0) {
        setLiveFeeds((prev) => mergeLiveFeeds(prev, incoming))
      }
    })
  }, [dateFilter])

  // Independent live feed fetch for the Growth Chart section
  useEffect(() => {
    const { from, to } = getDateFilterRange(growthFilter)
    void fetchBusinessLiveFeeds(from && to ? { from, to } : null).then((incoming) => {
      if (incoming.length > 0) {
        setGrowthLiveFeeds((prev) => mergeLiveFeeds(prev, incoming))
      }
    })
  }, [growthFilter])

  const growthFeedByTicker = useMemo(() => {
    const map = new Map<string, BusinessLiveFeed>()
    for (const f of growthLiveFeeds) {
      map.set(f.ticker.toUpperCase(), f)
    }
    return map
  }, [growthLiveFeeds])

  const periodMutations = useMemo(
    () => mutations.filter((m) => matchesDateFilter(m.occurred_at, dateFilter)),
    [mutations, dateFilter]
  )

  const businessRows = useMemo(() => {
    const raw = assets.map((asset) => {
      const feed = feedByTicker.get(asset.ticker.toUpperCase())
      const bucket = getFeedBucketForDateFilter(feed, dateFilter).bucket
      const isLive = feed?.status === 'live' && Boolean(feed.data)
      const jagoIn = periodMutations
        .filter((m) => m.business_asset_id === asset.id && m.direction === 'IN')
        .reduce((sum, m) => sum + Number(m.amount_idr || 0), 0)

      return {
        asset,
        isLive,
        feedStatus: feed?.status ?? 'unconfigured',
        txCount: bucket.tx_count,
        grossRevenue: bucket.gross_revenue_idr,
        netProfit: bucket.net_profit_idr,
        rinzShare: bucket.rinz_share_idr,
        jagoIn,
      }
    })

    const totalShare = raw.reduce((sum, r) => sum + r.rinzShare, 0)
    return raw
      .map((r) => ({
        ...r,
        contributionPct: totalShare > 0 ? (r.rinzShare / totalShare) * 100 : 0,
      }))
      .sort((a, b) => b.rinzShare - a.rinzShare)
  }, [assets, feedByTicker, dateFilter, periodMutations])

  const totals = useMemo(() => {
    const totalRinzShare = businessRows.reduce((s, r) => s + r.rinzShare, 0)
    const totalGross = businessRows.reduce((s, r) => s + r.grossRevenue, 0)
    const totalTx = businessRows.reduce((s, r) => s + r.txCount, 0)
    const liveCount = businessRows.filter((r) => r.isLive).length

    const jagoIn = periodMutations
      .filter((m) => m.direction === 'IN')
      .reduce((s, m) => s + Number(m.amount_idr || 0), 0)
    const jagoOut = periodMutations
      .filter((m) => m.direction === 'OUT')
      .reduce((s, m) => s + Number(m.amount_idr || 0), 0)
    const totalCashBalance = mutations.reduce(
      (s, m) => s + (m.direction === 'IN' ? Number(m.amount_idr || 0) : -Number(m.amount_idr || 0)),
      0
    )

    return {
      totalRinzShare,
      totalGross,
      totalTx,
      liveCount,
      jagoIn,
      jagoOut,
      jagoNet: jagoIn - jagoOut,
      totalCashBalance,
    }
  }, [businessRows, periodMutations, mutations])

  const barChartData = useMemo(
    () =>
      businessRows.map((r) => ({
        ticker: r.asset.ticker,
        name: r.asset.name,
        omzet: Math.round(r.grossRevenue),
        hakRinz: Math.round(r.rinzShare),
      })),
    [businessRows]
  )

  const donutData = useMemo(
    () =>
      businessRows
        .filter((r) => r.rinzShare > 0)
        .map((r) => ({
          name: r.asset.name,
          ticker: r.asset.ticker,
          value: Math.round(r.rinzShare),
          pct: Number(r.contributionPct.toFixed(1)),
        })),
    [businessRows]
  )

  const { equityChartData, totalEquityPct } = useMemo(() => {
    const total = equityHoldings.reduce((sum, h) => sum + Number(h.share_pct || 0), 0)
    const slices = equityHoldings.map((h) => ({
      id: h.id,
      name: h.holder_name,
      role: h.role_label,
      value: Number(h.share_pct || 0),
      units: Number(h.share_units || 0),
      isRemainder: false,
    }))
    const remaining = Math.max(0, Number((100 - total).toFixed(2)))
    if (slices.length > 0 && remaining > 0) {
      slices.push({
        id: 'unallocated',
        name: 'Belum Dialokasikan',
        role: 'Sisa porsi',
        value: remaining,
        units: 0,
        isRemainder: true,
      })
    }
    return { equityChartData: slices, totalEquityPct: Number(total.toFixed(2)) }
  }, [equityHoldings])

  const {
    growthLineSeries,
    growthSeriesMode,
    growthEffectiveIncome,
    growthExpense,
    netAfterExpenses,
    growthPeriodLabel,
    growthScopeLabel,
  } = useMemo(() => {
    const gLabel = getDateFilterRange(growthFilter).label
    const scopedAssets =
      growthAssetId === 'ALL' ? assets : assets.filter((a) => a.id === growthAssetId)
    const scopeLabel =
      growthAssetId === 'ALL'
        ? 'Gabungan Semua Aset'
        : scopedAssets[0]?.name || 'Aset Terpilih'

    const gMutations = mutations.filter((m) => {
      if (!matchesDateFilter(m.occurred_at, growthFilter)) return false
      if (growthAssetId !== 'ALL' && m.business_asset_id !== growthAssetId) return false
      return true
    })

    const gApiIncome = scopedAssets.reduce((sum, a) => {
      const feed = growthFeedByTicker.get(a.ticker.toUpperCase())
      return sum + getFeedBucketForDateFilter(feed, growthFilter).bucket.rinz_share_idr
    }, 0)

    const gJagoIn = gMutations
      .filter((m) => m.direction === 'IN')
      .reduce((s, m) => s + Number(m.amount_idr || 0), 0)
    const gJagoOut = gMutations
      .filter((m) => m.direction === 'OUT')
      .reduce((s, m) => s + Number(m.amount_idr || 0), 0)

    const effectiveAssetIncome = Math.max(gApiIncome, gJagoIn)
    const netAfter = effectiveAssetIncome - gJagoOut

    // If bank_mutations has chronological rows, build true cumulative timeline in WIB
    if (gMutations.length >= 2) {
      const groupByMonth = growthFilter.mode === 'year' || growthFilter.mode === 'all_time'
      const sorted = [...gMutations].sort(
        (a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
      )
      const buckets = new Map<string, { label: string; income: number; expense: number }>()

      for (const tx of sorted) {
        const dt = new Date(tx.occurred_at)
        const wibDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(dt)
        const key = groupByMonth ? wibDate.slice(0, 7) : wibDate
        const label = groupByMonth
          ? dt.toLocaleDateString('id-ID', { month: 'short', year: '2-digit', timeZone: 'Asia/Jakarta' })
          : dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta' })

        const cur = buckets.get(key) || { label, income: 0, expense: 0 }
        const amt = Number(tx.amount_idr || 0)
        if (tx.direction === 'IN') cur.income += amt
        else cur.expense += amt
        buckets.set(key, cur)
      }

      let cumIncome = 0
      let cumExpense = 0
      const points = Array.from(buckets.values()).map((b) => {
        cumIncome += b.income
        cumExpense += b.expense
        return {
          label: b.label,
          pemasukanAset: Math.round(cumIncome),
          pengeluaran: Math.round(cumExpense),
          net: Math.round(cumIncome - cumExpense),
        }
      })

      return {
        growthLineSeries: points,
        growthSeriesMode: 'chronological' as const,
        growthEffectiveIncome: effectiveAssetIncome,
        growthExpense: gJagoOut,
        netAfterExpenses: netAfter,
        growthPeriodLabel: gLabel,
        growthScopeLabel: scopeLabel,
      }
    }

    // For specific month/date_range/year without >=2 mutations, plot the selected period cleanly
    if (growthFilter.mode !== 'all_time') {
      const points = [
        { label: 'Awal Periode', pemasukanAset: 0, pengeluaran: 0, net: 0 },
        {
          label: gLabel,
          pemasukanAset: Math.round(effectiveAssetIncome),
          pengeluaran: Math.round(gJagoOut),
          net: Math.round(netAfter),
        },
      ]
      return {
        growthLineSeries: points,
        growthSeriesMode: 'period' as const,
        growthEffectiveIncome: effectiveAssetIncome,
        growthExpense: gJagoOut,
        netAfterExpenses: netAfter,
        growthPeriodLabel: gLabel,
        growthScopeLabel: scopeLabel,
      }
    }

    // Fallback for All-Time: 100% real Live API horizon buckets + real Supabase expenses per horizon
    const horizons: { id: FinancePeriod; label: string }[] = [
      { id: 'today', label: 'Hari Ini' },
      { id: 'this_month', label: 'Bulan Ini' },
      { id: 'this_year', label: 'Tahun Ini' },
      { id: 'all_time', label: 'All-Time' },
    ]

    const points = horizons.map((h) => {
      const apiIncome = scopedAssets.reduce((sum, a) => {
        const feed = growthFeedByTicker.get(a.ticker.toUpperCase())
        return sum + getFeedBucketForPeriod(feed, h.id).rinz_share_idr
      }, 0)
      const hMuts = filterMutationsByPeriod(mutations, h.id).filter(
        (m) => growthAssetId === 'ALL' || m.business_asset_id === growthAssetId
      )
      const jagoExpense = hMuts
        .filter((m) => m.direction === 'OUT')
        .reduce((sum, m) => sum + Number(m.amount_idr || 0), 0)
      const jagoIn = hMuts
        .filter((m) => m.direction === 'IN')
        .reduce((sum, m) => sum + Number(m.amount_idr || 0), 0)
      const income = Math.max(apiIncome, jagoIn)

      return {
        label: h.label,
        pemasukanAset: Math.round(income),
        pengeluaran: Math.round(jagoExpense),
        net: Math.round(income - jagoExpense),
      }
    })

    return {
      growthLineSeries: points,
      growthSeriesMode: 'horizon' as const,
      growthEffectiveIncome: effectiveAssetIncome,
      growthExpense: gJagoOut,
      netAfterExpenses: netAfter,
      growthPeriodLabel: gLabel,
      growthScopeLabel: scopeLabel,
    }
  }, [growthFilter, growthAssetId, assets, growthFeedByTicker, mutations])

  const cashflowSeries = useMemo(() => {
    const chronological = [...periodMutations].sort(
      (a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
    )
    let running = 0
    return chronological.map((tx) => {
      const amt = Number(tx.amount_idr || 0)
      running += tx.direction === 'IN' ? amt : -amt
      return {
        date: new Date(tx.occurred_at).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
        }),
        saldo: running,
      }
    })
  }, [periodMutations])

  const filteredMutations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return periodMutations.filter((tx) => {
      if (selectedAssetId === 'UNASSIGNED' && tx.business_asset_id !== null) return false
      if (
        selectedAssetId !== 'ALL' &&
        selectedAssetId !== 'UNASSIGNED' &&
        tx.business_asset_id !== selectedAssetId
      ) {
        return false
      }
      if (directionFilter !== 'ALL' && tx.direction !== directionFilter) return false
      if (q) {
        const hay = `${tx.description} ${tx.pocket_name || ''} ${tx.business_asset?.name || ''} ${tx.business_asset?.ticker || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [periodMutations, selectedAssetId, directionFilter, searchQuery])

  const activePeriodLabel = useMemo(() => getDateFilterRange(dateFilter).label, [dateFilter])

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-[#0B0B0D]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B0B0D]/15 border-t-[#0B0B0D]" />
          <p className="text-sm font-medium text-[#52525B]">Memuat laporan keuangan...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-10">
        {/* TOP WORKSPACE HEADER + INLINE KPI COUNTERS (Reference Style) */}
        <header className="flex flex-col gap-6 border-b border-[#0B0B0D]/10 pb-8 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0B0B0D] sm:text-4xl">
              Finance Workspace
            </h1>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Pusat keuangan Rinz Group (IDR) | {totals.liveCount}/{assets.length} API aktif | Update{' '}
              {lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
              {isRealtimeConnected ? ' (Realtime)' : ''}
            </p>
          </div>

          {/* Inline Counters directly on canvas (no boxy cards) */}
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
                {formatIDR(totals.totalRinzShare)}
              </p>
              <p className="text-xs font-medium text-[#52525B]">
                Hak Rinz ({activePeriodLabel})
              </p>
            </div>
            <div className="h-9 w-px bg-[#0B0B0D]/10 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
                {totals.totalTx.toLocaleString('id-ID')}
              </p>
              <p className="text-xs font-medium text-[#52525B]">Transaksi Sukses</p>
            </div>
            <div className="h-9 w-px bg-[#0B0B0D]/10 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
                {formatIDR(totals.totalCashBalance)}
              </p>
              <p className="text-xs font-medium text-[#52525B]">Saldo Bank Jago</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isRefreshingFeeds}
                onClick={() => void refreshLiveFeeds()}
                className="min-h-[44px] rounded-full border border-[#0B0B0D]/15 bg-white px-4 py-2 text-xs font-semibold text-[#0B0B0D] transition-colors hover:border-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white disabled:opacity-50"
              >
                {isRefreshingFeeds ? 'Menyegarkan...' : 'Segarkan'}
              </button>
              {canManageTreasury && (
                <Link
                  to="/admin/treasury"
                  className="inline-flex min-h-[44px] items-center rounded-full bg-[#0B0B0D] px-4 py-2 text-xs font-semibold !text-white transition-colors hover:bg-[#27272A]"
                >
                  + Kelola & Upload PDF
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* ERROR BANNER (R-27) */}
        {loadError && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#0B0B0D] bg-white p-4 sm:flex-row sm:items-center"
          >
            <p className="text-sm font-medium text-[#0B0B0D]">{loadError}</p>
            <button
              type="button"
              onClick={() => void fetchFinanceData()}
              className="min-h-[40px] rounded-full bg-[#0B0B0D] px-4 py-1.5 text-xs font-semibold text-white"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* SECTION 1: PORTFOLIO ASET USAHA + PERIOD FILTER PILLS */}
        <section aria-labelledby="portfolio-heading" className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-3">
              <h2 id="portfolio-heading" className="text-xl font-bold tracking-tight text-[#0B0B0D]">
                Portofolio Usaha
              </h2>
              <span className="text-sm font-medium text-[#71717A]">
                {assets.length} unit aktif
              </span>
            </div>

            {/* Period Filter Bar (Bulanan / Harian / Tahunan / Semua) */}
            <PeriodFilterBar value={dateFilter} onChange={setDateFilter} />
          </div>

          {businessRows.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-[#0B0B0D]/20 bg-white p-10 text-center">
              <p className="text-sm font-medium text-[#52525B]">
                Belum ada unit usaha terdaftar di database.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {businessRows.map((row, idx) => {
                const isTopLead = idx === 0 && row.rinzShare > 0
                const isSelected = selectedAssetId === row.asset.id
                const initials = row.asset.ticker.slice(0, 2).toUpperCase()

                return (
                  <button
                    key={row.asset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedAssetId(isSelected ? 'ALL' : row.asset.id)
                    }
                    className={`flex flex-col justify-between rounded-[24px] p-6 text-left transition-all ${
                      isTopLead
                        ? 'on-dark bg-[#0B0B0D] text-white'
                        : 'border border-[#0B0B0D]/8 bg-white text-[#0B0B0D] hover:border-[#0B0B0D]/30'
                    } ${
                      isSelected
                        ? isTopLead
                          ? 'ring-2 ring-[#0B0B0D] ring-offset-2 ring-offset-[#F2F2F4]'
                          : 'ring-2 ring-[#0B0B0D]'
                        : ''
                    }`}
                  >
                    {/* Card Top: Identity + Ownership Share Pill */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            isTopLead
                              ? 'bg-white text-[#0B0B0D]'
                              : 'bg-[#F2F2F4] text-[#0B0B0D]'
                          }`}
                        >
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-[13px] font-bold leading-snug">
                            {row.asset.name}
                          </h3>
                          <p
                            className={`text-[11px] ${
                              isTopLead ? 'text-white/65' : 'text-[#71717A]'
                            }`}
                          >
                            {row.isLive ? 'API Live' : 'API Offline'}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isTopLead
                            ? 'bg-white/15 text-white'
                            : 'bg-[#F2F2F4] text-[#0B0B0D]'
                        }`}
                      >
                        {Number(row.asset.ownership_pct)}%
                      </span>
                    </div>

                    {/* Card Center: Primary Metric */}
                    <div className="my-5">
                      <p className="text-2xl font-extrabold tracking-tight">
                        {formatIDR(row.rinzShare)}
                      </p>
                      <p
                        className={`mt-1 text-xs font-medium ${
                          isTopLead ? 'text-white/70' : 'text-[#52525B]'
                        }`}
                      >
                        Omzet {formatIDR(row.grossRevenue)}
                      </p>
                    </div>

                    {/* Signature Dot-Matrix Contribution Visualizer */}
                    <div className="mb-4">
                      <DotMatrixMeter
                        ratio={row.contributionPct / 100}
                        inverted={isTopLead}
                      />
                    </div>

                    {/* Card Footer */}
                    <div
                      className={`flex items-center justify-between gap-2 border-t pt-3 text-[11px] font-medium ${
                        isTopLead
                          ? 'border-white/15 text-white/70'
                          : 'border-[#0B0B0D]/8 text-[#52525B]'
                      }`}
                    >
                      <span className="whitespace-nowrap">
                        {row.txCount.toLocaleString('id-ID')} trx
                      </span>
                      <span className="whitespace-nowrap">
                        Porsi {row.contributionPct.toFixed(1)}%
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* SECTION 2: ANALISIS & DIAGRAM (Asymmetric 7:5 Grid) */}
        <section aria-labelledby="charts-heading" className="space-y-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <div className="flex items-baseline gap-3">
              <h2 id="charts-heading" className="text-xl font-bold tracking-tight text-[#0B0B0D]">
                Analisis & Diagram
              </h2>
              <span className="text-sm font-medium text-[#71717A]">
                Periode: {activePeriodLabel}
              </span>
            </div>
            <p className="text-xs font-medium text-[#52525B]">
              Total Omzet Gabungan: <strong className="text-[#0B0B0D]">{formatIDR(totals.totalGross)}</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Bar Chart: Omzet vs Hak Rinz Group */}
            <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-7">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#0B0B0D]">
                    Omzet vs Hak Rinz Group
                  </h3>
                  <p className="text-xs text-[#71717A]">
                    Perbandingan omzet usaha dengan porsi hak Rinz Group
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-medium text-[#52525B]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#D4D4D8]" aria-hidden="true" />
                    Omzet
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#0B0B0D]" aria-hidden="true" />
                    Hak Rinz
                  </span>
                </div>
              </div>

              {barChartData.some((d) => d.omzet > 0 || d.hakRinz > 0) ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barChartData} margin={{ top: 14, right: 12, left: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                      <XAxis
                        dataKey="ticker"
                        stroke="#52525B"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        width={72}
                        stroke="#52525B"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => formatIDR(Number(v), true)}
                      />
                      <Tooltip
                        formatter={(value, name) => [
                          formatIDR(Number(value)),
                          name === 'omzet' ? 'Omzet Usaha' : 'Hak Rinz Group',
                        ]}
                        contentStyle={{
                          backgroundColor: '#0B0B0D',
                          border: 'none',
                          borderRadius: '12px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#FFFFFF' }}
                        labelStyle={{ color: '#A1A1AA', marginBottom: '4px' }}
                      />
                      <Bar dataKey="omzet" fill="#D4D4D8" radius={[6, 6, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="hakRinz" fill="#0B0B0D" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-72 items-center justify-center rounded-2xl border border-dashed border-[#0B0B0D]/15 bg-[#F2F2F4]/60 text-sm text-[#52525B]">
                  Belum ada data transaksi pada periode {activePeriodLabel}.
                </div>
              )}
            </div>

            {/* Donut Chart: Profit Contribution Share */}
            <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-5">
              <div className="mb-4">
                <h3 className="text-base font-bold text-[#0B0B0D]">
                  Distribusi Kontribusi Profit
                </h3>
                <p className="text-xs text-[#71717A]">
                  Proporsi hak bagi hasil dari masing-masing unit usaha
                </p>
              </div>

              {donutData.length > 0 ? (
                <div className="flex flex-col items-center gap-5">
                  <div className="h-44 w-full max-w-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={76}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {donutData.map((_, idx) => (
                            <Cell
                              key={idx}
                              fill={MONO_DONUT_SHADES[idx % MONO_DONUT_SHADES.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => [formatIDR(Number(value)), 'Hak Rinz']}
                          contentStyle={{
                            backgroundColor: '#0B0B0D',
                            border: 'none',
                            borderRadius: '12px',
                            color: '#FFFFFF',
                            fontSize: '12px',
                          }}
                          itemStyle={{ color: '#FFFFFF' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="w-full divide-y divide-[#0B0B0D]/8">
                    {donutData.map((d, idx) => (
                      <div key={d.ticker} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                MONO_DONUT_SHADES[idx % MONO_DONUT_SHADES.length],
                            }}
                            aria-hidden="true"
                          />
                          <p className="truncate text-xs font-bold text-[#0B0B0D]">
                            {d.name}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 text-xs">
                          <span className="text-[#52525B]">{formatIDR(d.value)}</span>
                          <span className="w-11 text-right font-bold text-[#0B0B0D]">
                            {d.pct}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center rounded-2xl border border-dashed border-[#0B0B0D]/15 bg-[#F2F2F4]/60 text-sm text-[#52525B]">
                  Belum ada distribusi profit pada periode {activePeriodLabel}.
                </div>
              )}
            </div>
          </div>
          {/* Full-width Line Chart: Pertumbuhan Pemasukan Aset vs Pengeluaran & Net */}
          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6">
            <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0B0B0D]">
                  Pertumbuhan Pemasukan Aset vs Pengeluaran
                </h3>
                <p className="text-xs text-[#71717A]">
                  {growthSeriesMode === 'chronological'
                    ? `Tren kumulatif ${growthScopeLabel} dikurangi pengeluaran (${growthPeriodLabel})`
                    : growthSeriesMode === 'period'
                      ? `Ringkasan ${growthScopeLabel} vs pengeluaran periode ${growthPeriodLabel}`
                      : `Kurva pertumbuhan ${growthScopeLabel} dari Live API dikurangi pengeluaran per horizon waktu`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <div>
                  <span className="text-[#71717A]">Pemasukan Aset: </span>
                  <strong className="text-[#0B0B0D]">
                    {formatIDR(growthEffectiveIncome)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#71717A]">Pengeluaran: </span>
                  <strong className="text-[#52525B]">-{formatIDR(growthExpense)}</strong>
                </div>
                <div>
                  <span className="text-[#71717A]">Net Bersih: </span>
                  <strong className="rounded-full bg-[#0B0B0D] px-2.5 py-0.5 text-white">
                    {netAfterExpenses >= 0 ? '+' : ''}
                    {formatIDR(netAfterExpenses)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#0B0B0D]/8 bg-[#F6F6F5] p-2.5">
              <PeriodFilterBar value={growthFilter} onChange={setGrowthFilter} compact />
              <div className="w-full sm:w-[210px]">
                <CustomSelect
                  size="sm"
                  value={growthAssetId}
                  onChange={setGrowthAssetId}
                  options={[
                    { value: 'ALL', label: 'Semua Aset (Gabungan)' },
                    ...assets.map((a) => ({ value: a.id, label: a.name })),
                  ]}
                  placeholder="Pilih Aset"
                />
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-5 text-xs font-medium text-[#52525B]">
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-[#0B0B0D]" aria-hidden="true" />
                Net Bersih (Pemasukan - Pengeluaran)
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-[#71717A]" aria-hidden="true" />
                Pemasukan Aset
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#A1A1AA]" aria-hidden="true" />
                Pengeluaran
              </span>
            </div>

            {growthLineSeries.some((p) => p.pemasukanAset > 0 || p.pengeluaran > 0) ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={growthLineSeries} margin={{ top: 14, right: 16, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#52525B"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      width={74}
                      stroke="#52525B"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => formatIDR(Number(v), true)}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatIDR(Number(value)),
                        name === 'net'
                          ? 'Net Bersih'
                          : name === 'pemasukanAset'
                            ? 'Pemasukan Aset'
                            : 'Pengeluaran',
                      ]}
                      contentStyle={{
                        backgroundColor: '#0B0B0D',
                        border: 'none',
                        borderRadius: '12px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#FFFFFF' }}
                      labelStyle={{ color: '#A1A1AA', marginBottom: '4px' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="pemasukanAset"
                      stroke="#71717A"
                      strokeWidth={2}
                      dot={{ r: 3.5, fill: '#71717A', strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="pengeluaran"
                      stroke="#A1A1AA"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ r: 3.5, fill: '#A1A1AA', strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="net"
                      stroke="#0B0B0D"
                      strokeWidth={2.75}
                      dot={{ r: 4, fill: '#0B0B0D', strokeWidth: 0 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-[#0B0B0D]/15 bg-[#F2F2F4]/60 text-sm text-[#52525B]">
                Belum ada data pemasukan aset maupun pengeluaran untuk ditampilkan.
              </div>
            )}
          </div>
        </section>

        {/* SECTION 2.5: STRUKTUR KEPEMILIKAN & SAHAM RINZ GROUP (SEMI-CIRCLE GAUGE) */}
        <section aria-labelledby="equity-heading" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="equity-heading" className="text-xl font-bold tracking-tight text-[#0B0B0D]">
                Kepemilikan & Struktur Saham Rinz Group
              </h2>
              <p className="text-xs text-[#52525B]">
                Komposisi kepemilikan saham Rinz Group secara transparan dan real-time.
              </p>
            </div>
            {canManageTreasury && (
              <Link
                to="/admin/treasury?tab=equity"
                className="inline-flex min-h-[40px] self-start items-center rounded-full border border-[#0B0B0D]/20 bg-white px-4 py-1.5 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:!text-white"
              >
                Atur Kepemilikan Saham
              </Link>
            )}
          </div>

          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6">
            {equityHoldings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#0B0B0D]/15 bg-[#F2F2F4]/60 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-[#0B0B0D]">
                  Struktur kepemilikan saham belum diisi
                </p>
                <p className="mt-1 text-xs text-[#52525B]">
                  Chairman atau CFO dapat menambahkan daftar pemegang saham di menu Treasury Admin.
                </p>
              </div>
            ) : (
              <div className="grid items-center gap-8 lg:grid-cols-12">
                {/* Semi-Circle Half-Donut Chart */}
                <div className="relative flex flex-col items-center justify-center lg:col-span-5">
                  <div className="h-52 w-full max-w-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={equityChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="84%"
                          startAngle={180}
                          endAngle={0}
                          innerRadius={78}
                          outerRadius={118}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {equityChartData.map((entry, idx) => (
                            <Cell
                              key={entry.id}
                              fill={
                                entry.isRemainder
                                  ? '#E4E4E7'
                                  : MONO_DONUT_SHADES[idx % MONO_DONUT_SHADES.length]
                              }
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => [`${Number(value)}%`, 'Kepemilikan']}
                          contentStyle={{
                            backgroundColor: '#0B0B0D',
                            border: 'none',
                            borderRadius: '12px',
                            color: '#FFFFFF',
                            fontSize: '12px',
                          }}
                          itemStyle={{ color: '#FFFFFF' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="-mt-12 text-center">
                    <p className="text-3xl font-extrabold tracking-tight text-[#0B0B0D]">
                      {totalEquityPct}%
                    </p>
                    <p className="text-xs font-medium text-[#71717A]">
                      Total Saham Teralokasi
                    </p>
                  </div>
                </div>

                {/* Shareholder Breakdown List */}
                <div className="divide-y divide-[#0B0B0D]/8 lg:col-span-7">
                  {equityHoldings.map((holder, idx) => (
                    <div
                      key={holder.id}
                      className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              MONO_DONUT_SHADES[idx % MONO_DONUT_SHADES.length],
                          }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#0B0B0D]">
                            {holder.holder_name}
                          </p>
                          <p className="truncate text-xs text-[#71717A]">
                            {holder.role_label || 'Pemegang Saham'}
                            {holder.share_units > 0
                              ? ` | ${Number(holder.share_units).toLocaleString('id-ID')} lembar`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#F2F2F4] px-3 py-1 text-xs font-extrabold text-[#0B0B0D]">
                        {Number(holder.share_pct)}%
                      </span>
                    </div>
                  ))}
                  {totalEquityPct < 100 && (
                    <div className="flex items-center justify-between gap-4 pt-3.5 text-xs text-[#71717A]">
                      <span className="inline-flex items-center gap-3">
                        <span className="h-3 w-3 rounded-full bg-[#E4E4E7]" aria-hidden="true" />
                        Belum Dialokasikan
                      </span>
                      <span className="font-bold">
                        {Number((100 - totalEquityPct).toFixed(2))}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* SECTION 3: ARUS KAS & MUTASI BANK JAGO */}
        <section aria-labelledby="mutations-heading" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="mutations-heading" className="text-xl font-bold tracking-tight text-[#0B0B0D]">
                Arus Kas & Mutasi Bank Jago
              </h2>
              <p className="text-xs text-[#52525B]">
                Masuk {formatIDR(totals.jagoIn)} | Keluar {formatIDR(totals.jagoOut)} | Net{' '}
                {formatIDR(totals.jagoNet)} ({activePeriodLabel})
              </p>
            </div>

            {selectedAssetId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedAssetId('ALL')}
                className="min-h-[40px] self-start rounded-full border border-[#0B0B0D]/20 bg-white px-4 py-1.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
              >
                Reset Filter Usaha
              </button>
            )}
          </div>

          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 space-y-6">
            {/* Cashflow Line Chart */}
            {cashflowSeries.length > 0 && (
              <div className="h-52 w-full border-b border-[#0B0B0D]/8 pb-6">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cashflowSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="monoCashFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0B0B0D" stopOpacity={0.14} />
                        <stop offset="95%" stopColor="#0B0B0D" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                    <XAxis dataKey="date" stroke="#52525B" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#52525B"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => formatIDR(Number(v), true)}
                    />
                    <Tooltip
                      formatter={(value) => [formatIDR(Number(value)), 'Saldo Kas']}
                      contentStyle={{
                        backgroundColor: '#0B0B0D',
                        border: 'none',
                        borderRadius: '12px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#FFFFFF' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="saldo"
                      stroke="#0B0B0D"
                      strokeWidth={2}
                      fill="url(#monoCashFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Filters Row */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="mutation-search" className="sr-only">
                  Cari mutasi
                </label>
                <input
                  id="mutation-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kantong atau keterangan..."
                  className="min-h-[44px] w-full rounded-full border border-[#0B0B0D]/15 bg-[#F2F2F4] px-4 py-2 text-xs text-[#0B0B0D] placeholder:text-[#71717A] focus:border-[#0B0B0D] focus:bg-white sm:w-64"
                />

                <label htmlFor="mutation-asset-filter" className="sr-only">
                  Filter unit usaha
                </label>
                <select
                  id="mutation-asset-filter"
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="min-h-[44px] rounded-full border border-[#0B0B0D]/15 bg-white px-4 py-2 text-xs font-medium text-[#0B0B0D]"
                >
                  <option value="ALL">Semua Unit Usaha</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({Number(a.ownership_pct)}%)
                    </option>
                  ))}
                  <option value="UNASSIGNED">Umum / Operasional</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                {(['ALL', 'IN', 'OUT'] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    aria-pressed={directionFilter === dir}
                    onClick={() => setDirectionFilter(dir)}
                    className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                      directionFilter === dir
                        ? 'bg-[#0B0B0D] text-white'
                        : 'border border-[#0B0B0D]/12 bg-white text-[#27272A] hover:border-[#0B0B0D]/40'
                    }`}
                  >
                    {dir === 'ALL' ? 'Semua' : dir === 'IN' ? 'Masuk' : 'Keluar'}
                  </button>
                ))}
              </div>
            </div>

            {/* Table or Empty State */}
            {filteredMutations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#0B0B0D]/15 bg-[#F2F2F4]/60 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-[#0B0B0D]">
                  Belum ada mutasi Bank Jago pada filter ini
                </p>
                <p className="mt-1 text-xs text-[#52525B]">
                  Upload e-Statement PDF Bank Jago di menu Treasury Admin untuk mencatat kas masuk dan keluar secara terpusat.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#0B0B0D]/10 text-xs font-semibold text-[#52525B]">
                    <tr>
                      <th className="pb-3 pr-4">Tanggal</th>
                      <th className="pb-3 px-2">Unit Usaha</th>
                      <th className="pb-3 px-2">Kantong & Keterangan</th>
                      <th className="pb-3 pl-4 text-right">Nominal (IDR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B0B0D]/6">
                    {filteredMutations.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#F2F2F4]/60">
                        <td className="py-3.5 pr-4 whitespace-nowrap text-xs text-[#52525B]">
                          <p className="font-semibold text-[#0B0B0D]">
                            {new Date(tx.occurred_at).toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                          <p>{tx.source === 'jago_pdf' ? 'PDF Bank Jago' : 'Manual'}</p>
                        </td>
                        <td className="py-3.5 px-2 whitespace-nowrap">
                          <span className="inline-block rounded-full bg-[#F2F2F4] px-3 py-1 text-xs font-semibold text-[#0B0B0D]">
                            {tx.business_asset ? tx.business_asset.name : 'Umum / Ops'}
                          </span>
                        </td>
                        <td className="py-3.5 px-2">
                          <p className="font-semibold text-[#0B0B0D]">{tx.description}</p>
                          {tx.pocket_name && (
                            <p className="text-xs text-[#71717A]">Kantong: {tx.pocket_name}</p>
                          )}
                        </td>
                        <td className="py-3.5 pl-4 text-right text-sm font-bold whitespace-nowrap">
                          <span
                            className={
                              tx.direction === 'IN' ? 'text-[#0B0B0D]' : 'text-[#71717A]'
                            }
                          >
                            {tx.direction === 'IN' ? '+' : '-'}
                            {formatIDR(tx.amount_idr)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    )
}
