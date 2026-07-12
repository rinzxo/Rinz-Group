import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import type { JobPosition } from '../../types/member'
import { getSeniority } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

type Employee = {
  id: string
  name: string
  email: string
  level: number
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

export function AdminDashboardPage() {
  const { showAlert } = useUI()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [employeeStats, setEmployeeStats] = useState<any>(null)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setIsLoading(true)
    const { data: empData } = await supabase.from('employee_profiles').select('*, payment_channels(name)').order('created_at', { ascending: false })
    const { data: posData } = await supabase.from('job_positions').select('*').order('category').order('title')
    
    if (empData) setEmployees(empData)
    if (posData) setPositions(posData)
    setIsLoading(false)
  }

  const handleViewProfile = async (emp: Employee) => {
    setSelectedEmployee(emp)
    setEmployeeStats(null)
    const { data } = await supabase.rpc('get_employee_stats', { p_emp_id: emp.id })
    if (data) setEmployeeStats(data)
  }

  const handleApprove = async (id: string) => {
    const { error } = await supabase.from('employee_profiles').update({ is_approved: true }).eq('id', id)
    if (error) {
      await showAlert('Error approving employee: ' + error.message, 'Error')
      return
    }
    setEmployees(prev => prev.map(e => e.id === id ? { ...e, is_approved: true } : e))
  }

  const handlePromote = async (id: string, newPositionId: string) => {
    const { error } = await supabase.from('employee_profiles').update({ position_id: newPositionId }).eq('id', id)
    if (error) {
      await showAlert('Error updating position: ' + error.message, 'Error')
      return
    }
    setEmployees(prev => prev.map(e => e.id === id ? { ...e, position_id: newPositionId } : e))
  }

  if (isLoading) {
    return <div>Loading...</div>
  }

  const pendingEmployees = employees.filter(e => !e.is_approved)
  const activeEmployees = employees.filter(e => e.is_approved)

  return (
    <div className="space-y-12">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">HR Management</h1>
        <p className="mt-2 text-sm text-white/60">Manage employee accounts and positions.</p>
      </div>

      {/* Pending Approvals */}
      {pendingEmployees.length > 0 && (
        <div className="rounded-3xl border border-red-500/20 bg-red-500/5 p-6 sm:p-8">
          <h2 className="mb-6 text-sm font-semibold tracking-widest text-red-400 uppercase">
            Pending Approvals ({pendingEmployees.length})
          </h2>
          <div className="space-y-4">
            {pendingEmployees.map(emp => (
              <div key={emp.id} className="flex items-center justify-between rounded-2xl bg-black/40 p-4 border border-white/5">
                <div>
                  <p className="font-medium text-white">{emp.name}</p>
                  <p className="text-xs text-white/50">{emp.email}</p>
                </div>
                <button 
                  onClick={() => handleApprove(emp.id)}
                  className="rounded-lg bg-green-500/10 px-4 py-2 text-xs font-semibold text-green-400 hover:bg-green-500/20"
                >
                  Approve
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Roster */}
      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
        <h2 className="mb-6 text-sm font-semibold tracking-widest text-white/80 uppercase">
          Active Roster
        </h2>
        
        {/* Mobile View: Cards */}
        <div className="md:hidden space-y-4 mt-4">
          {activeEmployees.map(emp => {
            const seniority = getSeniority(emp.current_exp)
            return (
              <div key={emp.id} className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col gap-4">
                <div className="flex justify-between items-start cursor-pointer" onClick={() => handleViewProfile(emp)}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#d0b06f]/20 flex items-center justify-center text-[#d0b06f] font-bold text-sm shrink-0 overflow-hidden">
                      {emp.avatar_url ? <img src={emp.avatar_url} className="w-full h-full object-cover" /> : emp.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-white flex items-center gap-1">
                        {emp.name}
                        {emp.is_approved && <VerifiedBadge className="w-4 h-4 ml-0.5" />}
                      </p>
                      <p className="text-xs text-white/40">{emp.email}</p>
                    </div>
                  </div>
                </div>
                <div className="flex justify-between items-center bg-black/20 p-3 rounded-xl border border-white/5">
                   <div>
                     <p className={`text-xs font-bold ${seniority === 'Expert' ? 'text-[#d0b06f]' : 'text-white/80'}`}>{seniority}</p>
                     <p className="text-[10px] text-white/40 uppercase">{emp.current_exp.toLocaleString()} EXP</p>
                   </div>
                   <button onClick={() => handleViewProfile(emp)} className="px-4 py-2 rounded-xl bg-[#d0b06f]/10 text-[#d0b06f] text-xs font-semibold hover:bg-[#d0b06f]/20">Details</button>
                </div>
                <div>
                  <CustomSelect 
                    value={emp.position_id || ''}
                    onChange={(val) => handlePromote(emp.id, val)}
                    options={[
                      { label: '-- Unassigned --', value: '' },
                      ...positions.map(pos => ({ label: `${pos.category} - ${pos.title}`, value: pos.id }))
                    ]}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {/* Desktop View: Table */}
        <div className="hidden md:block overflow-x-auto mt-4">
          <table className="w-full text-left text-sm text-white/80">
            <thead className="border-b border-white/10 text-xs tracking-widest text-white/40 uppercase">
              <tr>
                <th className="pb-4 font-medium">Employee</th>
                <th className="pb-4 font-medium">Seniority (EXP)</th>
                <th className="pb-4 font-medium">Position</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {activeEmployees.map(emp => {
                const seniority = getSeniority(emp.current_exp)
                
                return (
                  <tr key={emp.id} className="hover:bg-white/5 transition-colors group">
                    <td className="py-4 cursor-pointer" onClick={() => handleViewProfile(emp)}>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#d0b06f]/20 flex items-center justify-center text-[#d0b06f] font-bold text-xs shrink-0 overflow-hidden">
                          {emp.avatar_url ? <img src={emp.avatar_url} className="w-full h-full object-cover" /> : emp.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-white group-hover:text-[#d0b06f] transition-colors flex items-center gap-1">
                            {emp.name}
                            {emp.is_approved && <VerifiedBadge className="w-4 h-4 ml-0.5" />}
                          </p>
                          <p className="text-xs text-white/40">{emp.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4">
                      <p className={seniority === 'Expert' ? 'text-[#d0b06f]' : ''}>{seniority}</p>
                      <p className="text-xs text-white/40">{emp.current_exp.toLocaleString()} EXP</p>
                    </td>
                    <td className="py-4 flex gap-2 items-center">
                      <div className="flex-1">
                        <CustomSelect 
                          value={emp.position_id || ''}
                          onChange={(val) => handlePromote(emp.id, val)}
                          options={[
                            { label: '-- Unassigned --', value: '' },
                            ...positions.map(pos => ({ label: `${pos.category} - ${pos.title}`, value: pos.id }))
                          ]}
                        />
                      </div>
                      <button onClick={() => handleViewProfile(emp)} className="ml-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold shrink-0">View</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl rounded-3xl border border-white/10 bg-[#0a0a0a] p-8 shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-start mb-6 shrink-0">
              <div className="flex gap-4 items-center">
                <div className="w-16 h-16 rounded-full bg-[#d0b06f]/20 flex items-center justify-center text-[#d0b06f] font-bold text-2xl shrink-0 overflow-hidden">
                  {selectedEmployee.avatar_url ? <img src={selectedEmployee.avatar_url} className="w-full h-full object-cover" /> : selectedEmployee.name.charAt(0)}
                </div>
                <div>
                  <h2 className="font-(--font-display) text-2xl text-white flex items-center gap-2">
                    {selectedEmployee.name}
                    {selectedEmployee.is_approved && <VerifiedBadge className="w-6 h-6" />}
                  </h2>
                  <p className="text-sm text-white/60">{selectedEmployee.email} • {selectedEmployee.phone_number || 'No Phone'}</p>
                </div>
              </div>
              <button onClick={() => setSelectedEmployee(null)} className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/60 transition-colors">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            
            <div className="overflow-y-auto flex-1 pr-2 space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Total EXP</span>
                  <p className="text-lg font-semibold text-green-400 mt-1">{selectedEmployee.current_exp.toLocaleString()}</p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Total RVC</span>
                  <p className="text-lg font-semibold text-[#d0b06f] mt-1">{selectedEmployee.total_rvc.toLocaleString()}</p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Missions Done</span>
                  <p className="text-lg font-semibold text-blue-400 mt-1">{employeeStats ? employeeStats.missions_completed : '...'}</p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Total Withdrawn</span>
                  <p className="text-lg font-semibold text-purple-400 mt-1">{employeeStats ? employeeStats.total_withdrawn_rvc.toLocaleString() : '...'}</p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold tracking-widest text-white/40 uppercase mb-3">Nomor Registrasi / ID</h3>
                  <div className="w-full h-40 rounded-xl border border-white/10 bg-white/5 flex flex-col items-center justify-center p-4 text-center">
                    {selectedEmployee.nda_signed_at ? (
                      <>
                        <span className="text-[10px] text-[#d0b06f] tracking-widest uppercase mb-3">NDA TERTANDATANGANI</span>
                        <p className="font-mono text-2xl text-white tracking-widest">
                          RNZ-{selectedEmployee.id.substring(0,8).toUpperCase()}
                        </p>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] text-red-400 tracking-widest uppercase mb-3">PENDING</span>
                        <p className="text-sm text-white/40">Belum menandatangani NDA</p>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold tracking-widest text-white/40 uppercase mb-3">Payment Information</h3>
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-4">
                    <div>
                      <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Channel</span>
                      <p className="text-white mt-1">{selectedEmployee.payment_channels?.name || 'Not Set'}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Account Number</span>
                      <p className="text-white mt-1 font-mono">{selectedEmployee.payment_account || 'Not Set'}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
