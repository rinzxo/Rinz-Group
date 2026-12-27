import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Check, Copy, FileArrowUp, FileText, Key, MagnifyingGlass, PencilSimple, Plus, Trash, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { ContractDocumentView, DEFAULT_CONTRACT_TERMS } from '../../components/ContractDocumentView'
import { PaginationBar } from '../../components/PaginationBar'
import {
  createAccount,
  createContract,
  deleteClientAccount,
  deleteServiceCatalogItem,
  fetchAccounts,
  fetchContracts,
  fetchExternalBusinessAssets,
  fetchServiceCatalog,
  fetchSlaPolicies,
  provisionClientPortalAccount,
  saveServiceCatalogItem,
  updateAccount,
  updateContract,
} from '../../services/psa'
import { formatIDR } from '../../services/finance'
import type {
  Account,
  Contract,
  ExternalBusinessAsset,
  IpOwnershipMode,
  PriorityLevel,
  ServiceCatalogItem,
  ServiceCategory,
  SlaPolicy,
} from '../../types/psa'

type CrmTab = 'accounts' | 'contracts' | 'catalog'

function slugifyClientHandle(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/\b(pt|cv|ud|tbk|ltd|inc|corp|group)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim()
  return (cleaned || 'klien').slice(0, 24)
}

function generateClientPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  let out = 'Rinz-'
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

const EMPTY_CATALOG_FORM = {
  code: '',
  name: '',
  description: '',
  category: 'service_request' as ServiceCategory,
  default_priority: 'medium' as PriorityLevel,
  standard_rate_idr: 0,
  is_covered_by_retainer: true,
  is_active: true,
}

