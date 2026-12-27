import { supabase } from './supabase'
import type {
  Account,
  CompanyBankAccount,
  Contract,
  ContractComment,
  ContractTerms,
  ExpenseCategory,
  ExternalBusinessAsset,
  Invoice,
  PriorityLevel,
  ServiceCatalogItem,
  SlaPolicy,
  Ticket,
  TicketMessage,
  TicketStatus,
  WorkExpense,
  WorkTimeLog,
} from '../types/psa'

export async function fetchAccounts(): Promise<Account[]> {
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data || []) as Account[]
}

export async function createAccount(payload: {
  code: string
  name: string
  industry: string
  status: Account['status']
  billing_email: string
  portal_email?: string
  pic_name: string
  pic_phone: string
  business_asset_id?: string | null
  owner_id?: string | null
}): Promise<Account> {
  const { data, error } = await supabase
    .from('accounts')
    .insert([payload])
    .select('*')
    .single()
  if (error) throw error
  return data as Account
}

export async function updateAccount(
  id: string,
  payload: {
    code: string
    name: string
    industry: string
    status: Account['status']
    billing_email: string
    pic_name: string
    pic_phone: string
    business_asset_id?: string | null
  }
): Promise<Account> {
  const { data, error } = await supabase
    .from('accounts')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as Account
}

export async function provisionClientPortalAccount(params: {
  accountId: string
  displayEmail: string
  authEmail: string
  password: string
  clientName: string
}): Promise<{ user_id: string; portal_email: string; auth_email: string }> {
  const { data, error } = await supabase.rpc('provision_client_portal_account', {
    p_account_id: params.accountId,
    p_display_email: params.displayEmail,
    p_auth_email: params.authEmail,
    p_password: params.password,
    p_client_name: params.clientName,
  })
  if (error) throw error
  return data as { user_id: string; portal_email: string; auth_email: string }
}

export async function deleteClientAccount(accountId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_client_account', {
    p_account_id: accountId,
  })
  if (error) {
    // Fallback direct delete if RPC migration not yet run
    if (error.message.includes('does not exist') || error.code === '42883') {
      const { error: delErr } = await supabase.from('accounts').delete().eq('id', accountId)
      if (delErr) throw delErr
      return
    }
    throw error
  }
}

export async function fetchSlaPolicies(): Promise<SlaPolicy[]> {
  const { data, error } = await supabase
    .from('sla_policies')
    .select('*')
    .order('first_response_minutes', { ascending: true })
  if (error) throw error
  return (data || []) as SlaPolicy[]
}

