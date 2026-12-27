export type AppRole =
  | 'holding_admin'
  | 'finance'
  | 'marketing_sales'
  | 'unit_lead'
  | 'delivery_staff'
  | 'client'

export type AccountStatus = 'lead' | 'active' | 'paused' | 'churned'
export type ContractStatus = 'draft' | 'active' | 'expired' | 'terminated'
export type PriorityLevel = 'low' | 'medium' | 'high' | 'critical'
export type ServiceCategory = 'incident' | 'service_request' | 'update_service' | 'change_request'
export type TicketStatus =
  | 'open'
  | 'triaged'
  | 'in_progress'
  | 'waiting_client'
  | 'escalated_to_work'
  | 'resolved'
  | 'closed'
export type ExpenseCategory = 'license' | 'cloud' | 'hardware' | 'vendor' | 'other'
export type InvoiceStatus = 'draft' | 'sent' | 'partial' | 'paid' | 'void'

export type Account = {
  id: string
  code: string
  name: string
  industry: string
  status: AccountStatus
  billing_email: string
  portal_email?: string
  pic_name: string
  pic_phone: string
  owner_id?: string | null
  business_asset_id?: string | null
  notes: string
  created_at: string
}

export type ExternalBusinessAsset = {
  id: string
  ticker: string
  name: string
  ownership_pct: number
  profit_source: string
  status: string
}

export type SlaPolicy = {
  id: string
  name: string
  priority: PriorityLevel
  first_response_minutes: number
  resolution_minutes: number
  business_hours_only: boolean
}

export type IpOwnershipMode = 'client_full' | 'joint_revenue_share' | 'rinz_licensed'

export type ContractTerms = {
  scope_items?: string
  out_of_scope_policy?: string
  rinz_responsibilities?: string
  client_responsibilities?: string
  payment_terms?: string
  late_payment_policy?: string
  revenue_share_pct?: number
  revenue_share_basis?: 'gross_revenue' | 'net_profit'
  revenue_share_label?: string
  ip_ownership_mode?: IpOwnershipMode
  nda_duration_years?: number
  termination_notice_days?: number
  included_service_ids?: string[]
  full_markdown?: string
}

export type ContractComment = {
  id: string
  contract_id: string
  author_id?: string | null
  author_name: string
  author_role: string
  section_ref: string
  message: string
  proposed_field?: string
  proposed_value?: string
  status: 'open' | 'approved' | 'rejected'
  resolved_at?: string | null
  created_at: string
}

export type Contract = {
  id: string
  account_id: string
  contract_number: string
  title: string
  sla_policy_id: string | null
  status: ContractStatus
  start_date: string
  end_date: string
  monthly_ticket_quota: number
  tickets_used: number
  monthly_hour_quota: number
  hours_used: number
  monthly_retainer_idr: number
  overage_hourly_rate_idr: number
  client_signer_name?: string
  client_signature_url?: string
  client_signed_at?: string | null
  rinz_signer_name?: string
  rinz_signature_url?: string
  rinz_signed_at?: string | null
  delete_requested_by?: 'rinz' | 'client' | null
  delete_requested_at?: string | null
  delete_reason?: string | null
  custom_clauses?: string
  contract_terms?: ContractTerms | null
  accounts?: { name: string; code: string } | null
  sla_policies?: { name: string; first_response_minutes: number; resolution_minutes: number } | null
}

export type ServiceCatalogItem = {
  id: string
  code: string
  name: string
  description: string
  category: ServiceCategory
  default_priority: PriorityLevel
  default_sla_policy_id: string | null
  standard_rate_idr: number
  is_covered_by_retainer: boolean
  is_active: boolean
}

export type TicketAttachment = {
  url: string
  type: 'image' | 'video'
  name?: string
  size?: number
}

export type Ticket = {
  id: string
  ticket_number: string
  account_id: string
  contract_id: string | null
  service_id: string | null
  reported_by: string
  assigned_to: string | null
  division_id: string | null
  title: string
  description: string
  priority: PriorityLevel
  status: TicketStatus
  is_billable_oos: boolean
  response_due_at: string | null
  resolution_due_at: string | null
  first_responded_at: string | null
  resolved_at: string | null
  linked_mission_id: string | null
  attachments?: TicketAttachment[] | null
  created_at: string
  accounts?: { name: string; code: string } | null
  service_catalog?: { name: string; code: string; category: ServiceCategory } | null
  assignee?: { name: string } | null
  reporter?: { name: string } | null
}

export type TicketMessage = {
  id: string
  ticket_id: string
  sender_id: string
  content: string
  image_url?: string | null
  attachment_type?: 'image' | 'video' | null
  is_internal_note: boolean
  created_at: string
  employee_profiles?: { name: string; app_role?: AppRole } | null
}

export type WorkTimeLog = {
  id: string
  employee_id: string
  mission_id: string | null
  ticket_id: string | null
  account_id: string | null
  contract_id: string | null
  work_date: string
  hours: number
  is_billable: boolean
  hourly_cost_idr: number
  billable_rate_idr: number
  notes: string
  invoice_item_id: string | null
  created_at: string
  employee_profiles?: { name: string } | null
  accounts?: { name: string } | null
}

export type WorkExpense = {
  id: string
  employee_id: string
  mission_id: string | null
  ticket_id: string | null
  account_id: string | null
  category: ExpenseCategory
  description: string
  amount_idr: number
  is_billable: boolean
  invoice_item_id: string | null
  created_at: string
  employee_profiles?: { name: string } | null
  accounts?: { name: string } | null
}

export type InvoiceItem = {
  id: string
  invoice_id: string
  source_type: 'retainer' | 'ticket_oos' | 'timesheet' | 'expense' | 'manual'
  source_id: string | null
  description: string
  quantity: number
  unit_price_idr: number
  line_total_idr: number
}

export type InvoicePayment = {
  id: string
  invoice_id: string
  amount_idr: number
  payment_date: string
  reference_note: string
  bank_mutation_id: string | null
  created_at: string
}

export type Invoice = {
  id: string
  invoice_number: string
  account_id: string
  contract_id: string | null
  business_asset_id?: string | null
  status: InvoiceStatus
  issue_date: string
  due_date: string
  billing_period?: string
  payment_instructions?: string
  subtotal_idr: number
  tax_idr: number
  total_idr: number
  paid_amount_idr?: number
  notes: string
  paid_at: string | null
  bank_mutation_id: string | null
  created_at: string
  accounts?: { name: string; code: string; billing_email: string } | null
  business_assets?: { ticker: string; name: string; ownership_pct: number } | null
  invoice_items?: InvoiceItem[]
  invoice_payments?: InvoicePayment[]
}

export const APP_ROLE_LABELS: Record<AppRole, string> = {
  holding_admin: 'Holding Admin',
  finance: 'Finance',
  marketing_sales: 'Marketing & Sales',
  unit_lead: 'Unit Lead / PM',
  delivery_staff: 'Delivery Staff',
  client: 'Client Portal',
}


export type CompanyBankAccount = {
  id: string
  label: string
  bank_name: string
  account_number: string
  account_holder: string
  notes?: string
  is_default: boolean
  is_active: boolean
  created_at?: string
}
