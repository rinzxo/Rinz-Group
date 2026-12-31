import { Capacitor } from '@capacitor/core'
import type {
  AssetPerformance,
  BankMutation,
  BusinessAsset,
  BusinessLiveFeed,
  DateFilterMode,
  DateFilterState,
  FinancePeriod,
  JagoPdfPreviewResponse,
  LiveFeedBucket,
} from '../types/finance'

const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  !Capacitor.isNativePlatform() &&
  (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
const RAW_API_BASE = (
  IS_LOCAL_HOST
    ? 'http://localhost:4000/api'
    : import.meta.env.VITE_API_BASE_URL || 'https://api.rinzgroup.biz.id/api'
).replace(/\/$/, '')
const API_PREFIX = RAW_API_BASE.endsWith('/api') ? RAW_API_BASE : `${RAW_API_BASE}/api`

export function formatIDR(amount: number, compact = false): string {
  const safe = Number.isFinite(amount) ? amount : 0
  if (compact) {
    const abs = Math.abs(safe)
    const sign = safe < 0 ? '-' : ''
    if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)}M`
    if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`
    if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(0)}rb`
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe)
}

export function isFinanceRole(appRole?: string | null, positionTitle?: string | null): boolean {
  if (appRole === 'holding_admin' || appRole === 'finance') return true
  const title = (positionTitle || '').toLowerCase()
  return title.includes('cfo') || title.includes('finance') || title.includes('auditor')
}

export function computeAssetPerformance(
  assets: BusinessAsset[],
  mutations: BankMutation[]
): AssetPerformance[] {
  const now = new Date()
  const thisYear = now.getFullYear()
  const thisMonth = now.getMonth()
  const lastMonthDate = new Date(thisYear, thisMonth - 1, 1)
  const lastYear = lastMonthDate.getFullYear()
  const lastMonth = lastMonthDate.getMonth()

  const totalGroupInflow = mutations
    .filter((m) => m.direction === 'IN')
    .reduce((sum, m) => sum + Number(m.amount_idr || 0), 0)

  return assets.map((asset) => {
    const related = mutations.filter((m) => m.business_asset_id === asset.id)
    let totalIn = 0
    let totalOut = 0
    let thisMonthIn = 0
    let lastMonthIn = 0

    for (const tx of related) {
      const amt = Number(tx.amount_idr || 0)
      const dt = new Date(tx.occurred_at)
      if (tx.direction === 'IN') {
        totalIn += amt
        if (dt.getFullYear() === thisYear && dt.getMonth() === thisMonth) {
          thisMonthIn += amt
        } else if (dt.getFullYear() === lastYear && dt.getMonth() === lastMonth) {
          lastMonthIn += amt
        }
      } else {
        totalOut += amt
      }
    }

    const contributionPct = totalGroupInflow > 0 ? (totalIn / totalGroupInflow) * 100 : 0
    let monthlyDeltaPct: number | null = null
    if (lastMonthIn > 0) {
      monthlyDeltaPct = ((thisMonthIn - lastMonthIn) / lastMonthIn) * 100
    } else if (thisMonthIn > 0) {
      monthlyDeltaPct = 100
    }

    return {
      asset,
      totalIn,
      totalOut,
      netProfit: totalIn - totalOut,
      contributionPct,
      thisMonthIn,
      lastMonthIn,
      monthlyDeltaPct,
      txCount: related.length,
    }
  })
}

export async function uploadJagoPdfForPreview(
  file: File,
  assets: BusinessAsset[]
): Promise<JagoPdfPreviewResponse> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append(
    'assets',
    JSON.stringify(
      assets.map((a) => ({
        id: a.id,
        ticker: a.ticker,
        name: a.name,
        jago_pocket_keyword: a.jago_pocket_keyword || '',
      }))
    )
  )

  const response = await fetch(`${API_PREFIX}/finance/jago/parse-pdf`, {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({ message: 'Gagal memproses file PDF.' }))
    throw new Error(err.message || 'Gagal memproses file PDF.')
  }

  return response.json()
}

const LIVE_FEEDS_CACHE_KEY = 'rinz_finance_live_feeds_v1'

export function readCachedLiveFeeds(): BusinessLiveFeed[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(LIVE_FEEDS_CACHE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as BusinessLiveFeed[]) : []
  } catch {
    return []
  }
}

export function mergeLiveFeeds(
  previous: BusinessLiveFeed[],
  incoming: BusinessLiveFeed[]
): BusinessLiveFeed[] {
  const byTicker = new Map<string, BusinessLiveFeed>()
  for (const item of previous) {
    byTicker.set(item.ticker.toUpperCase(), item)
  }
  for (const next of incoming) {
    const key = next.ticker.toUpperCase()
    const existing = byTicker.get(key)
    if (next.status === 'live' && next.data) {
      byTicker.set(key, next)
    } else if (existing?.status === 'live' && existing.data) {
      // Keep last known good data instead of zeroing out on transient failure
      byTicker.set(key, existing)
    } else {
      byTicker.set(key, next)
    }
  }
  const merged = Array.from(byTicker.values())
  if (typeof window !== 'undefined' && merged.length > 0) {
    try {
      window.localStorage.setItem(LIVE_FEEDS_CACHE_KEY, JSON.stringify(merged))
    } catch {
      // Ignore storage quota errors
    }
  }
  return merged
}

export async function fetchBusinessLiveFeeds(range?: { from: string; to: string } | null): Promise<BusinessLiveFeed[]> {
  try {
    const qs =
      range?.from && range?.to
        ? `?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`
        : ''
    const response = await fetch(`${API_PREFIX}/finance/live-feeds${qs}`)
    if (!response.ok) return []
    const payload = await response.json()
    return Array.isArray(payload.feeds) ? payload.feeds : []
  } catch {
    return []
  }
}

export function getWibTodayStr(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

export function shiftMonthStr(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y || 2026, (m || 1) - 1 + deltaMonths, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export function createDefaultDateFilter(mode: DateFilterMode = 'month'): DateFilterState {
  const today = getWibTodayStr()
  return {
    mode,
    month: today.slice(0, 7),
    from: today,
    to: today,
    year: today.slice(0, 4),
  }
}

export function getDateFilterRange(filter: DateFilterState): {
  from: string | null
  to: string | null
  label: string
} {
  if (filter.mode === 'all_time') {
    return { from: null, to: null, label: 'Semua Waktu' }
  }
  if (filter.mode === 'year') {
    const y = filter.year || getWibTodayStr().slice(0, 4)
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Tahun ${y}` }
  }
  if (filter.mode === 'month') {
    const ym = filter.month || getWibTodayStr().slice(0, 7)
    const [y, m] = ym.split('-').map(Number)
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
    const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
    return {
      from: `${ym}-01`,
      to: `${ym}-${String(lastDay).padStart(2, '0')}`,
      label,
    }
  }
  const from = filter.from || getWibTodayStr()
  const to = filter.to || from
  const fmt = (s: string) =>
    new Date(`${s}T00:00:00Z`).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
  return {
    from: from <= to ? from : to,
    to: from <= to ? to : from,
    label: from === to ? fmt(from) : `${fmt(from)} - ${fmt(to)}`,
  }
}

