import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

type Transaction = {
  id: string
  transaction_type: 'INCOME' | 'EXPENSE'
  amount_rvc: number
  description: string
  created_at: string
}

export function FinancePage() {
  // Profile not needed currently
  const [treasury, setTreasury] = useState<number>(0)
  const [totalSalary, setTotalSalary] = useState<number>(0)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [chartData, setChartData] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setIsLoading(true)

    // 1. Fetch all transactions
    const { data: txData } = await supabase
      .from('treasury_transactions')
      .select('*')
      .order('created_at', { ascending: true }) // oldest first for charting

    if (txData) {
      let currentBalance = 0
      const dataPoints: any[] = []

      // Build cumulative chart data
      txData.forEach((t: any) => {
        if (t.transaction_type === 'INCOME') {
          currentBalance += t.amount_rvc
        } else {
          currentBalance -= t.amount_rvc
        }
        
        // Push a data point for each transaction
        dataPoints.push({
          date: new Date(t.created_at).toLocaleDateString(),
          balance: currentBalance,
          amount: t.amount_rvc,
          type: t.transaction_type
        })
      })

      setTreasury(currentBalance)
      setChartData(dataPoints)
      // Reverse for the recent list table (newest first)
      setTransactions([...txData].reverse().slice(0, 5))
    }

    // 2. Fetch total payroll
    const { data: employees } = await supabase
      .from('employee_profiles')
      .select('job_positions(salary_rvc)')
      .eq('is_approved', true)
    
    if (employees) {
      let total = 0
      employees.forEach(emp => {
        const pos = Array.isArray(emp.job_positions) ? emp.job_positions[0] : emp.job_positions
        if (pos && pos.salary_rvc) total += pos.salary_rvc
      })
      setTotalSalary(total)
    }

    setIsLoading(false)
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[#d0b06f]" />
      </div>
    )
  }

  const isDeficit = treasury < totalSalary

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <header>
        <h1 className="font-(--font-display) text-4xl text-white">Company Finance Report</h1>
        <p className="mt-2 text-sm text-white/60">
          Transparent overview of the company's treasury, cash flows, and payroll obligations.
        </p>
      </header>

      {/* METRICS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 flex flex-col justify-center">
          <p className="text-xs font-semibold tracking-widest text-white/40 uppercase mb-2">Total Treasury Balance</p>
          <p className="text-4xl font-(--font-display) text-[#d0b06f]">
            {treasury.toLocaleString()} <span className="text-lg text-white/40">RVC</span>
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 flex flex-col justify-center">
          <p className="text-xs font-semibold tracking-widest text-white/40 uppercase mb-2">Total Monthly Payroll</p>
          <p className="text-4xl font-(--font-display) text-white">
            {totalSalary.toLocaleString()} <span className="text-lg text-white/40">RVC</span>
          </p>
          <p className="text-xs text-white/40 mt-2">Sum of all active employees' base salaries.</p>
        </div>

        <div className={`rounded-3xl border p-8 flex flex-col justify-center items-center text-center ${
          isDeficit ? 'border-red-500/20 bg-red-500/10' : 'border-green-500/20 bg-green-500/10'
        }`}>
          <p className={`text-xs font-bold tracking-widest uppercase mb-4 ${isDeficit ? 'text-red-400' : 'text-green-400'}`}>
            Financial Status
          </p>
          {isDeficit ? (
            <>
              <h2 className="text-3xl font-black text-red-500 mb-2">DEFICIT</h2>
              <p className="text-xs text-red-400/80">Treasury cannot cover the next payroll run.</p>
            </>
          ) : (
            <>
              <h2 className="text-3xl font-black text-green-500 mb-2">HEALTHY</h2>
              <p className="text-xs text-green-400/80">Treasury is sufficient for operations.</p>
            </>
          )}
        </div>
      </div>

      {/* CHART */}
      <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
        <h2 className="mb-8 text-sm font-semibold tracking-widest text-white/80 uppercase">
          Treasury Growth Over Time
        </h2>
        
        {chartData.length > 0 ? (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d0b06f" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#d0b06f" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis 
                  dataKey="date" 
                  stroke="#ffffff40" 
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="#ffffff40" 
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `${value / 1000}k`}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#050607', borderColor: '#ffffff20', borderRadius: '12px' }}
                  itemStyle={{ color: '#d0b06f' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="balance" 
                  stroke="#d0b06f" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorBalance)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-40 items-center justify-center border border-dashed border-white/10 rounded-xl">
            <p className="text-sm text-white/40">Not enough data to display chart.</p>
          </div>
        )}
      </div>

      {/* RECENT TRANSACTIONS */}
      <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
        <h2 className="mb-6 text-sm font-semibold tracking-widest text-white/80 uppercase">
          Recent Transactions
        </h2>
        
        {transactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-white/80">
              <thead className="border-b border-white/10 text-[10px] tracking-widest text-white/40 uppercase">
                <tr>
                  <th className="pb-4 font-medium">Date</th>
                  <th className="pb-4 font-medium">Description</th>
                  <th className="pb-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {transactions.map(t => (
                  <tr key={t.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-4 text-white/60">
                      {new Date(t.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 font-medium text-white">
                      {t.description}
                    </td>
                    <td className="py-4 text-right font-mono text-base font-bold">
                      {t.transaction_type === 'INCOME' ? (
                        <span className="text-green-400">+{t.amount_rvc.toLocaleString()} RVC</span>
                      ) : (
                        <span className="text-red-400">-{t.amount_rvc.toLocaleString()} RVC</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-white/40">No recent transactions.</p>
        )}
      </div>

    </div>
  )
}