export async function fetchContracts(): Promise<Contract[]> {
  const { data, error } = await supabase
    .from('contracts')
    .select('*, accounts(name, code), sla_policies(name, first_response_minutes, resolution_minutes)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data || []) as unknown as Contract[]
}

export async function createContract(payload: {
  account_id: string
  contract_number: string
  title: string
  sla_policy_id: string | null
  status: Contract['status']
  start_date: string
  end_date: string
  monthly_ticket_quota: number
  monthly_hour_quota: number
  monthly_retainer_idr: number
  overage_hourly_rate_idr: number
  custom_clauses?: string
  contract_terms?: ContractTerms
  created_by?: string | null
}): Promise<Contract> {
  const { data, error } = await supabase
    .from('contracts')
    .insert([payload])
    .select('*, accounts(name, code), sla_policies(name, first_response_minutes, resolution_minutes)')
    .single()
  if (error) throw error
  return data as unknown as Contract
}

export async function updateContract(
  contractId: string,
  payload: Partial<{
    account_id: string
    contract_number: string
    title: string
    sla_policy_id: string | null
    status: Contract['status']
    start_date: string
    end_date: string
    monthly_ticket_quota: number
    monthly_hour_quota: number
    monthly_retainer_idr: number
    overage_hourly_rate_idr: number
    custom_clauses: string
    contract_terms: ContractTerms
  }>
): Promise<Contract> {
  const { data, error } = await supabase
    .from('contracts')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', contractId)
    .select('*, accounts(name, code), sla_policies(name, first_response_minutes, resolution_minutes)')
    .single()
  if (error) throw error
  return data as unknown as Contract
}

export async function fetchContractComments(contractId: string): Promise<ContractComment[]> {
  const { data, error } = await supabase
    .from('contract_comments')
    .select('*')
    .eq('contract_id', contractId)
    .order('created_at', { ascending: true })
  if (error) {
    if (error.message.includes('does not exist') || error.code === '42P01') return []
    throw error
  }
  return (data || []) as ContractComment[]
}

export async function postContractComment(params: {
  contractId: string
  authorId: string | null
  authorName: string
  authorRole: string
  sectionRef: string
  message: string
  proposedField?: string
  proposedValue?: string
}): Promise<ContractComment> {
  const { data, error } = await supabase
    .from('contract_comments')
    .insert([
      {
        contract_id: params.contractId,
        author_id: params.authorId,
        author_name: params.authorName,
        author_role: params.authorRole,
        section_ref: params.sectionRef,
        message: params.message,
        proposed_field: params.proposedField || '',
        proposed_value: params.proposedValue || '',
      },
    ])
    .select('*')
    .single()
  if (error) throw error
  return data as ContractComment
}

export async function resolveContractRevision(
  commentId: string,
  decision: 'approved' | 'rejected'
): Promise<Contract> {
  const { data, error } = await supabase.rpc('resolve_contract_revision', {
    p_comment_id: commentId,
    p_decision: decision,
  })
  if (error) throw error
  return data as unknown as Contract
}

export async function signClientContract(params: {
  contractId: string
  signerName: string
  signatureData: string
}): Promise<Contract> {
  const { data, error } = await supabase.rpc('sign_client_contract', {
    p_contract_id: params.contractId,
    p_signer_name: params.signerName,
    p_signature_data: params.signatureData,
  })
  if (error) throw error
  return data as unknown as Contract
}

export async function signRinzContract(params: {
  contractId: string
  signerName: string
  signatureData: string
}): Promise<Contract> {
  const { data, error } = await supabase.rpc('sign_rinz_contract', {
    p_contract_id: params.contractId,
    p_signer_name: params.signerName,
    p_signature_data: params.signatureData,
  })
  if (error) throw error
  return data as unknown as Contract
}

export async function requestContractDeletion(contractId: string, reason = ''): Promise<Contract> {
  const { data, error } = await supabase.rpc('request_contract_deletion', {
    p_contract_id: contractId,
    p_reason: reason,
  })
  if (error) throw error
  return data as unknown as Contract
}

export async function cancelContractDeletionRequest(contractId: string): Promise<Contract> {
  const { data, error } = await supabase.rpc('cancel_contract_deletion_request', {
    p_contract_id: contractId,
  })
  if (error) throw error
  return data as unknown as Contract
}

export async function confirmContractDeletion(contractId: string): Promise<{ deleted: boolean; id: string }> {
  const { data, error } = await supabase.rpc('confirm_contract_deletion', {
    p_contract_id: contractId,
  })
  if (error) throw error
  return data as { deleted: boolean; id: string }
}

export async function fetchServiceCatalog(): Promise<ServiceCatalogItem[]> {
  const { data, error } = await supabase
    .from('service_catalog')
    .select('*')
    .order('code', { ascending: true })
  if (error) throw error
  return (data || []) as ServiceCatalogItem[]
}

export async function saveServiceCatalogItem(
  payload: {
    code: string
    name: string
    description: string
    category: ServiceCatalogItem['category']
    default_priority: ServiceCatalogItem['default_priority']
    standard_rate_idr: number
    is_covered_by_retainer: boolean
    is_active: boolean
  },
  id?: string
): Promise<ServiceCatalogItem> {
  if (id) {
    const { data, error } = await supabase
      .from('service_catalog')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single()
    if (error) throw error
    return data as ServiceCatalogItem
  }
  const { data, error } = await supabase
    .from('service_catalog')
    .insert([payload])
    .select('*')
    .single()
  if (error) throw error
  return data as ServiceCatalogItem
}

export async function deleteServiceCatalogItem(id: string): Promise<void> {
  const { error } = await supabase.from('service_catalog').delete().eq('id', id)
  if (error) throw error
}

export async function fetchTickets(): Promise<Ticket[]> {
  const { data, error } = await supabase
    .from('tickets')
    .select(
      '*, accounts(name, code), service_catalog(name, code, category), assignee:employee_profiles!tickets_assigned_to_fkey(name), reporter:employee_profiles!tickets_reported_by_fkey(name)'
    )
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data || []) as unknown as Ticket[]
}

export async function fetchTicketById(id: string): Promise<Ticket | null> {
  const { data, error } = await supabase
    .from('tickets')
    .select(
      '*, accounts(name, code), service_catalog(name, code, category), assignee:employee_profiles!tickets_assigned_to_fkey(name), reporter:employee_profiles!tickets_reported_by_fkey(name)'
    )
    .eq('id', id)
    .single()
  if (error) throw error
  return data as unknown as Ticket
}

