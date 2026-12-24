import { Capacitor } from '@capacitor/core'
import type {
  AssetPerformance,
  BankMutation,
  BusinessAsset,
  BusinessLiveFeed,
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

export async function fetchBusinessLiveFeeds(): Promise<BusinessLiveFeed[]> {
  try {
    const response = await fetch(`${API_PREFIX}/finance/live-feeds`)
    if (!response.ok) return []
    const payload = await response.json()
    return Array.isArray(payload.feeds) ? payload.feeds : []
  } catch {
    return []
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
