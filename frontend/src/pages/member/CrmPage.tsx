import { useEffect, useState } from 'react'
import { Plus, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import {
  createAccount,
  createContract,
  fetchAccounts,
  fetchContracts,
  fetchServiceCatalog,
  fetchSlaPolicies,
} from '../../services/psa'
import { formatIDR } from '../../services/finance'
import type { Account, Contract, ServiceCatalogItem, SlaPolicy } from '../../types/psa'

type CrmTab = 'accounts' | 'contracts' | 'catalog'

export function CrmPage() {
  const { profile } = useMember()
  const { showAlert } = useUI()

  const [tab, setTab] = useState<CrmTab>('accounts')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [slas, setSlas] = useState<SlaPolicy[]>([])
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false)
  const [accForm, setAccForm] = useState({
    code: '',
    name: '',
    industry: '',
    status: 'active' as Account['status'],
    billing_email: '',
    pic_name: '',
    pic_phone: '',
  })

  const [isContractModalOpen, setIsContractModalOpen] = useState(false)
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
  })
  const [isSaving, setIsSaving] = useState(false)

  const canManageCrm =
    !!profile &&
    (profile.appRole === 'holding_admin' ||
      profile.appRole === 'marketing_sales')

  const canManageContracts = canManageCrm || profile?.appRole === 'finance'

  useEffect(() => {
    void loadAll()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAccountModalOpen(false)
        setIsContractModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const loadAll = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [accs, cons, slaList, svcList] = await Promise.all([
        fetchAccounts(),
        fetchContracts(),
        fetchSlaPolicies(),
        fetchServiceCatalog(),
      ])
      setAccounts(accs)
      setContracts(cons)
      setSlas(slaList)
      setCatalog(svcList)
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

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accForm.name.trim() || !accForm.code.trim()) return
    setIsSaving(true)
    try {
      const created = await createAccount({
        ...accForm,
        code: accForm.code.trim().toUpperCase(),
        name: accForm.name.trim(),
        owner_id: profile?.id || null,
      })
      setAccounts((prev) => [created, ...prev])
      setIsAccountModalOpen(false)
      setAccForm({
        code: '',
        name: '',
        industry: '',
        status: 'active',
        billing_email: '',
        pic_name: '',
        pic_phone: '',
      })
    } catch (err: any) {
      await showAlert('Gagal menambah klien: ' + err.message, 'Error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveContract = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!conForm.account_id || !conForm.contract_number.trim() || !conForm.title.trim()) return
    setIsSaving(true)
    try {
      const created = await createContract({
        ...conForm,
        contract_number: conForm.contract_number.trim().toUpperCase(),
        title: conForm.title.trim(),
        sla_policy_id: conForm.sla_policy_id || null,
        created_by: profile?.id || null,
      })
      setContracts((prev) => [created, ...prev])
      setIsContractModalOpen(false)
    } catch (err: any) {
      await showAlert('Gagal membuat kontrak: ' + err.message, 'Error')
    } finally {
      setIsSaving(false)
    }
  }

  const activeContracts = contracts.filter((c) => c.status === 'active')
  const totalRetainer = activeContracts.reduce((s, c) => s + Number(c.monthly_retainer_idr || 0), 0)

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">CRM &amp; Master Layanan</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Accounts, Contracts &amp; SLA
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Single Source of Truth klien yang memvalidasi tiket layanan dan tagihan ERP secara otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">{accounts.length}</p>
            <p className="text-xs text-[#4B4B52]">Total klien</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">{activeContracts.length}</p>
            <p className="text-xs text-[#4B4B52]">Kontrak aktif</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">{formatIDR(totalRetainer, true)}</p>
            <p className="text-xs text-[#4B4B52]">Retainer / bulan</p>
          </div>
        </div>
      </header>

      {/* Tabs + Primary Actions */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div role="tablist" aria-label="Modul CRM" className="inline-flex rounded-lg border border-[#0B0B0D]/12 bg-white p-1">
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
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] rounded-md px-3.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-[#0B0B0D] text-white'
                  : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {canManageCrm && tab === 'accounts' && (
            <button
              type="button"
              onClick={() => setIsAccountModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
            >
              <Plus size={15} weight="bold" aria-hidden="true" />
              Tambah Klien
            </button>
          )}
          {canManageContracts && tab === 'contracts' && (
            <button
              type="button"
              onClick={() => setIsContractModalOpen(true)}
              disabled={accounts.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
            >
              <Plus size={15} weight="bold" aria-hidden="true" />
              Buat Kontrak
            </button>
          )}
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
            className="mt-3 min-h-[38px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      ) : tab === 'accounts' ? (
        accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-12 text-center text-sm text-[#4B4B52]">
            Belum ada akun klien. Tambahkan klien pertama untuk mulai membuat kontrak &amp; tiket layanan.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {accounts.map((acc) => (
              <article key={acc.id} className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#F6F6F5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B0B0D]">
                    {acc.code}
                  </span>
                  <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {acc.status}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-bold text-[#0B0B0D]">{acc.name}</h2>
                <p className="text-xs text-[#4B4B52]">{acc.industry || 'Industri belum diisi'}</p>
                <div className="mt-4 space-y-1 border-t border-[#0B0B0D]/8 pt-3 text-xs text-[#27272A]">
                  <p>
                    <strong>PIC:</strong> {acc.pic_name || '-'} ({acc.pic_phone || '-'})
                  </p>
                  <p className="truncate">
                    <strong>Billing:</strong> {acc.billing_email || '-'}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )
      ) : tab === 'contracts' ? (
        contracts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-12 text-center text-sm text-[#4B4B52]">
            Belum ada kontrak. Buat kontrak aktif agar tiket klien dapat divalidasi otomatis terhadap kuota dan SLA.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#0B0B0D]/10 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0B0B0D]/10 bg-[#F6F6F5] text-[11px] font-semibold uppercase text-[#4B4B52]">
                <tr>
                  <th className="px-4 py-3">Kontrak &amp; Klien</th>
                  <th className="px-4 py-3">Status &amp; Masa Berlaku</th>
                  <th className="px-4 py-3">SLA</th>
                  <th className="px-4 py-3">Kuota Tiket / Jam</th>
                  <th className="px-4 py-3 text-right">Retainer / Overage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B0B0D]/8">
                {contracts.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F6F6F5]/60">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#0B0B0D]">{c.title}</p>
                      <p className="text-[11px] text-[#4B4B52]">
                        {c.contract_number} · {c.accounts?.name || '-'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {c.status}
                      </span>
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
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="font-semibold text-[#0B0B0D]">
                        Tiket: {c.tickets_used} / {c.monthly_ticket_quota}
                      </p>
                      <p className="text-[11px] text-[#4B4B52]">
                        Jam: {Number(c.hours_used).toFixed(1)} / {Number(c.monthly_hour_quota).toFixed(1)} jam
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <p className="font-bold text-[#0B0B0D]">{formatIDR(c.monthly_retainer_idr)}</p>
                      <p className="text-[11px] text-[#4B4B52]">
                        Overage {formatIDR(c.overage_hourly_rate_idr)}/jam
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {catalog.map((svc) => (
            <article key={svc.id} className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-[#F6F6F5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B0B0D]">
                  {svc.code}
                </span>
                <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4B4B52]">
                  {svc.is_covered_by_retainer ? 'Retainer' : 'Out-of-Scope'}
                </span>
              </div>
              <h2 className="mt-3 text-sm font-bold text-[#0B0B0D]">{svc.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4B4B52]">{svc.description}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[#0B0B0D]/8 pt-3 text-xs">
                <span className="uppercase text-[#4B4B52]">Prioritas: {svc.default_priority}</span>
                <span className="font-bold text-[#0B0B0D]">
                  {svc.standard_rate_idr > 0 ? formatIDR(svc.standard_rate_idr) : 'Termasuk Kontrak'}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* MODAL TAMBAH KLIEN */}
      {isAccountModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="new-acc-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="new-acc-title" className="text-lg font-bold">Tambah Account / Klien</h2>
              <button type="button" onClick={() => setIsAccountModalOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="acc-code" className="mb-1 block font-semibold text-[#27272A]">Kode</label>
                  <input id="acc-code" required value={accForm.code} onChange={(e) => setAccForm({ ...accForm, code: e.target.value })} placeholder="ACME" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
                </div>
                <div className="col-span-2">
                  <label htmlFor="acc-name" className="mb-1 block font-semibold text-[#27272A]">Nama Perusahaan</label>
                  <input id="acc-name" required value={accForm.name} onChange={(e) => setAccForm({ ...accForm, name: e.target.value })} placeholder="PT Contoh Nusantara" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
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
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsAccountModalOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isSaving} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">{isSaving ? 'Menyimpan...' : 'Simpan Klien'}</button>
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
              <h2 id="new-con-title" className="text-lg font-bold">Buat Kontrak &amp; Aturan SLA</h2>
              <button type="button" onClick={() => setIsContractModalOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveContract} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="con-acc" className="mb-1 block font-semibold text-[#27272A]">Klien</label>
                <select id="con-acc" required value={conForm.account_id} onChange={(e) => setConForm({ ...conForm, account_id: e.target.value })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.code} · {a.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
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
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsContractModalOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isSaving} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">{isSaving ? 'Menyimpan...' : 'Simpan Kontrak'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
