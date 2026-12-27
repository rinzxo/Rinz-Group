import { useState, useEffect } from 'react'
import { ArrowSquareOut, Receipt, X } from '@phosphor-icons/react'
import { supabase } from '../../services/supabase'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import type { AppRole, JobPosition } from '../../types/member'
import { getSeniority } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

const APP_ROLE_OPTIONS: { value: AppRole; label: string }[] = [
  { value: 'holding_admin', label: 'Holding Admin (Full Access)' },
  { value: 'finance', label: 'Finance & Billing' },
  { value: 'marketing_sales', label: 'Marketing / Sales (CRM)' },
  { value: 'unit_lead', label: 'Unit Lead / PM' },
  { value: 'delivery_staff', label: 'Delivery Staff / Engineer' },
  { value: 'client', label: 'Client Portal' },
]

type Employee = {
  id: string
  name: string
  email: string
  app_role?: AppRole
  current_exp: number
  total_rvc: number
  is_approved: boolean
  position_id: string | null
  phone_number?: string
  payment_account?: string
  avatar_url?: string
  identity_card_url?: string
  nda_signed_at?: string
  payment_channels?: { name: string }
}

type EmployeePayslip = {
  id: string
  position_title: string
  base_salary_idr: number
  incentive_idr: number
  deduction_idr: number
  net_pay_idr: number
  status: 'pending' | 'paid'
  paid_at?: string | null
  proof_url?: string | null
  payroll_runs?: { period_month: string } | { period_month: string }[] | null
}

