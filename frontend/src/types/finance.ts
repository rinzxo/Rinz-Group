export type AssetStatus = 'active' | 'paused' | 'exited'

export type BusinessAsset = {
  id: string
  ticker: string
  name: string
  ownership_pct: number
  profit_source: string
  jago_pocket_keyword: string | null
  valuation_idr: number
  status: AssetStatus
  created_at: string
  updated_at: string
}

export type MutationDirection = 'IN' | 'OUT'
export type MutationSource = 'jago_pdf' | 'manual'

export type BankMutation = {
  id: string
  tx_hash: string | null
  source: MutationSource
  direction: MutationDirection
  amount_idr: number
  balance_after_idr: number | null
  pocket_name: string | null
  counterparty: string | null
  description: string
  business_asset_id: string | null
  occurred_at: string
  source_filename: string | null
  created_by: string | null
  created_at: string
  business_asset?: Pick<BusinessAsset, 'id' | 'ticker' | 'name' | 'ownership_pct'> | null
  creator?: { name: string } | null
}

export type ParsedJagoTransaction = {
  tx_hash: string
  occurred_at: string
  direction: MutationDirection
  amount_idr: number
  balance_after_idr: number | null
  pocket_name: string
  counterparty: string
  description: string
  business_asset_id: string | null
}

export type JagoPdfPreviewResponse = {
  pocket_name: string
  period: string
  parser_mode: 'regex' | 'gemini_fallback'
  filename: string
  transactions: ParsedJagoTransaction[]
  summary: {
    count: number
    total_in: number
    total_out: number
    net_idr: number
  }
}

export type AssetPerformance = {
  asset: BusinessAsset
  totalIn: number
  totalOut: number
  netProfit: number
  contributionPct: number
  thisMonthIn: number
  lastMonthIn: number
  monthlyDeltaPct: number | null
  txCount: number
}

export type FinancePeriod = 'today' | 'this_month' | 'this_year' | 'all_time'

export type DateFilterMode = 'month' | 'date_range' | 'year' | 'all_time'

export type DateFilterState = {
  mode: DateFilterMode
  month: string // YYYY-MM
  from: string  // YYYY-MM-DD
  to: string    // YYYY-MM-DD
  year: string  // YYYY
}

export type LiveFeedBucket = {
  tx_count: number
  gross_revenue_idr: number
  net_profit_idr: number
  rinz_share_idr: number
}

export type LiveFeedPayload = {
  ticker: string
  name: string
  ownership_pct: number
  profit_source: string
  currency: string
  all_time: LiveFeedBucket
  this_year?: LiveFeedBucket
  this_month: LiveFeedBucket
  last_month?: LiveFeedBucket
  today: LiveFeedBucket
  custom_range?: LiveFeedBucket
  updated_at: string
}

export type BusinessLiveFeed = {
  ticker: string
  name: string
  status: 'live' | 'unconfigured' | 'offline' | 'error'
  error?: string
  data?: LiveFeedPayload
}

export type EquityHolding = {
  id: string
  holder_name: string
  role_label: string
  share_pct: number
  share_units: number
  notes: string | null
  created_at: string
  updated_at: string
}

