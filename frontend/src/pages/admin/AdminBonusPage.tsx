import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

export function AdminBonusPage() {
  const { showAlert, showConfirm } = useUI()
  const [employees, setEmployees] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [selectedEmp, setSelectedEmp] = useState('')
  const [amountStr, setAmountStr] = useState('')
  const [note, setNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    fetchEmployees()
  }, [])

  const fetchEmployees = async () => {
    setIsLoading(true)
    const { data } = await supabase
      .from('employee_profiles')
      .select('id, name, email, total_rvc, job_positions(title)')
      .eq('is_approved', true)
      .order('name')
    if (data) setEmployees(data)
    setIsLoading(false)
  }

  const handleSendBonus = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Parse the amount string, preserving negative sign if present
    const isNegative = amountStr.startsWith('-')
    const raw = amountStr.replace(/[^0-9]/g, '')
    const amount = raw ? parseInt(raw, 10) * (isNegative ? -1 : 1) : 0

    if (!selectedEmp || amount === 0) return
    if (!await showConfirm(`Are you sure you want to send ${amount > 0 ? '+' : ''}${amount.toLocaleString('id-ID')} RVC to this employee?`, 'Confirm Bonus')) return

    setIsSubmitting(true)
    const emp = employees.find(e => e.id === selectedEmp)
    if (emp) {
      const { error } = await supabase.rpc('admin_give_bonus', {
        target_employee: selectedEmp,
        amount: amount
      })

      if (error) {
        await showAlert('Error sending bonus: ' + error.message, 'Error')
      } else {
        await showAlert('Bonus sent successfully! (Note: DB limits apply)', 'Success')
        setAmountStr('')
        setNote('')
        await fetchEmployees() // refresh balances
      }
    }
    setIsSubmitting(false)
  }

  if (isLoading && !employees.length) return <div>Loading...</div>

  return (
    <div className="max-w-2xl">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Direct Bonus</h1>
        <p className="mt-2 text-sm text-white/60">Send immediate RVC bonuses or make deductions to specific employees.</p>
      </div>

      <form onSubmit={handleSendBonus} className="mt-8 space-y-6 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
        <div>
          <label className="block text-xs font-medium text-white/60 mb-2">Select Employee</label>
          <CustomSelect
            required
            value={selectedEmp}
            onChange={val => setSelectedEmp(val)}
            options={[
              { label: '-- Choose Employee --', value: '' },
              ...employees.map(emp => ({ label: `${emp.name} (${emp.job_positions?.title || 'No Position'}) - Bal: ${emp.total_rvc} RVC`, value: emp.id }))
            ]}
            className="w-full"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-white/60 mb-2">Amount (RVC)</label>
          <input
            required
            type="text"
            placeholder="e.g. 5.000 (Use negative for deduction)"
            value={amountStr}
            onChange={e => {
              const val = e.target.value
              const isNegative = val.startsWith('-')
              const raw = val.replace(/[^0-9]/g, '')
              const formatted = raw ? parseInt(raw, 10).toLocaleString('id-ID') : ''
              setAmountStr(isNegative && formatted ? '-' + formatted : (isNegative ? '-' : formatted))
            }}
            className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none focus:border-[#d0b06f]"
          />
          <p className="mt-1 text-[10px] text-white/40">Enter a positive number for bonus, negative for deduction.</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-white/60 mb-2">Note / Reason (Optional)</label>
          <input
            type="text"
            placeholder="e.g. Excellent presentation in meeting"
            value={note}
            onChange={e => setNote(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none focus:border-[#d0b06f]"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !selectedEmp || !amountStr || amountStr === '-' || amountStr === '0'}
          className="w-full rounded-xl bg-[#d0b06f]/20 py-4 text-sm font-bold tracking-widest text-[#d0b06f] uppercase transition-colors hover:bg-[#d0b06f]/30 disabled:opacity-50"
        >
          {isSubmitting ? 'Processing...' : 'Send Direct Bonus'}
        </button>
      </form>
    </div>
  )
}