export function AdminDashboardPage() {
  const { showAlert } = useUI()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [employeeStats, setEmployeeStats] = useState<any>(null)
  const [employeePayslips, setEmployeePayslips] = useState<EmployeePayslip[]>([])
  const [isLoadingPayslips, setIsLoadingPayslips] = useState(false)
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({})
  const [equityMap, setEquityMap] = useState<Record<string, { id?: string; share_pct: number }>>({})
  const [editSharePct, setEditSharePct] = useState('')
  const [isSavingShare, setIsSavingShare] = useState(false)

  useEffect(() => {
    void fetchData()
  }, [])

  useEffect(() => {
    if (!selectedEmployee) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEmployee(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedEmployee])

  const fetchData = async () => {
    setIsLoading(true)
    setLoadError(null)
    const [empRes, posRes, eqRes] = await Promise.all([
      supabase
        .from('employee_profiles')
        .select('*, payment_channels(name)')
        .neq('app_role', 'client')
        .order('created_at', { ascending: false }),
      supabase.from('job_positions').select('*').order('category').order('title'),
      supabase.from('equity_holdings').select('id, employee_id, holder_name, share_pct'),
    ])

    if (empRes.error) {
      setLoadError('Gagal memuat data karyawan: ' + empRes.error.message)
    } else if (empRes.data) {
      setEmployees(empRes.data)
      if (eqRes.data) {
        const nextMap: Record<string, { id?: string; share_pct: number }> = {}
        empRes.data.forEach((emp: Employee) => {
          const found = eqRes.data.find(
            (r: any) =>
              r.employee_id === emp.id ||
              (r.holder_name && emp.name && r.holder_name.trim().toLowerCase() === emp.name.trim().toLowerCase())
          )
          if (found) nextMap[emp.id] = { id: found.id, share_pct: Number(found.share_pct || 0) }
        })
        setEquityMap(nextMap)
      }
    }
    if (posRes.data) setPositions(posRes.data)
    setIsLoading(false)
  }

  const handleViewProfile = async (emp: Employee) => {
    setSelectedEmployee(emp)
    setEmployeeStats(null)
    setEmployeePayslips([])
    setIsLoadingPayslips(true)
    setEditSharePct(String(equityMap[emp.id]?.share_pct ?? 0))
    const [statsRes, slipsRes] = await Promise.all([
      supabase.rpc('get_employee_stats', { p_emp_id: emp.id }),
      supabase
        .from('payroll_items')
        .select(
          'id, position_title, base_salary_idr, incentive_idr, deduction_idr, net_pay_idr, status, paid_at, proof_url, payroll_runs(period_month)'
        )
        .eq('employee_id', emp.id)
        .order('created_at', { ascending: false }),
    ])
    if (statsRes.data) setEmployeeStats(statsRes.data)
    if (!slipsRes.error && slipsRes.data) {
      setEmployeePayslips(slipsRes.data as unknown as EmployeePayslip[])
    }
    setIsLoadingPayslips(false)
  }

  const handleSaveShare = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedEmployee) return
    const pct = Math.min(100, Math.max(0, Number(editSharePct) || 0))
    setIsSavingShare(true)
    try {
      const existing = equityMap[selectedEmployee.id]
      const posTitle = positions.find((p) => p.id === selectedEmployee.position_id)?.title || ''
      if (existing?.id) {
        const { error } = await supabase
          .from('equity_holdings')
          .update({
            employee_id: selectedEmployee.id,
            holder_name: selectedEmployee.name,
            role_label: posTitle,
            share_pct: pct,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
        if (error) throw error
      } else if (pct > 0) {
        const { error } = await supabase.from('equity_holdings').insert([
          {
            employee_id: selectedEmployee.id,
            holder_name: selectedEmployee.name,
            role_label: posTitle,
            share_pct: pct,
          },
        ])
        if (error) throw error
      }
      await fetchData()
      await showAlert(`Kepemilikan saham ${selectedEmployee.name} diperbarui menjadi ${pct}%.`, 'Tersimpan')
    } catch (err: any) {
      await showAlert('Gagal menyimpan porsi saham: ' + err.message, 'Error')
    } finally {
      setIsSavingShare(false)
    }
  }

  const handleApprove = async (id: string) => {
    const { error } = await supabase
      .from('employee_profiles')
      .update({ is_approved: true })
      .eq('id', id)
    if (error) {
      await showAlert('Gagal menyetujui karyawan: ' + error.message, 'Error')
      return
    }
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, is_approved: true } : e)))
  }

  const handleChangeRole = async (id: string, newRole: AppRole) => {
    const { error } = await supabase
      .from('employee_profiles')
      .update({ app_role: newRole })
      .eq('id', id)
    if (error) {
      await showAlert('Gagal memperbarui role akses: ' + error.message, 'Error')
      return
    }
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, app_role: newRole } : e)))
    setSelectedEmployee((prev) => (prev && prev.id === id ? { ...prev, app_role: newRole } : prev))
  }

  const handlePromote = async (id: string, newPositionId: string) => {
    const { error } = await supabase
      .from('employee_profiles')
      .update({ position_id: newPositionId || null })
      .eq('id', id)
    if (error) {
      await showAlert('Gagal memperbarui jabatan: ' + error.message, 'Error')
      return
    }
    setEmployees((prev) =>
      prev.map((e) => (e.id === id ? { ...e, position_id: newPositionId || null } : e))
    )
  }

  const renderAvatar = (url: string | undefined, name: string, size: number) => {
    if (!url || failedAvatars[url]) {
      return <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
    }
    return (
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        onError={() => setFailedAvatars((prev) => ({ ...prev, [url]: true }))}
        className="h-full w-full object-cover"
      />
    )
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-[#4B4B52]">
        Memuat data karyawan...
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[#991B1B]/25 bg-white p-6 text-center text-sm text-[#991B1B]">
        <p className="font-semibold">{loadError}</p>
        <button
          type="button"
          onClick={() => void fetchData()}
          className="mt-4 min-h-[40px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white"
        >
          Coba Lagi
        </button>
      </div>
    )
  }

  const pendingEmployees = employees.filter((e) => !e.is_approved)
  const activeEmployees = employees.filter((e) => e.is_approved)
  const totalBalanceAll = activeEmployees.reduce((sum, e) => sum + (Number(e.total_rvc) || 0), 0)

  const q = searchTerm.trim().toLowerCase()
  const filteredActive = !q
    ? activeEmployees
    : activeEmployees.filter((e) => `${e.name} ${e.email}`.toLowerCase().includes(q))

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* CRM HEADER + INLINE COUNTERS */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Organisasi</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            HR Management
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Kelola akun karyawan, persetujuan, dan pemetaan jabatan terbaru.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">{activeEmployees.length}</p>
            <p className="text-xs text-[#4B4B52]">Karyawan aktif</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">{pendingEmployees.length}</p>
            <p className="text-xs text-[#4B4B52]">Menunggu approval</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold text-[#0B0B0D]">
              Rp {totalBalanceAll.toLocaleString('id-ID')}
            </p>
            <p className="text-xs text-[#4B4B52]">Total saldo tim</p>
          </div>
        </div>
      </header>

      {/* PENDING APPROVALS */}
      {pendingEmployees.length > 0 && (
        <section className="rounded-xl border border-[#0B0B0D]/18 bg-white p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">
            Menunggu Persetujuan ({pendingEmployees.length})
          </h2>
          <div className="divide-y divide-[#0B0B0D]/8">
            {pendingEmployees.map((emp) => (
              <div
                key={emp.id}
                className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-[#0B0B0D]">{emp.name}</p>
                  <p className="text-xs text-[#4B4B52]">{emp.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleApprove(emp.id)}
                  className="min-h-[38px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
                >
                  Approve Akun
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ACTIVE ROSTER */}
      <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5 sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-sm font-bold text-[#0B0B0D]">
            Daftar Karyawan ({filteredActive.length})
          </h2>
          <div>
            <label htmlFor="hr-search" className="sr-only">
              Cari karyawan
            </label>
            <input
              id="hr-search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama atau email..."
              className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-xs text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#0B0B0D] focus:bg-white sm:w-64"
            />
          </div>
        </div>

        {filteredActive.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#4B4B52]">
            Tidak ada karyawan yang cocok dengan pencarian.
          </p>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {filteredActive.map((emp) => {
                const seniority = getSeniority(emp.current_exp)
                return (
                  <article
                    key={emp.id}
                    className="space-y-3 rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5]/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#0B0B0D] text-xs font-bold text-white">
                          {renderAvatar(emp.avatar_url, emp.name, 40)}
                        </div>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 truncate text-sm font-bold text-[#0B0B0D]">
                            {emp.name}
                            {emp.is_approved && <VerifiedBadge className="h-4 w-4 shrink-0" />}
                          </p>
                          <p className="truncate text-xs text-[#4B4B52]">{emp.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleViewProfile(emp)}
                        className="min-h-[36px] shrink-0 rounded-md border border-[#0B0B0D]/18 bg-white px-3 text-xs font-semibold text-[#0B0B0D]"
                      >
                        Detail
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#4B4B52]">
                      <span className="font-semibold text-[#0B0B0D]">{seniority}</span>
                      <span>{emp.current_exp.toLocaleString('id-ID')} EXP</span>
                    </div>

                    <div>
                      <label htmlFor={`pos-m-${emp.id}`} className="sr-only">
                        Jabatan {emp.name}
                      </label>
                      <CustomSelect
                        id={`pos-m-${emp.id}`}
                        size="sm"
                        value={emp.position_id || ''}
                        onChange={(val) => void handlePromote(emp.id, val)}
                        placeholder="Belum ditetapkan"
                        options={[
                          { value: '', label: 'Belum ditetapkan' },
                          ...positions.map((pos) => ({
                            value: pos.id,
                            label: pos.title,
                            sublabel: pos.category,
                          })),
                        ]}
                      />
                    </div>
                  </article>
                )
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#0B0B0D]/10 text-[11px] font-semibold uppercase tracking-wide text-[#4B4B52]">
                  <tr>
                    <th className="pb-3 pr-4">Karyawan</th>
                    <th className="pb-3 pr-4">Senioritas</th>
                    <th className="pb-3 pr-4">Jabatan</th>
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B0B0D]/8">
                  {filteredActive.map((emp) => {
                    const seniority = getSeniority(emp.current_exp)
                    return (
                      <tr key={emp.id} className="transition-colors hover:bg-[#F6F6F5]/70">
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#0B0B0D] text-xs font-bold text-white">
                              {renderAvatar(emp.avatar_url, emp.name, 36)}
                            </div>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1 truncate font-bold text-[#0B0B0D]">
                                {emp.name}
                                {emp.is_approved && <VerifiedBadge className="h-4 w-4 shrink-0" />}
                                {(equityMap[emp.id]?.share_pct ?? 0) > 0 && (
                                  <span className="rounded bg-[#0B0B0D] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    {equityMap[emp.id].share_pct}% Saham
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-xs text-[#4B4B52]">{emp.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <p className="text-xs font-bold text-[#0B0B0D]">{seniority}</p>
                          <p className="text-xs text-[#4B4B52]">
                            {emp.current_exp.toLocaleString('id-ID')} EXP
                          </p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <label htmlFor={`pos-d-${emp.id}`} className="sr-only">
                            Jabatan {emp.name}
                          </label>
                          <div className="max-w-md">
                            <CustomSelect
                              id={`pos-d-${emp.id}`}
                              size="sm"
                              value={emp.position_id || ''}
                              onChange={(val) => void handlePromote(emp.id, val)}
                              placeholder="Belum ditetapkan"
                              options={[
                                { value: '', label: 'Belum ditetapkan' },
                                ...positions.map((pos) => ({
                                  value: pos.id,
                                  label: pos.title,
                                  sublabel: pos.category,
                                })),
                              ]}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => void handleViewProfile(emp)}
                            className="min-h-[38px] rounded-lg border border-[#0B0B0D]/18 bg-white px-3.5 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:text-white"
                          >
                            Lihat
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* EMPLOYEE DETAIL MODAL */}
      {selectedEmployee && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="emp-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#0B0B0D]/12 bg-white text-[#0B0B0D] shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-6 py-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#0B0B0D] text-base font-bold text-white">
                  {renderAvatar(selectedEmployee.avatar_url, selectedEmployee.name, 48)}
                </div>
                <div>
                  <h2 id="emp-detail-title" className="flex items-center gap-1.5 text-lg font-bold text-[#0B0B0D]">
                    {selectedEmployee.name}
                    {selectedEmployee.is_approved && <VerifiedBadge className="h-5 w-5" />}
                  </h2>
                  <p className="text-xs text-[#4B4B52]">
                    {selectedEmployee.email} · {selectedEmployee.phone_number || 'No HP belum diisi'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmployee(null)}
                aria-label="Tutup detail karyawan"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-3.5">
                  <span className="text-[11px] font-semibold text-[#4B4B52]">Total EXP</span>
                  <p className="mt-1 text-base font-bold text-[#0B0B0D]">
                    {selectedEmployee.current_exp.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-3.5">
                  <span className="text-[11px] font-semibold text-[#4B4B52]">Saldo (Rp)</span>
                  <p className="mt-1 text-base font-bold text-[#0B0B0D]">
                    {Number(selectedEmployee.total_rvc || 0).toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-3.5">
                  <span className="text-[11px] font-semibold text-[#4B4B52]">Misi Selesai</span>
                  <p className="mt-1 text-base font-bold text-[#0B0B0D]">
                    {employeeStats ? employeeStats.missions_completed : '...'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-3.5">
                  <span className="text-[11px] font-semibold text-[#4B4B52]">Total Ditarik</span>
                  {(() => {
                    const paidPayroll = employeePayslips
                      .filter((s) => s.status === 'paid')
                      .reduce((sum, s) => sum + Number(s.net_pay_idr || 0), 0)
                    const totalDrawn = Number(employeeStats?.total_withdrawn_rvc || 0) + paidPayroll
                    return (
                      <>
                        <p className="mt-1 text-base font-bold text-[#0B0B0D]">
                          {employeeStats !== null || !isLoadingPayslips
                            ? `Rp ${totalDrawn.toLocaleString('id-ID')}`
                            : '...'}
                        </p>
                        {paidPayroll > 0 && (
                          <p className="mt-0.5 text-[10px] text-[#4B4B52]">
                            Payroll: Rp {paidPayroll.toLocaleString('id-ID')}
                          </p>
                        )}
                      </>
                    )
                  })()}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-[#0B0B0D]/10 bg-white p-4">
                  <p className="text-[11px] font-semibold text-[#4B4B52]">Nomor Registrasi &amp; NDA</p>
                  {selectedEmployee.nda_signed_at ? (
                    <>
                      <p className="mt-2 font-mono text-xl font-bold tracking-wider text-[#0B0B0D]">
                        RNZ-{selectedEmployee.id.substring(0, 8).toUpperCase()}
                      </p>
                      <p className="mt-1 text-xs text-[#4B4B52]">NDA Tertandatangani</p>
                    </>
                  ) : (
                    <p className="mt-2 text-xs font-semibold text-[#991B1B]">
                      Belum menandatangani NDA
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-[#0B0B0D]/10 bg-white p-4">
                  <p className="text-[11px] font-semibold text-[#4B4B52]">Rekening Pencairan</p>
                  <p className="mt-2 text-sm font-bold text-[#0B0B0D]">
                    {selectedEmployee.payment_channels?.name || 'Belum diatur'}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#4B4B52]">
                    {selectedEmployee.payment_account || '-'}
                  </p>
                </div>
              </div>

              {/* RIWAYAT SLIP GAJI (PAYROLL BULANAN) */}
              <div className="rounded-lg border border-[#0B0B0D]/12 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt size={16} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
                    <h3 className="text-xs font-bold text-[#0B0B0D]">Riwayat Slip Gaji (Payroll Bulanan)</h3>
                  </div>
                  <span className="text-[11px] font-semibold text-[#4B4B52]">
                    {employeePayslips.length} slip
                  </span>
                </div>

                {isLoadingPayslips ? (
                  <p className="mt-3 text-xs text-[#4B4B52]">Memuat slip gaji...</p>
                ) : employeePayslips.length === 0 ? (
                  <p className="mt-3 rounded-lg bg-[#F6F6F5] px-3 py-2.5 text-xs text-[#4B4B52]">
                    Belum ada catatan slip gaji payroll untuk karyawan ini.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-[#0B0B0D]/8 rounded-lg border border-[#0B0B0D]/10">
                    {employeePayslips.map((slip) => {
                      const period = Array.isArray(slip.payroll_runs)
                        ? slip.payroll_runs[0]?.period_month || '-'
                        : slip.payroll_runs?.period_month || '-'
                      return (
                        <div
                          key={slip.id}
                          className="flex flex-col justify-between gap-2 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#0B0B0D]">Periode {period}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  slip.status === 'paid'
                                    ? 'bg-[#0B0B0D] text-white'
                                    : 'bg-[#F6F6F5] text-[#4B4B52]'
                                }`}
                              >
                                {slip.status === 'paid' ? 'Lunas' : 'Pending'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#4B4B52]">
                              Pokok Rp {Number(slip.base_salary_idr || 0).toLocaleString('id-ID')}
                              {Number(slip.incentive_idr || 0) > 0 &&
                                ` + Insentif Rp ${Number(slip.incentive_idr).toLocaleString('id-ID')}`}
                              {Number(slip.deduction_idr || 0) > 0 &&
                                ` - Potongan Rp ${Number(slip.deduction_idr).toLocaleString('id-ID')}`}
                            </p>
                            {slip.paid_at && (
                              <p className="text-[10px] text-[#4B4B52]">
                                Dibayar {new Date(slip.paid_at).toLocaleDateString('id-ID')}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 sm:text-right">
                            <span className="font-bold tabular-nums text-[#0B0B0D]">
                              Rp {Number(slip.net_pay_idr || 0).toLocaleString('id-ID')}
                            </span>
                            {slip.proof_url && (
                              <a
                                href={slip.proof_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-[#0B0B0D]/15 px-2 py-1 text-[10px] font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                              >
                                Bukti
                                <ArrowSquareOut size={11} weight="bold" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* ROLE AKSES APLIKASI (APP ROLE) */}
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-4 sm:flex-row sm:items-center">
                <div>
                  <label htmlFor="emp-app-role" className="block text-xs font-bold text-[#0B0B0D]">
                    Role Akses Aplikasi (app_role)
                  </label>
                  <p className="text-[11px] text-[#4B4B52]">
                    Menentukan hak akses modul CRM, Tickets, Work, Billing, Board, dan Admin Panel.
                  </p>
                </div>
                <div className="w-full sm:w-56">
                  <CustomSelect
                    id="emp-app-role"
                    size="sm"
                    value={selectedEmployee.app_role || 'delivery_staff'}
                    onChange={(val) => void handleChangeRole(selectedEmployee.id, val as AppRole)}
                    options={APP_ROLE_OPTIONS}
                  />
                </div>
              </div>

              {/* KEPEMILIKAN SAHAM TERHUBUNG KE AKUN */}
              <form
                onSubmit={handleSaveShare}
                className="flex flex-col justify-between gap-3 rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-4 sm:flex-row sm:items-end"
              >
                <div className="flex-1">
                  <label htmlFor="emp-share-pct" className="block text-xs font-bold text-[#0B0B0D]">
                    Kepemilikan Saham Akun Ini (%)
                  </label>
                  <p className="text-[11px] text-[#4B4B52]">
                    Pemegang saham dapat memantau pertumbuhan bisnis di Dashboard &amp; Finance. Direktur &gt; 51% otomatis mendapat hak tagihan.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="emp-share-pct"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={editSharePct}
                    onChange={(e) => setEditSharePct(e.target.value)}
                    className="min-h-[40px] w-24 rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm font-bold text-[#0B0B0D]"
                  />
                  <button
                    type="submit"
                    disabled={isSavingShare}
                    className="min-h-[40px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                  >
                    {isSavingShare ? '...' : 'Simpan Saham'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
