import { useState, useEffect } from 'react'
import { useMember } from '../../context/MemberContext'
import { getSeniority } from '../../types/member'
import { Link } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import { useUI } from '../../context/UIContext'

export function DashboardPage() {
  const { profile, briefs, refreshProfile } = useMember()
  const { showAlert } = useUI()
  
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState<number | ''>('')
  const [isWithdrawing, setIsWithdrawing] = useState(false)

  useEffect(() => {
    if (profile) {
      fetchWithdrawals()
    }
  }, [profile])

  const fetchWithdrawals = async () => {
    const { data } = await supabase.from('withdrawals').select('*').eq('employee_id', profile!.id).order('created_at', { ascending: false }).limit(5)
    if (data) setWithdrawals(data)
  }

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || typeof withdrawAmount !== 'number' || withdrawAmount <= 0) return

    if (withdrawAmount > profile.totalRVC) {
      await showAlert('Insufficient RVC balance', 'Withdrawal Failed')
      return
    }

    setIsWithdrawing(true)
    try {
      const { error } = await supabase.rpc('request_withdrawal', { p_amount: withdrawAmount })
      if (error) throw error
      
      await showAlert('Withdrawal request submitted successfully!', 'Success')
      setIsWithdrawModalOpen(false)
      setWithdrawAmount('')
      await refreshProfile()
      await fetchWithdrawals()
    } catch (err: any) {
      await showAlert('Withdrawal failed: ' + err.message, 'Error')
    } finally {
      setIsWithdrawing(false)
    }
  }

  // We are guaranteed to have a profile since MemberLayout checks it
  if (!profile) return null

  const activeBriefs = briefs.filter((b) => b.status === 'in_progress')
  
  // Calculate EXP percentage for seniority
  // Seniority levels: Junior (0 - 2000), Senior (2000 - 8000), Expert (8000+)
  const seniority = getSeniority(profile.currentExp)
  
  let targetExp = 2000
  let prevExp = 0
  
  if (seniority === 'Junior') {
    targetExp = 2000
    prevExp = 0
  } else if (seniority === 'Senior') {
    targetExp = 8000
    prevExp = 2000
  } else {
    targetExp = 8000
    prevExp = 8000
  }
  
  const expProgress = seniority === 'Expert' 
    ? 100 
    : Math.min(100, Math.max(0, ((profile.currentExp - prevExp) / (targetExp - prevExp)) * 100))

  return (
    <div className="space-y-8">
      {/* HEADER / PROFILE SUMMARY */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium tracking-[0.2em] text-[#d0b06f] uppercase">
            {profile.position ? `${seniority} ${profile.position.title}` : 'Unassigned Position'}
          </p>
          <h1 className="mt-1 font-(--font-display) text-3xl tracking-[-0.02em] text-white sm:text-4xl flex items-center gap-2">
            Welcome back, {profile.name.split(' ')[0]}
            {profile.is_approved && <VerifiedBadge className="w-8 h-8 ml-1" />}
          </h1>
          <p className="mt-2 text-sm text-white/60">
            {profile.position?.category || 'No Category'} • {profile.currentExp.toLocaleString()} Total EXP
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* EXP BAR WIDGET */}
        <div className="md:col-span-2 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <svg width="120" height="120" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
            </svg>
          </div>
          <h3 className="text-xs font-semibold tracking-widest text-white/50 uppercase mb-6">
            Seniority Progress
          </h3>
          <div className="flex justify-between items-end mb-3">
            <div>
              <p className="font-(--font-display) text-2xl text-white">
                {seniority === 'Junior' ? 'Senior' : seniority === 'Senior' ? 'Expert' : 'Max Seniority Reached'}
              </p>
              {seniority !== 'Expert' && (
                <p className="text-xs text-white/40 mt-1">
                  {(targetExp - profile.currentExp).toLocaleString()} EXP needed
                </p>
              )}
              {seniority === 'Expert' && (
                <p className="text-xs text-white/40 mt-1">
                  Awaiting Executive Promotion
                </p>
              )}
            </div>
            <p className="font-mono text-sm text-[#d0b06f]">
              {expProgress.toFixed(1)}%
            </p>
          </div>
          
          <div className="h-3 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
            <div 
              className="h-full bg-linear-to-r from-[#d0b06f]/40 to-[#d0b06f] rounded-full transition-all duration-1000 ease-out"
              style={{ width: `${expProgress}%` }}
            />
          </div>
        </div>

        {/* BALANCE WIDGET */}
        <div className="rounded-3xl border border-[#d0b06f]/20 bg-[#d0b06f]/5 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold tracking-widest text-[#d0b06f]/70 uppercase mb-2">
              Available Balance
            </h3>
            <p className="font-(--font-display) text-4xl text-white">
              <span className="text-xl text-[#d0b06f]">RVC</span> {profile.totalRVC.toLocaleString()}
            </p>
            <p className="text-xs text-white/40 mt-2 mb-4">
              ≈ Rp {(profile.totalRVC * 10).toLocaleString('id-ID')}
            </p>

            {withdrawals.length > 0 && (
              <div className="space-y-2 mt-4 pt-4 border-t border-[#d0b06f]/10">
                <p className="text-[10px] font-bold tracking-widest text-[#d0b06f]/50 uppercase mb-2">Recent Withdrawals</p>
                {withdrawals.slice(0, 2).map((w) => (
                  <div key={w.id} className="flex justify-between items-center text-xs">
                    <span className="text-white/60">{new Date(w.created_at).toLocaleDateString()}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-white">RVC {w.amount_rvc}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider font-bold ${
                        w.status === 'pending' ? 'bg-blue-500/20 text-blue-400' :
                        w.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                        'bg-red-500/20 text-red-400'
                      }`}>
                        {w.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button 
            onClick={async () => {
              if (!profile.paymentChannelId) {
                await showAlert('Please complete your Payment Information in your Profile before withdrawing.', 'Payment Info Missing')
                return
              }
              setIsWithdrawModalOpen(true)
            }}
            className="mt-6 w-full rounded-xl bg-[#d0b06f]/10 py-3 text-xs font-semibold tracking-widest text-[#d0b06f] uppercase transition-colors hover:bg-[#d0b06f]/20 border border-[#d0b06f]/20"
          >
            Withdraw
          </button>
        </div>
      </div>

      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0a0a0a] p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-[#d0b06f] to-transparent opacity-50"></div>
            
            <h2 className="font-(--font-display) text-2xl text-white mb-2">Withdraw RVC</h2>
            <p className="text-sm text-white/60 mb-6">Enter the amount of RVC you want to convert to IDR.</p>
            
            <div className="bg-[#d0b06f]/5 border border-[#d0b06f]/20 rounded-2xl p-4 mb-6">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-white/60">Available RVC</span>
                <span className="text-white font-bold">{profile.totalRVC.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/60">Conversion Rate</span>
                <span className="text-[#d0b06f] font-bold">1 RVC = Rp 10</span>
              </div>
            </div>

            <form onSubmit={handleWithdraw} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold tracking-widest text-white/40 uppercase mb-2">Amount to Withdraw</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 font-bold">RVC</span>
                  <input 
                    type="number" 
                    min="100"
                    max={profile.totalRVC}
                    required
                    value={withdrawAmount}
                    onChange={e => setWithdrawAmount(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-xl bg-black/60 border border-white/10 pl-14 pr-4 py-3 text-lg text-white outline-none focus:border-[#d0b06f] transition-colors"
                    placeholder="0"
                  />
                </div>
                {typeof withdrawAmount === 'number' && withdrawAmount > 0 && (
                  <p className="text-xs text-[#d0b06f] mt-2 text-right">
                    You will receive: Rp {(withdrawAmount * 10).toLocaleString('id-ID')}
                  </p>
                )}
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-semibold text-white transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isWithdrawing || !withdrawAmount || withdrawAmount <= 0 || withdrawAmount > profile.totalRVC}
                  className="flex-1 py-3 rounded-xl bg-[#d0b06f] hover:bg-[#d0b06f]/80 disabled:opacity-50 disabled:hover:bg-[#d0b06f] text-sm font-semibold text-black transition-colors"
                >
                  {isWithdrawing ? 'Processing...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ACTIVE BRIEFS */}
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-sm font-semibold tracking-widest text-white/80 uppercase">
              Active Missions
            </h2>
            <Link to="/missions" className="text-xs text-[#d0b06f] hover:underline">
              View All
            </Link>
          </div>

          {activeBriefs.length > 0 ? (
            <div className="space-y-4">
              {activeBriefs.map(brief => (
                <div key={brief.id} className="p-4 rounded-2xl bg-black/20 border border-white/5">
                  <h4 className="font-semibold text-white mb-1">{brief.title}</h4>
                  <p className="text-xs text-white/50 mb-3">{brief.deadline}</p>
                  <div className="flex gap-3">
                    <span className="text-[10px] tracking-wider text-green-400 bg-green-400/10 px-2 py-1 rounded-md">
                      +{brief.rewardExp} EXP
                    </span>
                    <span className="text-[10px] tracking-wider text-[#d0b06f] bg-[#d0b06f]/10 px-2 py-1 rounded-md">
                      +RVC {brief.rewardRVC}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center border border-dashed border-white/10 rounded-2xl">
              <p className="text-sm text-white/40">No active missions right now.</p>
              <Link to="/missions" className="mt-2 inline-block text-xs text-[#d0b06f] hover:underline">
                Browse available missions
              </Link>
            </div>
          )}
        </div>

        {/* JOB GUIDES WIDGET */}
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-sm font-semibold tracking-widest text-white/80 uppercase">
              Job Guides
            </h2>
            <Link to="/guides" className="text-xs text-[#d0b06f] hover:underline">
              Open Guides
            </Link>
          </div>
          
          <div className="space-y-4">
            <div className="p-4 rounded-2xl border border-[#d0b06f]/30 bg-[#d0b06f]/5">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#d0b06f]/20 text-[#d0b06f]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path>
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-[#d0b06f] tracking-widest uppercase mb-1">Manuals & SOPs</p>
                  <p className="text-sm text-white/80">Read your assigned job guides to understand your responsibilities.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