export async function createValidatedTicket(params: {
  accountId: string
  serviceId: string | null
  title: string
  description: string
  priority?: PriorityLevel | null
  divisionId?: string | null
  allowOosWithoutContract?: boolean
  attachments?: import('../types/psa').TicketAttachment[]
}): Promise<Ticket> {
  const { data, error } = await supabase.rpc('create_validated_ticket', {
    p_account_id: params.accountId,
    p_service_id: params.serviceId,
    p_title: params.title,
    p_description: params.description,
    p_priority: params.priority || null,
    p_division_id: params.divisionId || null,
    p_allow_oos_without_contract: params.allowOosWithoutContract ?? false,
  })
  if (error) throw error
  const created = data as Ticket
  if (params.attachments && params.attachments.length > 0) {
    const { data: updated, error: attErr } = await supabase.rpc('set_ticket_attachments', {
      p_ticket_id: created.id,
      p_attachments: params.attachments,
    })
    if (attErr) throw attErr
    return updated as Ticket
  }
  return created
}

export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
  assignedTo?: string | null
): Promise<void> {
  const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
  if (assignedTo !== undefined) patch.assigned_to = assignedTo
  const { error } = await supabase.from('tickets').update(patch).eq('id', ticketId)
  if (error) throw error
}

export async function convertTicketToMission(
  ticketId: string,
  estimatedHours = 4
): Promise<string> {
  const { data, error } = await supabase.rpc('convert_ticket_to_mission', {
    p_ticket_id: ticketId,
    p_estimated_hours: estimatedHours,
  })
  if (error) throw error
  return data as string
}

export async function resolveTicketAndSync(ticketId: string): Promise<{
  already_resolved: boolean
  hours_logged?: number
  invoice_id?: string | null
  billed_amount_idr?: number
}> {
  const { data, error } = await supabase.rpc('resolve_ticket_and_sync', {
    p_ticket_id: ticketId,
  })
  if (error) throw error
  return data as {
    already_resolved: boolean
    hours_logged?: number
    invoice_id?: string | null
    billed_amount_idr?: number
  }
}

export async function fetchTicketMessages(ticketId: string): Promise<TicketMessage[]> {
  const { data, error } = await supabase
    .from('ticket_messages')
    .select('*, employee_profiles(name, app_role)')
    .eq('ticket_id', ticketId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data || []) as unknown as TicketMessage[]
}

export async function sendTicketMessage(params: {
  ticketId: string
  senderId: string
  content: string
  isInternalNote: boolean
  imageUrl?: string | null
  attachmentType?: 'image' | 'video' | null
}): Promise<void> {
  const { error } = await supabase.from('ticket_messages').insert([
    {
      ticket_id: params.ticketId,
      sender_id: params.senderId,
      content: params.content,
      image_url: params.imageUrl || null,
      attachment_type: params.attachmentType || null,
      is_internal_note: params.isInternalNote,
    },
  ])
  if (error) throw error
}

export async function fetchWorkTimeLogs(filters?: {
  missionId?: string
  ticketId?: string
}): Promise<WorkTimeLog[]> {
  let query = supabase
    .from('work_time_logs')
    .select('*, employee_profiles(name), accounts(name)')
    .order('work_date', { ascending: false })
  if (filters?.missionId) query = query.eq('mission_id', filters.missionId)
  if (filters?.ticketId) query = query.eq('ticket_id', filters.ticketId)
  const { data, error } = await query
  if (error) throw error
  return (data || []) as unknown as WorkTimeLog[]
}

export async function logWorkTime(payload: {
  employee_id: string
  mission_id?: string | null
  ticket_id?: string | null
  account_id?: string | null
  contract_id?: string | null
  hours: number
  is_billable: boolean
  hourly_cost_idr?: number
  billable_rate_idr?: number
  notes: string
}): Promise<void> {
  const { error } = await supabase.from('work_time_logs').insert([payload])
  if (error) throw error
}

export async function fetchWorkExpenses(filters?: {
  missionId?: string
  ticketId?: string
}): Promise<WorkExpense[]> {
  let query = supabase
    .from('work_expenses')
    .select('*, employee_profiles(name), accounts(name)')
    .order('created_at', { ascending: false })
  if (filters?.missionId) query = query.eq('mission_id', filters.missionId)
  if (filters?.ticketId) query = query.eq('ticket_id', filters.ticketId)
  const { data, error } = await query
  if (error) throw error
  return (data || []) as unknown as WorkExpense[]
}

export async function logWorkExpense(payload: {
  employee_id: string
  mission_id?: string | null
  ticket_id?: string | null
  account_id?: string | null
  category: ExpenseCategory
  description: string
  amount_idr: number
  is_billable: boolean
}): Promise<void> {
  const { error } = await supabase.from('work_expenses').insert([payload])
  if (error) throw error
}