export function CrmPage() {
  const { profile } = useMember()
  const { showAlert, showConfirm } = useUI()

  const [tab, setTab] = useState<CrmTab>('accounts')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const CRM_PAGE_SIZE = 6
  const [accounts, setAccounts] = useState<Account[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [slas, setSlas] = useState<SlaPolicy[]>([])
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([])
  const [externalAssets, setExternalAssets] = useState<ExternalBusinessAsset[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Add / Edit client modal + auto-generated @client.rinzgroup credentials
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false)
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null)
  const [portalHandleTouched, setPortalHandleTouched] = useState(false)
  const [accForm, setAccForm] = useState({
    code: '',
    name: '',
    industry: '',
    status: 'active' as Account['status'],
    billing_email: '',
    pic_name: '',
    pic_phone: '',
    business_asset_id: '',
    create_portal_login: true,
    portal_handle: '',
    portal_password: generateClientPassword(),
  })
  const [createdCreds, setCreatedCreds] = useState<{
    clientName: string
    portalEmail: string
    password: string
    portalUrl: string
  } | null>(null)
  const [copiedCreds, setCopiedCreds] = useState(false)

  // Contract modal & A4 viewer
  const [isContractModalOpen, setIsContractModalOpen] = useState(false)
  const [editingContractId, setEditingContractId] = useState<string | null>(null)
  const [viewingContract, setViewingContract] = useState<Contract | null>(null)
  const [isLearningDocx, setIsLearningDocx] = useState(false)
  const [conForm, setConForm] = useState({
    account_id: '',
    contract_number: '',
    title: '',
    sla_policy_id: '',
    status: 'active' as Contract['status'],
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    monthly_ticket_quota: 15,
    monthly_hour_quota: 25,
    monthly_retainer_idr: 5000000,
    overage_hourly_rate_idr: 250000,
    custom_clauses: '',
    scope_items: DEFAULT_CONTRACT_TERMS.scope_items,
    out_of_scope_policy: DEFAULT_CONTRACT_TERMS.out_of_scope_policy,
    rinz_responsibilities: DEFAULT_CONTRACT_TERMS.rinz_responsibilities,
    client_responsibilities: DEFAULT_CONTRACT_TERMS.client_responsibilities,
    payment_terms: DEFAULT_CONTRACT_TERMS.payment_terms,
    late_payment_policy: DEFAULT_CONTRACT_TERMS.late_payment_policy,
    revenue_share_pct: 0,
    revenue_share_basis: 'gross_revenue' as 'gross_revenue' | 'net_profit',
    ip_ownership_mode: DEFAULT_CONTRACT_TERMS.ip_ownership_mode as IpOwnershipMode,
    nda_duration_years: DEFAULT_CONTRACT_TERMS.nda_duration_years,
    termination_notice_days: DEFAULT_CONTRACT_TERMS.termination_notice_days,
    included_service_ids: [] as string[],
    full_markdown: '',
  })

  // Service catalog add/edit modal
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false)
  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null)
  const [catForm, setCatForm] = useState(EMPTY_CATALOG_FORM)

  const [isSaving, setIsSaving] = useState(false)

  const canManageCrm =
    !!profile &&
    (profile.appRole === 'holding_admin' ||
      profile.appRole === 'marketing_sales' ||
      (profile.sharePct ?? 0) > 51)

  const canManageContracts = canManageCrm || profile?.appRole === 'finance'

  useEffect(() => {
    void loadAll()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAccountModalOpen(false)
        setIsContractModalOpen(false)
        setIsCatalogModalOpen(false)
        setCreatedCreds(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const loadAll = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [accs, cons, slaList, svcList, extAssets] = await Promise.all([
        fetchAccounts(),
        fetchContracts(),
        fetchSlaPolicies(),
        fetchServiceCatalog(),
        fetchExternalBusinessAssets(),
      ])
      setAccounts(accs)
      setContracts(cons)
      setSlas(slaList)
      setCatalog(svcList)
      setExternalAssets(extAssets)
      if (!conForm.account_id && accs.length > 0) {
        setConForm((prev) => ({ ...prev, account_id: accs[0].id }))
      }
      if (!conForm.sla_policy_id && slaList.length > 0) {
        setConForm((prev) => ({ ...prev, sla_policy_id: slaList[0].id }))
      }
    } catch (err: any) {
      setLoadError(
        err?.message?.includes('does not exist')
          ? 'Tabel PSA belum dibuat di Supabase. Jalankan supabase_psa_phase1_core.sql terlebih dahulu.'
          : err?.message || 'Gagal memuat data CRM.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  const openNewAccountModal = () => {
    setEditingAccountId(null)
    setPortalHandleTouched(false)
    setAccForm({
      code: '',
      name: '',
      industry: '',
      status: 'active',
      billing_email: '',
      pic_name: '',
      pic_phone: '',
      business_asset_id: '',
      create_portal_login: true,
      portal_handle: '',
      portal_password: generateClientPassword(),
    })
    setIsAccountModalOpen(true)
  }

  const openEditAccountModal = (acc: Account) => {
    setEditingAccountId(acc.id)
    setPortalHandleTouched(true)
    const existingHandle = acc.portal_email
      ? acc.portal_email.replace(/@client\.rinzgroup(\.id)?$/i, '')
      : slugifyClientHandle(acc.name)
    setAccForm({
      code: acc.code,
      name: acc.name,
      industry: acc.industry || '',
      status: acc.status,
      billing_email: acc.billing_email || '',
      pic_name: acc.pic_name || '',
      pic_phone: acc.pic_phone || '',
      business_asset_id: acc.business_asset_id || '',
      create_portal_login: true,
      portal_handle: existingHandle,
      portal_password: '',
    })
    setIsAccountModalOpen(true)
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accForm.name.trim() || !accForm.code.trim()) return
    const handle = slugifyClientHandle(accForm.portal_handle || accForm.name)
    const displayEmail = `${handle}@client.rinzgroup`
    const authEmail = `${handle}@client.rinzgroup.id`
    const trimmedPw = accForm.portal_password.trim()

    if (accForm.create_portal_login && !editingAccountId && trimmedPw.length < 6) {
      await showAlert('Password login portal klien minimal 6 karakter.', 'Validasi')
      return
    }
    if (accForm.create_portal_login && editingAccountId && trimmedPw.length > 0 && trimmedPw.length < 6) {
      await showAlert('Password baru minimal 6 karakter (atau kosongkan jika tidak ingin ubah password).', 'Validasi')
      return
    }

    setIsSaving(true)
    try {
      let savedAcc: Account
      if (editingAccountId) {
        savedAcc = await updateAccount(editingAccountId, {
          code: accForm.code.trim().toUpperCase(),
          name: accForm.name.trim(),
          industry: accForm.industry.trim(),
          status: accForm.status,
          billing_email: accForm.billing_email.trim(),
          pic_name: accForm.pic_name.trim(),
          pic_phone: accForm.pic_phone.trim(),
          business_asset_id: accForm.business_asset_id || null,
        })
      } else {
        savedAcc = await createAccount({
          code: accForm.code.trim().toUpperCase(),
          name: accForm.name.trim(),
          industry: accForm.industry.trim(),
          status: accForm.status,
          billing_email: accForm.billing_email.trim(),
          pic_name: accForm.pic_name.trim(),
          pic_phone: accForm.pic_phone.trim(),
          business_asset_id: accForm.business_asset_id || null,
          owner_id: profile?.id || null,
        })
      }

      let finalAccount: Account = savedAcc
      if (accForm.create_portal_login) {
        try {
          await provisionClientPortalAccount({
            accountId: savedAcc.id,
            displayEmail,
            authEmail,
            password: trimmedPw,
            clientName: accForm.name.trim(),
          })
          finalAccount = { ...savedAcc, portal_email: displayEmail }
          if (!editingAccountId || trimmedPw.length >= 6) {
            const portalUrl = `${window.location.origin}/portal/login`
            setCopiedCreds(false)
            setCreatedCreds({
              clientName: accForm.name.trim(),
              portalEmail: displayEmail,
              password: trimmedPw || '(tidak berubah)',
              portalUrl,
            })
          }
        } catch (provErr: any) {
          await showAlert(
            `Data klien "${savedAcc.name}" tersimpan, namun sinkronisasi akun portal gagal: ${provErr.message}. Pastikan supabase_crm_client_portal.sql terbaru sudah dijalankan di Supabase.`,
            'Perhatian Portal Klien'
          )
        }
      }

      setAccounts((prev) =>
        editingAccountId
          ? prev.map((a) => (a.id === finalAccount.id ? finalAccount : a))
          : [finalAccount, ...prev]
      )
      setIsAccountModalOpen(false)
    } catch (err: any) {
      await showAlert('Gagal menyimpan klien: ' + err.message, 'Error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteAccount = async (acc: Account) => {
    const ok = await showConfirm(
      `Hapus klien "${acc.name}" (${acc.code}) beserta akun login portal kliennya? Data kontrak terkait juga akan terhapus.`,
      'Hapus Klien'
    )
    if (!ok) return
    try {
      await deleteClientAccount(acc.id)
      setAccounts((prev) => prev.filter((a) => a.id !== acc.id))
      setContracts((prev) => prev.filter((c) => c.account_id !== acc.id))
    } catch (err: any) {
      await showAlert('Gagal menghapus klien: ' + err.message, 'Error')
    }
  }

  const handleCopyCredentials = async () => {
    if (!createdCreds) return
    const text = `Akses Client Portal Rinz Group (${createdCreds.clientName})\nURL: ${createdCreds.portalUrl}\nEmail Login: ${createdCreds.portalEmail}\nPassword: ${createdCreds.password}`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedCreds(true)
      setTimeout(() => setCopiedCreds(false), 2000)
    } catch {
      await showAlert('Gagal menyalin otomatis. Silakan salin manual dari kotak kredensial.', 'Info')
    }
  }

  const openNewContractModal = () => {
    setEditingContractId(null)
    const firstAcc = accounts[0]
    const linked = firstAcc?.business_asset_id ? externalAssets.find((a) => a.id === firstAcc.business_asset_id) : undefined
    setConForm({
      account_id: firstAcc?.id || '',
      contract_number: '',
      title: '',
      sla_policy_id: slas[0]?.id || '',
      status: 'active',
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      monthly_ticket_quota: 15,
      monthly_hour_quota: 25,
      monthly_retainer_idr: 0,
      overage_hourly_rate_idr: 250000,
      custom_clauses: '',
      scope_items: DEFAULT_CONTRACT_TERMS.scope_items,
      out_of_scope_policy: DEFAULT_CONTRACT_TERMS.out_of_scope_policy,
      rinz_responsibilities: DEFAULT_CONTRACT_TERMS.rinz_responsibilities,
      client_responsibilities: DEFAULT_CONTRACT_TERMS.client_responsibilities,
      payment_terms: DEFAULT_CONTRACT_TERMS.payment_terms,
      late_payment_policy: DEFAULT_CONTRACT_TERMS.late_payment_policy,
      revenue_share_pct: linked ? Number(linked.ownership_pct || 0) : 0,
      revenue_share_basis: 'gross_revenue',
      ip_ownership_mode: linked ? 'joint_revenue_share' : DEFAULT_CONTRACT_TERMS.ip_ownership_mode,
      nda_duration_years: DEFAULT_CONTRACT_TERMS.nda_duration_years,
      termination_notice_days: DEFAULT_CONTRACT_TERMS.termination_notice_days,
      included_service_ids: catalog.filter((s) => s.is_active).map((s) => s.id),
      full_markdown: '',
    })
    setIsContractModalOpen(true)
  }

  const openEditContractModal = (c: Contract) => {
    if (c.client_signed_at) {
      void showAlert('Kontrak ini sudah ditandatangani klien dan terkunci otomatis.', 'Terkunci')
      return
    }
    const t = { ...DEFAULT_CONTRACT_TERMS, ...(c.contract_terms || {}) }
    const acc = accounts.find((a) => a.id === c.account_id)
    const linked = acc?.business_asset_id ? externalAssets.find((a) => a.id === acc.business_asset_id) : undefined
    setEditingContractId(c.id)
    setConForm({
      account_id: c.account_id,
      contract_number: c.contract_number,
      title: c.title,
      sla_policy_id: c.sla_policy_id || '',
      status: c.status,
      start_date: c.start_date,
      end_date: c.end_date,
      monthly_ticket_quota: c.monthly_ticket_quota,
      monthly_hour_quota: Number(c.monthly_hour_quota),
      monthly_retainer_idr: Number(c.monthly_retainer_idr),
      overage_hourly_rate_idr: Number(c.overage_hourly_rate_idr),
      custom_clauses: c.custom_clauses || '',
      scope_items: t.scope_items,
      out_of_scope_policy: t.out_of_scope_policy,
      rinz_responsibilities: t.rinz_responsibilities,
      client_responsibilities: t.client_responsibilities,
      payment_terms: t.payment_terms,
      late_payment_policy: t.late_payment_policy,
      revenue_share_pct: Number(t.revenue_share_pct || linked?.ownership_pct || 0),
      revenue_share_basis: t.revenue_share_basis || 'gross_revenue',
      ip_ownership_mode: t.ip_ownership_mode,
      nda_duration_years: Number(t.nda_duration_years || 2),
      termination_notice_days: Number(t.termination_notice_days || 30),
      included_service_ids:
        Array.isArray(c.contract_terms?.included_service_ids) && c.contract_terms.included_service_ids.length > 0
          ? c.contract_terms.included_service_ids
          : catalog.filter((s) => s.is_active).map((s) => s.id),
      full_markdown: c.contract_terms?.full_markdown || '',
    })
    setIsContractModalOpen(true)
  }

  const handleLearnContractDocx = async (file: File | null) => {
    if (!file) return
    setIsLearningDocx(true)
    try {
      const isLocalHost =
        typeof window !== 'undefined' &&
        !Capacitor.isNativePlatform() &&
        (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
      const defaultApi = isLocalHost ? 'http://localhost:4000/api' : 'https://api.rinzgroup.biz.id/api'
      const rawApi = (import.meta.env.VITE_API_BASE_URL || defaultApi).replace(/\/$/, '')
      const endpoint = rawApi.endsWith('/api')
        ? `${rawApi}/crm/learn-contract-template`
        : `${rawApi}/api/crm/learn-contract-template`

      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch(endpoint, { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || data.message || `HTTP ${res.status}`)

      const t = data.terms || {}
      const m = data.metadata || {}
      setConForm((prev) => ({
        ...prev,
        contract_number: m.contract_number || prev.contract_number,
        title: m.title || prev.title,
        start_date: m.start_date || prev.start_date,
        end_date: m.end_date || prev.end_date,
        monthly_ticket_quota: m.monthly_ticket_quota !== null && m.monthly_ticket_quota !== undefined ? Number(m.monthly_ticket_quota) : prev.monthly_ticket_quota,
        monthly_hour_quota: m.monthly_hour_quota !== null && m.monthly_hour_quota !== undefined ? Number(m.monthly_hour_quota) : prev.monthly_hour_quota,
        monthly_retainer_idr: m.monthly_retainer_idr !== null && m.monthly_retainer_idr !== undefined ? Number(m.monthly_retainer_idr) : prev.monthly_retainer_idr,
        overage_hourly_rate_idr: m.overage_hourly_rate_idr !== null && m.overage_hourly_rate_idr !== undefined ? Number(m.overage_hourly_rate_idr) : prev.overage_hourly_rate_idr,
        scope_items: t.scope_items || prev.scope_items,
        out_of_scope_policy: t.out_of_scope_policy || prev.out_of_scope_policy,
        rinz_responsibilities: t.rinz_responsibilities || prev.rinz_responsibilities,
        client_responsibilities: t.client_responsibilities || prev.client_responsibilities,
        payment_terms: t.payment_terms || prev.payment_terms,
        late_payment_policy: t.late_payment_policy || prev.late_payment_policy,
        revenue_share_pct: Number(t.revenue_share_pct) > 0 ? Number(t.revenue_share_pct) : prev.revenue_share_pct,
        revenue_share_basis: t.revenue_share_basis || prev.revenue_share_basis,
        ip_ownership_mode: t.ip_ownership_mode || prev.ip_ownership_mode,
        nda_duration_years: Number(t.nda_duration_years || prev.nda_duration_years),
        termination_notice_days: Number(t.termination_notice_days || prev.termination_notice_days),
        custom_clauses: data.custom_clauses || prev.custom_clauses,
        full_markdown: t.full_markdown || prev.full_markdown,
      }))
      await showAlert(
        data.summary || 'Template berhasil dipelajari AI dan seluruh pasal kontrak telah diisi otomatis.',
        'Template Dipelajari'
      )
    } catch (err: any) {
      await showAlert('Gagal mempelajari template: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsLearningDocx(false)
    }
  }

  const handleSaveContract = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!conForm.account_id || !conForm.contract_number.trim() || !conForm.title.trim()) return
    setIsSaving(true)
    const selAcc = accounts.find((a) => a.id === conForm.account_id)
    const selAsset = selAcc?.business_asset_id ? externalAssets.find((a) => a.id === selAcc.business_asset_id) : undefined
    const contractTerms = {
      scope_items: conForm.scope_items.trim(),
      out_of_scope_policy: conForm.out_of_scope_policy.trim(),
      rinz_responsibilities: conForm.rinz_responsibilities.trim(),
      client_responsibilities: conForm.client_responsibilities.trim(),
      payment_terms: conForm.payment_terms.trim(),
      late_payment_policy: conForm.late_payment_policy.trim(),
      revenue_share_pct: Math.min(100, Math.max(0, Number(conForm.revenue_share_pct) || 0)),
      revenue_share_basis: conForm.revenue_share_basis,
      revenue_share_label: selAsset?.name || selAcc?.name || '',
      ip_ownership_mode: conForm.ip_ownership_mode,
      nda_duration_years: Math.max(1, Number(conForm.nda_duration_years) || 2),
      termination_notice_days: Math.max(7, Number(conForm.termination_notice_days) || 30),
      included_service_ids: conForm.included_service_ids,
      full_markdown: conForm.full_markdown.trim(),
    }
    try {
      if (editingContractId) {
        const updated = await updateContract(editingContractId, {
          account_id: conForm.account_id,
          contract_number: conForm.contract_number.trim().toUpperCase(),
          title: conForm.title.trim(),
          sla_policy_id: conForm.sla_policy_id || null,
          status: conForm.status,
          start_date: conForm.start_date,
          end_date: conForm.end_date,
          monthly_ticket_quota: conForm.monthly_ticket_quota,
          monthly_hour_quota: conForm.monthly_hour_quota,
          monthly_retainer_idr: conForm.monthly_retainer_idr,
          overage_hourly_rate_idr: conForm.overage_hourly_rate_idr,
          custom_clauses: conForm.custom_clauses.trim(),
          contract_terms: contractTerms,
        })
        setContracts((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
      } else {
        const created = await createContract({
          account_id: conForm.account_id,
          contract_number: conForm.contract_number.trim().toUpperCase(),
          title: conForm.title.trim(),
          sla_policy_id: conForm.sla_policy_id || null,
          status: conForm.status,
          start_date: conForm.start_date,
          end_date: conForm.end_date,
          monthly_ticket_quota: conForm.monthly_ticket_quota,
          monthly_hour_quota: conForm.monthly_hour_quota,
          monthly_retainer_idr: conForm.monthly_retainer_idr,
          overage_hourly_rate_idr: conForm.overage_hourly_rate_idr,
          custom_clauses: conForm.custom_clauses.trim(),
          contract_terms: contractTerms,
          created_by: profile?.id || null,
        })
        setContracts((prev) => [created, ...prev])
      }
      setIsContractModalOpen(false)
    } catch (err: any) {
      await showAlert('Gagal menyimpan kontrak: ' + err.message, 'Error')
    } finally {
      setIsSaving(false)
    }
  }

  const openNewCatalogModal = () => {
    setEditingCatalogId(null)
    setCatForm(EMPTY_CATALOG_FORM)
    setIsCatalogModalOpen(true)
  }

  const openEditCatalogModal = (svc: ServiceCatalogItem) => {
    setEditingCatalogId(svc.id)
    setCatForm({
      code: svc.code,
      name: svc.name,
      description: svc.description || '',
      category: svc.category,
      default_priority: svc.default_priority,
      standard_rate_idr: Number(svc.standard_rate_idr || 0),
      is_covered_by_retainer: svc.is_covered_by_retainer,
      is_active: svc.is_active,
    })
    setIsCatalogModalOpen(true)
  }

  const handleSaveCatalog = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catForm.code.trim() || !catForm.name.trim()) return
    setIsSaving(true)
    try {
      const saved = await saveServiceCatalogItem(
        {
          code: catForm.code.trim().toUpperCase(),
          name: catForm.name.trim(),
          description: catForm.description.trim(),
          category: catForm.category,
          default_priority: catForm.default_priority,
          standard_rate_idr: Math.max(0, Number(catForm.standard_rate_idr) || 0),
          is_covered_by_retainer: catForm.is_covered_by_retainer,
          is_active: catForm.is_active,
        },
        editingCatalogId || undefined
      )
      setCatalog((prev) =>
        editingCatalogId ? prev.map((c) => (c.id === saved.id ? saved : c)) : [...prev, saved]
      )
      setIsCatalogModalOpen(false)
    } catch (err: any) {
      await showAlert('Gagal menyimpan layanan katalog: ' + err.message, 'Error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteCatalog = async (svc: ServiceCatalogItem) => {
    const ok = await showConfirm(`Hapus layanan "${svc.name}" (${svc.code}) dari Service Catalog?`, 'Hapus Layanan')
    if (!ok) return
    try {
      await deleteServiceCatalogItem(svc.id)
      setCatalog((prev) => prev.filter((c) => c.id !== svc.id))
    } catch (err: any) {
      await showAlert('Gagal menghapus layanan: ' + err.message, 'Error')
    }
  }

  const activeContracts = contracts.filter((c) => c.status === 'active')
  const totalRetainer = activeContracts.reduce((s, c) => s + Number(c.monthly_retainer_idr || 0), 0)
  const assetById = new Map(externalAssets.map((a) => [a.id, a]))
  const accountById = new Map(accounts.map((a) => [a.id, a]))
  const selectedContractAccount = accountById.get(conForm.account_id)
  const selectedContractAsset = selectedContractAccount?.business_asset_id
    ? assetById.get(selectedContractAccount.business_asset_id)
    : undefined

  const q = searchQuery.trim().toLowerCase()
  const filteredAccounts = q
    ? accounts.filter((a) =>
        [a.code, a.name, a.industry, a.pic_name, a.portal_email].some((v) =>
          String(v || '').toLowerCase().includes(q)
        )
      )
    : accounts
  const filteredContracts = q
    ? contracts.filter((c) =>
        [c.contract_number, c.title, c.accounts?.name, c.status].some((v) =>
          String(v || '').toLowerCase().includes(q)
        )
      )
    : contracts
  const filteredCatalog = q
    ? catalog.filter((s) =>
        [s.code, s.name, s.description, s.category].some((v) =>
          String(v || '').toLowerCase().includes(q)
        )
      )
    : catalog

  const pagedAccounts = filteredAccounts.slice((page - 1) * CRM_PAGE_SIZE, page * CRM_PAGE_SIZE)
  const pagedContracts = filteredContracts.slice((page - 1) * CRM_PAGE_SIZE, page * CRM_PAGE_SIZE)
  const pagedCatalog = filteredCatalog.slice((page - 1) * CRM_PAGE_SIZE, page * CRM_PAGE_SIZE)

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 overflow-x-clip">
      <header className="flex flex-col justify-between gap-4 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">CRM &amp; Master Layanan</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Accounts, Contracts &amp; SLA
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Single Source of Truth klien yang otomatis membuat akun login Portal Klien (@client.rinzgroup) untuk tiket &amp; tagihan ERP.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:flex sm:flex-wrap sm:items-center sm:gap-6">
          <div>
            <p className="text-xl font-bold tabular-nums text-[#0B0B0D] sm:text-2xl">{accounts.length}</p>
            <p className="text-[11px] text-[#4B4B52] sm:text-xs">Total klien</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold tabular-nums text-[#0B0B0D] sm:text-2xl">{activeContracts.length}</p>
            <p className="text-[11px] text-[#4B4B52] sm:text-xs">Kontrak aktif</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold tabular-nums text-[#0B0B0D] sm:text-2xl">{formatIDR(totalRetainer, true)}</p>
            <p className="text-[11px] text-[#4B4B52] sm:text-xs">Retainer / bulan</p>
          </div>
        </div>
      </header>

      {/* Tabs + Search + Primary Actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Modul CRM"
          className="flex w-full overflow-x-auto rounded-lg border border-[#0B0B0D]/12 bg-white p-1 lg:inline-flex lg:w-auto"
        >
          {[
            { id: 'accounts' as CrmTab, label: `Accounts (${accounts.length})` },
            { id: 'contracts' as CrmTab, label: `Contracts & SLA (${contracts.length})` },
            { id: 'catalog' as CrmTab, label: `Service Catalog (${catalog.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                setTab(item.id)
                setPage(1)
              }}
              className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-semibold transition-colors sm:min-h-[38px] ${
                tab === item.id
                  ? 'bg-[#0B0B0D] text-white'
                  : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <MagnifyingGlass
              size={15}
              weight="bold"
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#4B4B52]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setPage(1)
              }}
              placeholder={
                tab === 'accounts'
                  ? 'Cari klien atau kode...'
                  : tab === 'contracts'
                    ? 'Cari nomor atau judul kontrak...'
                    : 'Cari layanan katalog...'
              }
              aria-label="Cari data CRM"
              className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/15 bg-white pl-9 pr-3 text-xs text-[#0B0B0D] placeholder:text-[#4B4B52] sm:min-h-[40px]"
            />
          </div>

          <div className="flex gap-2">
            {canManageCrm && tab === 'accounts' && (
              <button
                type="button"
                onClick={openNewAccountModal}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-colors hover:bg-[#27272A] sm:min-h-[40px] sm:w-auto"
              >
                <Plus size={15} weight="bold" aria-hidden="true" />
                Tambah Klien
              </button>
            )}
            {canManageContracts && tab === 'contracts' && (
              <button
                type="button"
                onClick={openNewContractModal}
                disabled={accounts.length === 0}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-colors hover:bg-[#27272A] disabled:opacity-45 sm:min-h-[40px] sm:w-auto"
              >
                <Plus size={15} weight="bold" aria-hidden="true" />
                Buat Kontrak
              </button>
            )}
            {canManageCrm && tab === 'catalog' && (
              <button
                type="button"
                onClick={openNewCatalogModal}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-colors hover:bg-[#27272A] sm:min-h-[40px] sm:w-auto"
              >
                <Plus size={15} weight="bold" aria-hidden="true" />
                Tambah Layanan
              </button>
            )}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-[#0B0B0D]/10 bg-white p-10 text-center text-sm text-[#4B4B52]">
          Memuat data CRM...
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-[#991B1B]/25 bg-white p-6 text-sm text-[#991B1B]">
          <p className="font-semibold">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="mt-3 min-h-[44px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white sm:min-h-[38px]"
          >
            Coba Lagi
          </button>
        </div>
      ) : tab === 'accounts' ? (
        filteredAccounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-10 text-center text-sm text-[#4B4B52]">
            {q
              ? 'Tidak ada akun klien yang cocok dengan pencarian Anda.'
              : 'Belum ada akun klien. Tambahkan klien pertama untuk mulai membuat kontrak, akun portal klien, dan tiket layanan.'}
          </div>
        ) : (
          <div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {pagedAccounts.map((acc) => (
                <article key={acc.id} className="flex flex-col justify-between rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-[#F6F6F5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B0B0D]">
                        {acc.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          {acc.status}
                        </span>
                        {canManageCrm && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditAccountModal(acc)}
                              aria-label={`Edit klien ${acc.name}`}
                              title="Edit klien & kredensial portal"
                              className="flex h-10 w-10 items-center justify-center rounded-md border border-[#0B0B0D]/12 text-[#4B4B52] transition-colors hover:bg-[#F6F6F5] hover:text-[#0B0B0D] sm:h-8 sm:w-8"
                            >
                              <PencilSimple size={14} weight="bold" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAccount(acc)}
                              aria-label={`Hapus klien ${acc.name}`}
                              title="Hapus klien"
                              className="flex h-10 w-10 items-center justify-center rounded-md border border-[#0B0B0D]/12 text-[#4B4B52] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-8 sm:w-8"
                            >
                              <Trash size={14} weight="bold" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <h2 className="mt-3 break-words text-base font-bold text-[#0B0B0D]">{acc.name}</h2>
                    <p className="text-xs text-[#4B4B52]">{acc.industry || 'Industri belum diisi'}</p>
                    {acc.business_asset_id && assetById.get(acc.business_asset_id) && (
                      <p className="mt-2 inline-flex max-w-full items-center truncate rounded-md border border-[#0B0B0D]/12 bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-bold text-[#0B0B0D]">
                        Bagi Hasil Rinz: {Number(assetById.get(acc.business_asset_id)!.ownership_pct)}% ·{' '}
                        {assetById.get(acc.business_asset_id)!.name}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 space-y-1.5 border-t border-[#0B0B0D]/8 pt-3 text-xs text-[#27272A]">
                    <p className="truncate">
                      <strong>PIC:</strong> {acc.pic_name || '-'} ({acc.pic_phone || '-'})
                    </p>
                    <p className="truncate">
                      <strong>Billing:</strong> {acc.billing_email || '-'}
                    </p>
                    <p className="flex items-center gap-1.5 truncate font-mono text-[11px] text-[#0B0B0D]">
                      <Key size={13} weight="bold" className="shrink-0 text-[#4B4B52]" aria-hidden="true" />
                      <span className="truncate">
                        {acc.portal_email || `${slugifyClientHandle(acc.name)}@client.rinzgroup`}
                      </span>
                    </p>
                  </div>
                </article>
              ))}
            </div>
            <PaginationBar
              page={page}
              totalItems={filteredAccounts.length}
              pageSize={CRM_PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="klien"
            />
          </div>
        )
      ) : tab === 'contracts' ? (
        filteredContracts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-10 text-center text-sm text-[#4B4B52]">
            {q
              ? 'Tidak ada kontrak yang cocok dengan pencarian Anda.'
              : 'Belum ada kontrak. Buat kontrak aktif agar tiket klien dapat divalidasi otomatis terhadap kuota dan SLA.'}
          </div>
        ) : (
          <div>
            {/* Mobile Card List (No Sideways Table Scroll) */}
            <div className="space-y-3 md:hidden">
              {pagedContracts.map((c) => {
                const acc = accountById.get(c.account_id)
                const linkedAsset = acc?.business_asset_id ? assetById.get(acc.business_asset_id) : undefined
                return (
                  <article key={c.id} className="space-y-3 rounded-xl border border-[#0B0B0D]/10 bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold text-[#0B0B0D]">{c.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#4B4B52]">
                          {c.contract_number} · {c.accounts?.name || '-'}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {c.status}
                      </span>
                    </div>
                    {c.delete_requested_by && (
                      <p className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700">
                        Menunggu persetujuan hapus ({c.delete_requested_by === 'rinz' ? 'diajukan Rinz' : 'diajukan Klien'})
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F6F6F5] p-3 text-[11px]">
                      <div>
                        <span className="text-[#4B4B52]">Masa Berlaku</span>
                        <p className="font-semibold text-[#0B0B0D]">{c.start_date} s/d {c.end_date}</p>
                      </div>
                      <div>
                        <span className="text-[#4B4B52]">Kuota Bulanan</span>
                        <p className="font-semibold tabular-nums text-[#0B0B0D]">
                          {c.tickets_used}/{c.monthly_ticket_quota} tiket · {Number(c.hours_used).toFixed(1)}/{Number(c.monthly_hour_quota).toFixed(0)}h
                        </p>
                      </div>
                      <div>
                        <span className="text-[#4B4B52]">SLA Policy</span>
                        <p className="font-semibold text-[#0B0B0D]">{c.sla_policies?.name || 'Default'}</p>
                      </div>
                      <div>
                        <span className="text-[#4B4B52]">Komersial</span>
                        <p className="font-bold tabular-nums text-[#0B0B0D]">
                          {linkedAsset && Number(c.monthly_retainer_idr) === 0
                            ? `Bagi Hasil ${Number(linkedAsset.ownership_pct)}%`
                            : formatIDR(c.monthly_retainer_idr)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-semibold text-[#4B4B52]">
                        {c.client_signed_at ? `Terkunci · ${c.client_signer_name}` : 'Terbuka untuk Diskusi / TTD'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {canManageContracts && !c.client_signed_at && (
                          <button
                            type="button"
                            onClick={() => openEditContractModal(c)}
                            aria-label={`Edit kontrak ${c.title}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#0B0B0D]/15 bg-white text-[#4B4B52]"
                          >
                            <PencilSimple size={15} weight="bold" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewingContract(c)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3 text-xs font-bold text-white"
                        >
                          <FileText size={14} weight="bold" aria-hidden="true" />
                          Dokumen
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-[#0B0B0D]/10 bg-white md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#0B0B0D]/10 bg-[#F6F6F5] text-[11px] font-semibold uppercase text-[#4B4B52]">
                  <tr>
                    <th className="px-4 py-3">Kontrak &amp; Klien</th>
                    <th className="px-4 py-3">Status &amp; Masa Berlaku</th>
                    <th className="px-4 py-3">SLA</th>
                    <th className="px-4 py-3">Kuota Tiket / Jam</th>
                    <th className="px-4 py-3 text-right">Retainer / Overage</th>
                    <th className="px-4 py-3 text-right">Dokumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B0B0D]/8">
                  {pagedContracts.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F6F6F5]/60">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#0B0B0D]">{c.title}</p>
                        <p className="text-[11px] text-[#4B4B52]">
                          {c.contract_number} · {c.accounts?.name || '-'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          {c.status}
                        </span>
                        {c.delete_requested_by && (
                          <span className="ml-1.5 rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            Usul Hapus
                          </span>
                        )}
                        <p className="mt-1 text-[11px] text-[#4B4B52]">
                          {c.start_date} s/d {c.end_date}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0B0B0D]">{c.sla_policies?.name || 'Default'}</p>
                        {c.sla_policies && (
                          <p className="text-[11px] text-[#4B4B52]">
                            Respon {c.sla_policies.first_response_minutes}m · Selesai {c.sla_policies.resolution_minutes}m
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                        <p className="font-semibold text-[#0B0B0D]">
                          Tiket: {c.tickets_used} / {c.monthly_ticket_quota}
                        </p>
                        <p className="text-[11px] text-[#4B4B52]">
                          Jam: {Number(c.hours_used).toFixed(1)} / {Number(c.monthly_hour_quota).toFixed(1)} jam
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                        {(() => {
                          const acc = accountById.get(c.account_id)
                          const linkedAsset = acc?.business_asset_id ? assetById.get(acc.business_asset_id) : undefined
                          return (
                            <>
                              <p className="font-bold text-[#0B0B0D]">
                                {linkedAsset && Number(c.monthly_retainer_idr) === 0
                                  ? `Bagi Hasil ${Number(linkedAsset.ownership_pct)}%`
                                  : formatIDR(c.monthly_retainer_idr)}
                              </p>
                              {linkedAsset && Number(c.monthly_retainer_idr) > 0 && (
                                <p className="text-[11px] font-semibold text-[#0B0B0D]">
                                  + Bagi Hasil {Number(linkedAsset.ownership_pct)}% ({linkedAsset.ticker})
                                </p>
                              )}
                              <p className="text-[11px] text-[#4B4B52]">
                                Overage {formatIDR(c.overage_hourly_rate_idr)}/jam
                              </p>
                            </>
                          )
                        })()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canManageContracts && !c.client_signed_at && (
                            <button
                              type="button"
                              onClick={() => openEditContractModal(c)}
                              aria-label={`Edit kontrak ${c.title}`}
                              title="Edit isi & pasal kontrak"
                              className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 text-[#4B4B52] transition-colors hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
                            >
                              <PencilSimple size={13} weight="bold" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewingContract(c)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-[11px] font-bold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:text-white"
                          >
                            <FileText size={13} weight="bold" aria-hidden="true" />
                            Dokumen &amp; Diskusi
                          </button>
                        </div>
                        <p className="mt-1 text-[10px] font-semibold text-[#4B4B52]">
                          {c.client_signed_at ? `Terkunci · TTD: ${c.client_signer_name}` : 'Terbuka untuk Diskusi / TTD'}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={page}
              totalItems={filteredContracts.length}
              pageSize={CRM_PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="kontrak"
            />
          </div>
        )
      ) : filteredCatalog.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-10 text-center text-sm text-[#4B4B52]">
          {q ? 'Tidak ada layanan yang cocok dengan pencarian Anda.' : 'Belum ada layanan di Service Catalog.'}
        </div>
      ) : (
        <div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pagedCatalog.map((svc) => (
              <article key={svc.id} className="flex flex-col justify-between rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#F6F6F5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B0B0D]">
                      {svc.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4B4B52]">
                        {svc.is_covered_by_retainer ? 'Retainer' : 'Out-of-Scope'}
                      </span>
                      {canManageCrm && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditCatalogModal(svc)}
                            aria-label={`Edit layanan ${svc.name}`}
                            title="Edit layanan"
                            className="flex h-10 w-10 items-center justify-center rounded-md border border-[#0B0B0D]/12 text-[#4B4B52] transition-colors hover:bg-[#F6F6F5] hover:text-[#0B0B0D] sm:h-8 sm:w-8"
                          >
                            <PencilSimple size={14} weight="bold" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCatalog(svc)}
                            aria-label={`Hapus layanan ${svc.name}`}
                            title="Hapus layanan"
                            className="flex h-10 w-10 items-center justify-center rounded-md border border-[#0B0B0D]/12 text-[#4B4B52] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-8 sm:w-8"
                          >
                            <Trash size={14} weight="bold" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <h2 className="mt-3 text-sm font-bold text-[#0B0B0D]">
                    {svc.name}{' '}
                    {!svc.is_active && (
                      <span className="ml-1 rounded bg-[#F6F6F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B4B52]">
                        Nonaktif
                      </span>
                    )}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B4B52]">{svc.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#0B0B0D]/8 pt-3 text-xs">
                  <span className="uppercase text-[#4B4B52]">Prioritas: {svc.default_priority}</span>
                  <span className="font-bold tabular-nums text-[#0B0B0D]">
                    {svc.standard_rate_idr > 0 ? formatIDR(svc.standard_rate_idr) : 'Termasuk Kontrak'}
                  </span>
                </div>
              </article>
            ))}
          </div>
          <PaginationBar
            page={page}
            totalItems={filteredCatalog.length}
            pageSize={CRM_PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="layanan"
          />
        </div>
      )}

      {/* MODAL TAMBAH KLIEN + AUTO PORTAL LOGIN */}
      {isAccountModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="new-acc-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="new-acc-title" className="text-lg font-bold">
                {editingAccountId ? 'Edit Klien & Portal Login' : 'Tambah Account / Klien'}
              </h2>
              <button type="button" onClick={() => setIsAccountModalOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label htmlFor="acc-code" className="mb-1 block font-semibold text-[#27272A]">Kode</label>
                  <input id="acc-code" required value={accForm.code} onChange={(e) => setAccForm({ ...accForm, code: e.target.value })} placeholder="ACME" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="acc-name" className="mb-1 block font-semibold text-[#27272A]">Nama Perusahaan</label>
                  <input
                    id="acc-name"
                    required
                    value={accForm.name}
                    onChange={(e) => {
                      const nextName = e.target.value
                      setAccForm((prev) => ({
                        ...prev,
                        name: nextName,
                        portal_handle: portalHandleTouched ? prev.portal_handle : slugifyClientHandle(nextName),
                      }))
                    }}
                    placeholder="PT Contoh Nusantara"
                    className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="acc-ind" className="mb-1 block font-semibold text-[#27272A]">Industri</label>
                  <input id="acc-ind" value={accForm.industry} onChange={(e) => setAccForm({ ...accForm, industry: e.target.value })} placeholder="F&B / SaaS / Retail" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
                <div>
                  <label htmlFor="acc-status" className="mb-1 block font-semibold text-[#27272A]">Status</label>
                  <select id="acc-status" value={accForm.status} onChange={(e) => setAccForm({ ...accForm, status: e.target.value as Account['status'] })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    <option value="lead">Lead</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="acc-pic" className="mb-1 block font-semibold text-[#27272A]">Nama PIC</label>
                  <input id="acc-pic" value={accForm.pic_name} onChange={(e) => setAccForm({ ...accForm, pic_name: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
                <div>
                  <label htmlFor="acc-phone" className="mb-1 block font-semibold text-[#27272A]">No Telepon PIC</label>
                  <input id="acc-phone" value={accForm.pic_phone} onChange={(e) => setAccForm({ ...accForm, pic_phone: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
              </div>
              <div>
                <label htmlFor="acc-email" className="mb-1 block font-semibold text-[#27272A]">Email Tagihan (Billing)</label>
                <input id="acc-email" type="email" value={accForm.billing_email} onChange={(e) => setAccForm({ ...accForm, billing_email: e.target.value })} placeholder="finance@klien.com" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>

              <div>
                <label htmlFor="acc-asset" className="mb-1 block font-semibold text-[#27272A]">
                  Tautkan Aset Eksternal / Bagi Hasil Rinz Group (Opsional)
                </label>
                <select
                  id="acc-asset"
                  value={accForm.business_asset_id}
                  onChange={(e) => setAccForm({ ...accForm, business_asset_id: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm"
                >
                  <option value="">Klien Reguler (Retainer / Proyek)</option>
                  {externalAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name} ({asset.ticker}) · Porsi Rinz {Number(asset.ownership_pct)}%
                    </option>
                  ))}
                </select>
              </div>

              {/* AUTO PORTAL KLIEN CREDENTIALS */}
              <div className="space-y-2.5 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-3.5">
                <label className="flex cursor-pointer items-center gap-2 font-bold text-[#0B0B0D]">
                  <input
                    type="checkbox"
                    checked={accForm.create_portal_login}
                    onChange={(e) => setAccForm({ ...accForm, create_portal_login: e.target.checked })}
                    className="h-4 w-4 accent-[#0B0B0D]"
                  />
                  {editingAccountId
                    ? 'Sinkronkan / Reset Akun Login Portal Klien'
                    : 'Generate akun login Portal Klien otomatis'}
                </label>

                {accForm.create_portal_login && (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label htmlFor="acc-portal-handle" className="mb-1 block font-semibold text-[#27272A]">
                        Email Login Portal Klien
                      </label>
                      <div className="flex items-center overflow-hidden rounded-lg border border-[#0B0B0D]/18 bg-white">
                        <input
                          id="acc-portal-handle"
                          required={accForm.create_portal_login}
                          value={accForm.portal_handle}
                          onChange={(e) => {
                            setPortalHandleTouched(true)
                            setAccForm({ ...accForm, portal_handle: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '') })
                          }}
                          placeholder="nama"
                          className="min-h-[40px] min-w-0 flex-1 px-3 font-mono text-xs text-[#0B0B0D] focus:outline-none"
                        />
                        <span className="shrink-0 bg-[#F6F6F5] px-2.5 py-2.5 font-mono text-[11px] font-bold text-[#4B4B52] border-l border-[#0B0B0D]/12">
                          @client.rinzgroup
                        </span>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="acc-portal-pw" className="mb-1 block font-semibold text-[#27272A]">
                        {editingAccountId ? 'Password Baru (Kosongkan jika tidak ganti)' : 'Password Awal Portal Klien'}
                      </label>
                      <input
                        id="acc-portal-pw"
                        required={accForm.create_portal_login && !editingAccountId}
                        value={accForm.portal_password}
                        onChange={(e) => setAccForm({ ...accForm, portal_password: e.target.value })}
                        placeholder={editingAccountId ? 'Isi minimal 6 karakter untuk reset password' : 'Rinz-XXXXXX'}
                        className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 font-mono text-xs text-[#0B0B0D]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsAccountModalOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isSaving} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">{isSaving ? 'Menyimpan...' : 'Simpan Klien'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KREDENSIAL LOGIN PORTAL KLIEN BARU */}
      {createdCreds && (
        <div role="dialog" aria-modal="true" aria-label="Kredensial Login Portal Klien" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Akun Portal Klien Siap Dipakai</h2>
              <button type="button" onClick={() => setCreatedCreds(null)} aria-label="Tutup modal" className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#4B4B52]">
              Berikan kredensial ini kepada <strong>{createdCreds.clientName}</strong> agar mereka bisa login ke Client Portal untuk kirim tiket dan cek tagihan.
            </p>
            <div className="mt-4 space-y-2 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-3.5 text-xs">
              <div>
                <span className="text-[11px] font-semibold text-[#4B4B52]">URL Portal Klien</span>
                <p className="font-mono font-bold text-[#0B0B0D] break-all">{createdCreds.portalUrl}</p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-[#4B4B52]">Email Login</span>
                <p className="font-mono font-bold text-[#0B0B0D]">{createdCreds.portalEmail}</p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-[#4B4B52]">Password Awal</span>
                <p className="font-mono font-bold text-[#0B0B0D]">{createdCreds.password}</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCredentials()}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
              >
                {copiedCreds ? <Check size={14} weight="bold" /> : <Copy size={14} weight="bold" />}
                <span>{copiedCreds ? 'Tersalin!' : 'Salin Kredensial'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatedCreds(null)}
                className="min-h-[40px] rounded-lg border border-[#0B0B0D]/20 px-4 text-xs font-semibold"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT SERVICE CATALOG */}
      {isCatalogModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="cat-modal-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="cat-modal-title" className="text-lg font-bold">
                {editingCatalogId ? 'Edit Layanan Katalog' : 'Tambah Layanan Katalog'}
              </h2>
              <button type="button" onClick={() => setIsCatalogModalOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveCatalog} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="cat-code" className="mb-1 block font-semibold text-[#27272A]">Kode</label>
                  <input id="cat-code" required value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} placeholder="SVC-01" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
                <div className="col-span-2">
                  <label htmlFor="cat-name" className="mb-1 block font-semibold text-[#27272A]">Nama Layanan</label>
                  <input id="cat-name" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} placeholder="Update Fitur Website" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
              </div>
              <div>
                <label htmlFor="cat-desc" className="mb-1 block font-semibold text-[#27272A]">Deskripsi</label>
                <textarea id="cat-desc" rows={3} value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} placeholder="Detail cakupan layanan..." className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm focus:bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="cat-category" className="mb-1 block font-semibold text-[#27272A]">Kategori</label>
                  <select id="cat-category" value={catForm.category} onChange={(e) => setCatForm({ ...catForm, category: e.target.value as ServiceCategory })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    <option value="service_request">Service Request</option>
                    <option value="incident">Incident</option>
                    <option value="update_service">Update Service</option>
                    <option value="change_request">Change Request</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cat-prio" className="mb-1 block font-semibold text-[#27272A]">Prioritas Default</label>
                  <select id="cat-prio" value={catForm.default_priority} onChange={(e) => setCatForm({ ...catForm, default_priority: e.target.value as PriorityLevel })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="cat-rate" className="mb-1 block font-semibold text-[#27272A]">Tarif Standar (Rp), isi 0 jika termasuk kontrak</label>
                <input id="cat-rate" type="number" min={0} value={catForm.standard_rate_idr} onChange={(e) => setCatForm({ ...catForm, standard_rate_idr: Number(e.target.value) })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#0B0B0D]">
                  <input type="checkbox" checked={catForm.is_covered_by_retainer} onChange={(e) => setCatForm({ ...catForm, is_covered_by_retainer: e.target.checked })} className="h-4 w-4 accent-[#0B0B0D]" />
                  Termasuk Retainer
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#0B0B0D]">
                  <input type="checkbox" checked={catForm.is_active} onChange={(e) => setCatForm({ ...catForm, is_active: e.target.checked })} className="h-4 w-4 accent-[#0B0B0D]" />
                  Aktif di Portal Klien
                </label>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsCatalogModalOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isSaving} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">{isSaving ? 'Menyimpan...' : 'Simpan Layanan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL BUAT KONTRAK */}
      {isContractModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="new-con-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="new-con-title" className="text-lg font-bold">
                {editingContractId ? 'Edit Kontrak & Formula Pasal' : 'Buat Kontrak Kemitraan Dua Arah'}
              </h2>
              <button type="button" onClick={() => setIsContractModalOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveContract} className="mt-4 space-y-3.5 text-xs">
              {/* IMPOR & PELAJARI TEMPLATE .MD / .DOCX / .PDF */}
              <div className="flex flex-col justify-between gap-2.5 rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-3.5 sm:flex-row sm:items-center">
                <div>
                  <p className="font-bold text-[#0B0B0D]">Pelajari Template Kontrak (.md / .docx / .pdf)</p>
                  <p className="text-[11px] text-[#4B4B52]">
                    Unggah contoh kontrak Markdown, Word, atau PDF agar AI mengekstrak &amp; mengisi otomatis seluruh pasal di bawah.
                  </p>
                </div>
                <label className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3.5 text-[11px] font-bold text-white hover:bg-[#27272A] sm:min-h-[36px]">
                  <FileArrowUp size={14} weight="bold" aria-hidden="true" />
                  <span>{isLearningDocx ? 'AI Mempelajari...' : 'Upload .md / .docx / .pdf'}</span>
                  <input
                    type="file"
                    accept=".md,.markdown,.txt,.docx,.pdf"
                    disabled={isLearningDocx}
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null
                      e.target.value = ''
                      void handleLearnContractDocx(f)
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {/* NASKAH LENGKAP SEMUA PASAL (MARKDOWN UTUH) */}
              <div className="space-y-1.5 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="con-full-md" className="font-bold text-[#0B0B0D]">
                    Naskah Lengkap Semua Pasal (Markdown Utuh · Opsional)
                  </label>
                  {conForm.full_markdown.trim() && (
                    <button
                      type="button"
                      onClick={() => setConForm({ ...conForm, full_markdown: '' })}
                      className="text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      Hapus (Pakai 6 Bab Standar)
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#4B4B52]">
                  Otomatis terisi penuh saat upload .md/.docx/.pdf atau tempel langsung naskah Pasal 1 s/d selesai agar tampil 100% utuh di dokumen A4 klien.
                </p>
                <textarea
                  id="con-full-md"
                  rows={conForm.full_markdown.trim() ? 6 : 2}
                  value={conForm.full_markdown}
                  onChange={(e) => setConForm({ ...conForm, full_markdown: e.target.value })}
                  placeholder="Kosongkan untuk memakai format 6 Bab standar, atau tempel / upload naskah lengkap seluruh pasal (## PASAL 1, ## PASAL 2, dst.)..."
                  className="w-full rounded-lg border border-[#0B0B0D]/15 bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#0B0B0D]"
                />
              </div>

              <div>
                <label htmlFor="con-acc" className="mb-1 block font-semibold text-[#27272A]">Klien</label>
                <select
                  id="con-acc"
                  required
                  value={conForm.account_id}
                  onChange={(e) => {
                    const nextAccId = e.target.value
                    const nextAcc = accounts.find((a) => a.id === nextAccId)
                    const nextAsset = nextAcc?.business_asset_id
                      ? externalAssets.find((a) => a.id === nextAcc.business_asset_id)
                      : undefined
                    setConForm((prev) => ({
                      ...prev,
                      account_id: nextAccId,
                      revenue_share_pct: nextAsset ? Number(nextAsset.ownership_pct || 0) : prev.revenue_share_pct,
                    }))
                  }}
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.code} · {a.name}</option>
                  ))}
                </select>
                {selectedContractAsset && (
                  <p className="mt-1.5 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] px-3 py-2 text-[11px] text-[#0B0B0D]">
                    Terhubung ke aset <strong>{selectedContractAsset.name}</strong> (Porsi Rinz Group{' '}
                    <strong>{Number(selectedContractAsset.ownership_pct)}%</strong>). Isi Retainer = 0 jika murni bagi hasil, atau isi nominal retainer tetap di luar bagi hasil.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="con-num" className="mb-1 block font-semibold text-[#27272A]">Nomor Kontrak</label>
                  <input id="con-num" required value={conForm.contract_number} onChange={(e) => setConForm({ ...conForm, contract_number: e.target.value })} placeholder="CTR-2026-001" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
                <div>
                  <label htmlFor="con-sla" className="mb-1 block font-semibold text-[#27272A]">SLA Policy</label>
                  <select id="con-sla" value={conForm.sla_policy_id} onChange={(e) => setConForm({ ...conForm, sla_policy_id: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    {slas.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="con-title" className="mb-1 block font-semibold text-[#27272A]">Judul Kontrak</label>
                <input id="con-title" required value={conForm.title} onChange={(e) => setConForm({ ...conForm, title: e.target.value })} placeholder="Managed IT & Maintenance 2026" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="con-start" className="mb-1 block font-semibold text-[#27272A]">Mulai</label>
                  <input id="con-start" type="date" required value={conForm.start_date} onChange={(e) => setConForm({ ...conForm, start_date: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="con-end" className="mb-1 block font-semibold text-[#27272A]">Berakhir</label>
                  <input id="con-end" type="date" required value={conForm.end_date} onChange={(e) => setConForm({ ...conForm, end_date: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="con-tq" className="mb-1 block font-semibold text-[#27272A]">Kuota Tiket / Bln</label>
                  <input id="con-tq" type="number" min={0} value={conForm.monthly_ticket_quota} onChange={(e) => setConForm({ ...conForm, monthly_ticket_quota: Number(e.target.value) })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="con-hq" className="mb-1 block font-semibold text-[#27272A]">Kuota Jam / Bln</label>
                  <input id="con-hq" type="number" min={0} value={conForm.monthly_hour_quota} onChange={(e) => setConForm({ ...conForm, monthly_hour_quota: Number(e.target.value) })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="con-ret" className="mb-1 block font-semibold text-[#27272A]">Retainer Bulanan (Rp)</label>
                  <input id="con-ret" type="number" min={0} value={conForm.monthly_retainer_idr} onChange={(e) => setConForm({ ...conForm, monthly_retainer_idr: Number(e.target.value) })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="con-ovr" className="mb-1 block font-semibold text-[#27272A]">Tarif Overage / Jam (Rp)</label>
                  <input id="con-ovr" type="number" min={0} value={conForm.overage_hourly_rate_idr} onChange={(e) => setConForm({ ...conForm, overage_hourly_rate_idr: Number(e.target.value) })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm" />
                </div>
              </div>
              <div className="space-y-3 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-3.5">
                <p className="text-xs font-bold text-[#0B0B0D]">Formula Pasal Kemitraan Dua Arah (Bisa Didiskusikan Klien)</p>
                <div>
                  <label htmlFor="con-scope" className="mb-1 block font-semibold text-[#27272A]">Bab 2 · Scope &amp; Deliverables Utama</label>
                  <textarea id="con-scope" rows={3} value={conForm.scope_items} onChange={(e) => setConForm({ ...conForm, scope_items: e.target.value })} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-white p-2.5 text-xs" />
                </div>
                {catalog.filter((s) => s.is_active).length > 0 && (
                  <div>
                    <p className="mb-1.5 font-semibold text-[#27272A]">
                      Pilihan Jenis Layanan di Portal Klien (Dinamis Mengikuti Kontrak Ini)
                    </p>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {catalog
                        .filter((s) => s.is_active)
                        .map((svc) => {
                          const checked = conForm.included_service_ids.includes(svc.id)
                          return (
                            <label
                              key={svc.id}
                              className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-[11px] transition-colors ${
                                checked
                                  ? 'border-[#0B0B0D] bg-white text-[#0B0B0D]'
                                  : 'border-[#0B0B0D]/12 bg-white/60 text-[#4B4B52]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...conForm.included_service_ids, svc.id]
                                    : conForm.included_service_ids.filter((id) => id !== svc.id)
                                  setConForm({ ...conForm, included_service_ids: next })
                                }}
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#0B0B0D]"
                              />
                              <span className="min-w-0 leading-snug">
                                <strong className="block truncate">{svc.name}</strong>
                                <span className="text-[10px] text-[#4B4B52]">
                                  {svc.is_covered_by_retainer ? 'Retainer / Kemitraan' : 'Out-of-Scope'}
                                </span>
                              </span>
                            </label>
                          )
                        })}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="con-rinz-resp" className="mb-1 block font-semibold text-[#27272A]">Bab 3 · Tanggung Jawab Rinz Group</label>
                    <textarea id="con-rinz-resp" rows={3} value={conForm.rinz_responsibilities} onChange={(e) => setConForm({ ...conForm, rinz_responsibilities: e.target.value })} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-white p-2.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="con-client-resp" className="mb-1 block font-semibold text-[#27272A]">Bab 3 · Tanggung Jawab &amp; Hak Klien</label>
                    <textarea id="con-client-resp" rows={3} value={conForm.client_responsibilities} onChange={(e) => setConForm({ ...conForm, client_responsibilities: e.target.value })} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-white p-2.5 text-xs" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="con-rev-pct" className="mb-1 block font-semibold text-[#27272A]">
                      Bab 4 · Persentase Bagi Hasil Rinz (%)
                    </label>
                    <input
                      id="con-rev-pct"
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={conForm.revenue_share_pct}
                      onChange={(e) => setConForm({ ...conForm, revenue_share_pct: Number(e.target.value) })}
                      className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-2.5 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="con-rev-basis" className="mb-1 block font-semibold text-[#27272A]">
                      Basis Perhitungan Bagi Hasil
                    </label>
                    <select
                      id="con-rev-basis"
                      value={conForm.revenue_share_basis}
                      onChange={(e) =>
                        setConForm({ ...conForm, revenue_share_basis: e.target.value as 'gross_revenue' | 'net_profit' })
                      }
                      className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-2.5 text-xs"
                    >
                      <option value="gross_revenue">Pendapatan Kotor (Gross Revenue)</option>
                      <option value="net_profit">Laba Bersih (Net Profit)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="con-pay-terms" className="mb-1 block font-semibold text-[#27272A]">Bab 4 · Termin Pembayaran &amp; Transparansi Uang</label>
                  <textarea id="con-pay-terms" rows={2} value={conForm.payment_terms} onChange={(e) => setConForm({ ...conForm, payment_terms: e.target.value })} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-white p-2.5 text-xs" />
                </div>
                <div>
                  <label htmlFor="con-late-pay" className="mb-1 block font-semibold text-[#27272A]">Bab 4 · Konsekuensi Keterlambatan Pembayaran (Grace Period &amp; Denda)</label>
                  <textarea id="con-late-pay" rows={2} value={conForm.late_payment_policy} onChange={(e) => setConForm({ ...conForm, late_payment_policy: e.target.value })} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-white p-2.5 text-xs" />
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="con-ip" className="mb-1 block font-semibold text-[#27272A]">Bab 5 · Kepemilikan IP / HKI</label>
                    <select id="con-ip" value={conForm.ip_ownership_mode} onChange={(e) => setConForm({ ...conForm, ip_ownership_mode: e.target.value as IpOwnershipMode })} className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-2.5 text-xs">
                      <option value="client_full">Milik Penuh Klien (Lunas)</option>
                      <option value="joint_revenue_share">Joint IP (Bagi Hasil)</option>
                      <option value="rinz_licensed">Lisensi Penggunaan</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="con-nda" className="mb-1 block font-semibold text-[#27272A]">Mutual NDA (Tahun)</label>
                    <input id="con-nda" type="number" min={1} max={10} value={conForm.nda_duration_years} onChange={(e) => setConForm({ ...conForm, nda_duration_years: Number(e.target.value) })} className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-2.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="con-notice" className="mb-1 block font-semibold text-[#27272A]">Notice Akhir (Hari)</label>
                    <input id="con-notice" type="number" min={7} max={180} value={conForm.termination_notice_days} onChange={(e) => setConForm({ ...conForm, termination_notice_days: Number(e.target.value) })} className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-2.5 text-xs" />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="con-clauses" className="mb-1 block font-semibold text-[#27272A]">
                  Pasal / Ketentuan Tambahan (Opsional)
                </label>
                <textarea
                  id="con-clauses"
                  rows={3}
                  value={conForm.custom_clauses}
                  onChange={(e) => setConForm({ ...conForm, custom_clauses: e.target.value })}
                  placeholder="Ketentuan khusus yang otomatis tampil di dokumen kontrak resmi klien..."
                  className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm focus:bg-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsContractModalOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isSaving} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">{isSaving ? 'Menyimpan...' : 'Simpan Kontrak'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* VIEWER DOKUMEN KONTRAK RESMI A4 + DISKUSI REVISI */}
      {viewingContract && (
        <ContractDocumentView
          contract={viewingContract}
          clientName={viewingContract.accounts?.name || accountById.get(viewingContract.account_id)?.name || 'Klien'}
          linkedAsset={
            accountById.get(viewingContract.account_id)?.business_asset_id
              ? assetById.get(accountById.get(viewingContract.account_id)!.business_asset_id!)
              : undefined
          }
          canManageRevision={canManageContracts}
          onContractUpdated={(updated) => {
            setViewingContract(updated)
            setContracts((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
          }}
          onContractDeleted={(deletedId) => {
            setViewingContract(null)
            setContracts((prev) => prev.filter((x) => x.id !== deletedId))
          }}
          onClose={() => setViewingContract(null)}
        />
      )}
    </div>
  )
}