export function matchesDateFilter(dateStr: string | null | undefined, filter: DateFilterState): boolean {
  if (filter.mode === 'all_time') return true
  if (!dateStr) return false
  const { from, to } = getDateFilterRange(filter)
  if (!from || !to) return true
  const raw = String(dateStr).trim()
  const day = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? raw
    : new Date(new Date(raw).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10)
  return day >= from && day <= to
}

export function getFeedBucketForDateFilter(
  feed: BusinessLiveFeed | undefined,
  filter: DateFilterState
): { bucket: LiveFeedBucket; exact: boolean; note?: string } {
  if (!feed || feed.status !== 'live' || !feed.data) {
    return { bucket: EMPTY_BUCKET, exact: true }
  }
  if (filter.mode === 'all_time') {
    return { bucket: feed.data.all_time || EMPTY_BUCKET, exact: true }
  }
  if (feed.data.custom_range) {
    return { bucket: feed.data.custom_range, exact: true }
  }
  const today = getWibTodayStr()
  const thisMonth = today.slice(0, 7)
  const lastMonth = shiftMonthStr(thisMonth, -1)
  const thisYear = today.slice(0, 4)

  if (filter.mode === 'date_range' && filter.from === today && filter.to === today) {
    return { bucket: feed.data.today || EMPTY_BUCKET, exact: true }
  }
  if (filter.mode === 'month' && filter.month === thisMonth) {
    return { bucket: feed.data.this_month || EMPTY_BUCKET, exact: true }
  }
  if (filter.mode === 'month' && filter.month === lastMonth && feed.data.last_month) {
    return { bucket: feed.data.last_month, exact: true }
  }
  if (filter.mode === 'year' && filter.year === thisYear) {
    return { bucket: feed.data.this_year || feed.data.all_time || EMPTY_BUCKET, exact: true }
  }
  // Upstream API doesn't expose historical buckets for this custom date yet: fallback honestly to all_time with notice
  return {
    bucket: feed.data.all_time || EMPTY_BUCKET,
    exact: false,
    note: 'API aset ini belum menyediakan filter tanggal historis; menampilkan total All-Time sebagai referensi.',
  }
}

export const EMPTY_BUCKET: LiveFeedBucket = {
  tx_count: 0,
  gross_revenue_idr: 0,
  net_profit_idr: 0,
  rinz_share_idr: 0,
}

export function getFeedBucketForPeriod(
  feed: BusinessLiveFeed | undefined,
  period: FinancePeriod
): LiveFeedBucket {
  if (!feed || feed.status !== 'live' || !feed.data) return EMPTY_BUCKET
  if (period === 'today') return feed.data.today || EMPTY_BUCKET
  if (period === 'this_month') return feed.data.this_month || EMPTY_BUCKET
  if (period === 'this_year') return feed.data.this_year || feed.data.all_time || EMPTY_BUCKET
  return feed.data.all_time || EMPTY_BUCKET
}

export function filterMutationsByPeriod(
  mutations: BankMutation[],
  period: FinancePeriod
): BankMutation[] {
  if (period === 'all_time') return mutations
  const nowWib = new Date(Date.now() + 7 * 3600 * 1000)
  const todayStr = nowWib.toISOString().slice(0, 10)
  const monthStr = todayStr.slice(0, 7)
  const yearStr = todayStr.slice(0, 4)

  return mutations.filter((m) => {
    const dt = new Date(new Date(m.occurred_at).getTime() + 7 * 3600 * 1000)
    if (Number.isNaN(dt.getTime())) return false
    const dayStr = dt.toISOString().slice(0, 10)
    if (period === 'today') return dayStr === todayStr
    if (period === 'this_month') return dayStr.slice(0, 7) === monthStr
    if (period === 'this_year') return dayStr.slice(0, 4) === yearStr
    return true
  })
}