export async function fetchInvoices(): Promise<Invoice[]> {
  const { data, error } = await supabase
    .from('invoices')
    .select(
      '*, accounts(name, code, billing_email), business_assets(ticker, name, ownership_pct), invoice_items(*), invoice_payments(*)'
    )
    .order('created_at', { ascending: false })
  if (error) {
    // Fallback jika fase 4 belum dijalankan di Supabase
    const fallback = await supabase
      .from('invoices')
      .select('*, accounts(name, code, billing_email), invoice_items(*)')
      .order('created_at', { ascending: false })
    if (fallback.error) throw fallback.error
    return (fallback.data || []) as unknown as Invoice[]
  }
  return (data || []) as unknown as Invoice[]
}

export async function fetchExternalBusinessAssets(): Promise<ExternalBusinessAsset[]> {
  const { data, error } = await supabase
    .from('business_assets')
    .select('id, ticker, name, ownership_pct, profit_source, status')
    .eq('status', 'active')
    .order('name', { ascending: true })
  if (error) return []
  return (data || []) as ExternalBusinessAsset[]
}

export async function createManualInvoice(params: {
  accountId: string
  businessAssetId?: string | null
  billingPeriod: string
  dueDate: string
  paymentInstructions: string
  description: string
  amountIdr: number
  sourceType: 'retainer' | 'manual'
  createdBy?: string | null
}): Promise<Invoice> {
  const now = new Date()
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  const suffix = Math.random().toString(36).substring(2, 7).toUpperCase()
  const invoiceNumber = `INV-${ym}-${suffix}`

  const { data: inv, error: invErr } = await supabase
    .from('invoices')
    .insert([
      {
        invoice_number: invoiceNumber,
        account_id: params.accountId,
        business_asset_id: params.businessAssetId || null,
        status: 'sent',
        due_date: params.dueDate,
        billing_period: params.billingPeriod,
        payment_instructions: params.paymentInstructions,
        subtotal_idr: params.amountIdr,
        tax_idr: 0,
        total_idr: params.amountIdr,
        paid_amount_idr: 0,
        created_by: params.createdBy || null,
      },
    ])
    .select('*')
    .single()

  if (invErr) throw invErr

  const { error: itemErr } = await supabase.from('invoice_items').insert([
    {
      invoice_id: inv.id,
      source_type: params.sourceType,
      description: params.description,
      quantity: 1,
      unit_price_idr: params.amountIdr,
      line_total_idr: params.amountIdr,
    },
  ])
  if (itemErr) throw itemErr

  return inv as Invoice
}

export async function fetchCanManageBilling(): Promise<boolean> {
  const { data, error } = await supabase.rpc('can_manage_billing')
  if (error) return false
  return Boolean(data)
}

export async function recordInvoicePayment(params: {
  invoiceId: string
  amountIdr: number
  referenceNote: string
  syncBankMutation: boolean
}): Promise<{ paid_amount_idr: number; status: string; bank_mutation_id: string | null }> {
  const { data, error } = await supabase.rpc('record_invoice_payment', {
    p_invoice_id: params.invoiceId,
    p_amount_idr: params.amountIdr,
    p_reference_note: params.referenceNote,
    p_sync_bank_mutation: params.syncBankMutation,
  })
  if (error) throw error
  return data as { paid_amount_idr: number; status: string; bank_mutation_id: string | null }
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: 'draft' | 'sent' | 'void'
): Promise<void> {
  const { error } = await supabase
    .from('invoices')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', invoiceId)
  if (error) throw error
}

export async function markInvoicePaid(invoiceId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('mark_invoice_paid', {
    p_invoice_id: invoiceId,
  })
  if (error) throw error
  return (data as string | null) ?? null
}

// ---------- COMPANY BANK ACCOUNTS (LOCKED TO MAJORITY DIRECTOR > 51%) ----------

export async function fetchIsMajorityDirector(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_majority_director')
  if (error) return false
  return Boolean(data)
}

export async function fetchCompanyBankAccounts(): Promise<CompanyBankAccount[]> {
  const { data, error } = await supabase
    .from('company_bank_accounts')
    .select('*')
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true })
  if (error) {
    if (error.message.includes('does not exist') || error.code === '42P01') return []
    throw error
  }
  return (data || []) as CompanyBankAccount[]
}

export async function saveCompanyBankAccount(
  payload: Omit<CompanyBankAccount, 'id' | 'created_at'>,
  id?: string
): Promise<CompanyBankAccount> {
  if (id) {
    const { data, error } = await supabase
      .from('company_bank_accounts')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as CompanyBankAccount
  }
  const { data, error } = await supabase
    .from('company_bank_accounts')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return data as CompanyBankAccount
}

export async function setDefaultCompanyBank(accountId: string): Promise<void> {
  const { error } = await supabase.rpc('set_default_company_bank', {
    p_account_id: accountId,
  })
  if (error) throw error
}

export async function deleteCompanyBankAccount(accountId: string): Promise<void> {
  const { error } = await supabase
    .from('company_bank_accounts')
    .delete()
    .eq('id', accountId)
  if (error) throw error
}
