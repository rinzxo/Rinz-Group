import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import { useUI } from '../../context/UIContext'
import { useMember } from '../../context/MemberContext'

type Transaction = {
  id: string
  transaction_type: 'INCOME' | 'EXPENSE'
  amount_rvc: number
  description: string
  created_at: string
  created_by: string
  creator?: { name: string }
}

export function AdminTreasuryPage() {
  const { showAlert } = useUI()
  const { profile } = useMember()
  const [balance, setBalance] = useState<number>(0)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [isLoading, setIsLoading] = useState(true)
  
  // Form State
  const [isSaving, setIsSaving] = useState(false)
  const [type, setType] = useState<'INCOME' | 'EXPENSE'>('INCOME')
  const [amount, setAmount] = useState<number | ''>('')
  const [description, setDescription] = useState('')

  // Determine if they have access to save (Chairman or Finance Auditor)
  const isChairman = (profile?.level ?? 0) >= 10
  const isFinanceAuditor = profile?.position?.title?.toLowerCase().includes('finance') || profile?.position?.title?.toLowerCase().includes('auditor')
  const canEdit = isChairman || isFinanceAuditor

  useEffect(() => {
    fetchLedger()
  }, [])

  const fetchLedger = async () => {
    setIsLoading(true)
    const { data } = await supabase
      .from('treasury_transactions')
      .select('*, creator:employee_profiles(name)')
      .order('created_at', { ascending: false })
      
    if (data) {
      // @ts-ignore mapping inner join
      const formatted = data.map(t => ({
        ...t,
        creator: Array.isArray(t.creator) ? t.creator[0] : t.creator
      }))
      setTransactions(formatted)
      
      // Calculate total balance
      let total = 0
      formatted.forEach(t => {
        if (t.transaction_type === 'INCOME') total += t.amount_rvc
        else total -= t.amount_rvc
      })
      setBalance(total)
    }
    setIsLoading(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    if (!amount || amount <= 0) {
      await showAlert('Enter a valid amount', 'Validation Error')
      return
    }
    if (!description) {
      await showAlert('Enter a description', 'Validation Error')
      return
    }
      
    setIsSaving(true)
    
    const { error } = await supabase
      .from('treasury_transactions')
      .insert({
        transaction_type: type,
        amount_rvc: Number(amount),
        description,
        created_by: profile.id
      })
      
    if (error) {
      await showAlert('Failed to log transaction: ' + error.message, 'Error')
    } else {
      await showAlert('Transaction logged successfully!', 'Success')
      setAmount('')
      setDescription('')
      fetchLedger()
    }
    setIsSaving(false)
  }

  if (isLoading) return <div>Loading...</div>

  if (!canEdit) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4">
        <h2 className="text-xl font-semibold text-white">Access Denied</h2>
        <p className="text-white/60">Only Chairman and Finance Auditors can manage the Treasury Ledger.</p>
      </div>
    )
  }

  return (
    <div className="space-y-12">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Company Treasury Ledger</h1>
        <p className="mt-2 text-sm text-white/60">Manage cash flow and view transaction history.</p>
      </div>

      {/* Balance Overview */}
      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-white/40 uppercase mb-2">Total Balance</p>
          <p className="text-4xl font-(--font-display) text-[#d0b06f]">
            {balance.toLocaleString()} <span className="text-lg text-white/40">RVC</span>
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* ADD TRANSACTION FORM */}
        <div className="lg:col-span-1 space-y-6">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="mb-6 text-sm font-semibold tracking-widest text-white/80 uppercase">
              Log Transaction
            </h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase mb-2">Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    type="button" 
                    onClick={() => setType('INCOME')}
                    className={`rounded-xl px-4 py-3 text-xs font-bold transition-colors border ${
                      type === 'INCOME' ? 'bg-green-500/20 text-green-400 border-green-500/50' : 'bg-black/40 text-white/40 border-white/10 hover:border-white/30'
                    }`}
                  >
                    INCOME (+)
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setType('EXPENSE')}
                    className={`rounded-xl px-4 py-3 text-xs font-bold transition-colors border ${
                      type === 'EXPENSE' ? 'bg-red-500/20 text-red-400 border-red-500/50' : 'bg-black/40 text-white/40 border-white/10 hover:border-white/30'
                    }`}
                  >
                    EXPENSE (-)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase mb-2">Amount (RVC)</label>
                <input 
                  type="number" 
                  value={amount}
                  onChange={e => setAmount(Number(e.target.value) || '')}
                  placeholder="e.g. 50000"
                  className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 font-mono text-white outline-none focus:border-[#d0b06f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase mb-2">Description / Memo</label>
                <input 
                  type="text" 
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="e.g. Pembayaran Client X"
                  className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-sm text-white outline-none focus:border-[#d0b06f]"
                />
              </div>

              <button 
                type="submit" 
                disabled={isSaving}
                className="w-full mt-4 rounded-xl bg-[#d0b06f] hover:bg-[#d0b06f]/80 px-4 py-3 text-sm font-bold text-black transition-colors disabled:opacity-50"
              >
                {isSaving ? 'Logging...' : 'Save Transaction'}
              </button>
            </form>
          </div>
        </div>

        {/* LEDGER TABLE */}
        <div className="lg:col-span-2">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 h-full">
            <h2 className="mb-6 text-sm font-semibold tracking-widest text-white/80 uppercase">
              Transaction History
            </h2>
            
            {transactions.length === 0 ? (
              <div className="text-center p-8 border border-dashed border-white/20 rounded-2xl bg-black/40 text-white/40 text-sm">
                No transactions found.
              </div>
            ) : (
              <>
                {/* Mobile View: Cards */}
                <div className="md:hidden space-y-4">
                  {transactions.map(t => (
                    <div key={t.id} className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-white font-medium text-sm leading-tight">{t.description}</p>
                          <p className="text-[10px] text-white/40 mt-1">{new Date(t.created_at).toLocaleString()} • by {t.creator?.name || 'Unknown'}</p>
                        </div>
                        <div className="text-right font-mono text-base font-semibold shrink-0 ml-4">
                          {t.transaction_type === 'INCOME' ? (
                            <span className="text-green-400">+{t.amount_rvc.toLocaleString()}</span>
                          ) : (
                            <span className="text-red-400">-{t.amount_rvc.toLocaleString()}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop View: Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm text-white/80">
                    <thead className="border-b border-white/10 text-[10px] tracking-widest text-white/40 uppercase">
                      <tr>
                        <th className="pb-4 font-medium">Date & Time</th>
                        <th className="pb-4 font-medium">Description</th>
                        <th className="pb-4 font-medium text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {transactions.map(t => (
                        <tr key={t.id} className="hover:bg-white/5 transition-colors">
                          <td className="py-4 pr-4">
                            <p className="text-white whitespace-nowrap">{new Date(t.created_at).toLocaleDateString()}</p>
                            <p className="text-[10px] text-white/40 whitespace-nowrap">{new Date(t.created_at).toLocaleTimeString()} • by {t.creator?.name || 'Unknown'}</p>
                          </td>
                          <td className="py-4 px-2">
                            <p className="text-white font-medium">{t.description}</p>
                          </td>
                          <td className="py-4 pl-4 text-right font-mono text-base font-semibold whitespace-nowrap">
                            {t.transaction_type === 'INCOME' ? (
                              <span className="text-green-400">+{t.amount_rvc.toLocaleString()}</span>
                            ) : (
                              <span className="text-red-400">-{t.amount_rvc.toLocaleString()}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
