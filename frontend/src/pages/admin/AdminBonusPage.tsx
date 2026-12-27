import { useState, useEffect } from 'react'
import { PaperPlaneTilt } from '@phosphor-icons/react'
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
    void fetchEmployees()
  }, [])

  const fetchEmployees = async () => {
    setIsLoading(true)
    const { data } = await supabase
      .from('employee_profiles')
      .select('id, name, email, total_rvc, job_positions(title)')
      .eq('is_approved', true)
      .neq('app_role', 'client')
      .order('name')
    if (data) setEmployees(data)
    setIsLoading(false)
  }

  const handleSendBonus = async (e: React.FormEvent) => {
    e.preventDefault()

    const isNegative = amountStr.startsWith('-')
    const raw = amountStr.replace(/[^0-9]/g, '')
    const amount = raw ? parseInt(raw, 10) * (isNegative ? -1 : 1) : 0

    if (!selectedEmp || amount === 0) return
    const ok = await showConfirm(
      `Kirim penyesuaian saldo ${amount > 0 ? '+' : ''}Rp ${amount.toLocaleString('id-ID')} ke karyawan ini?`,
      'Konfirmasi Bonus / Koreksi'
    )
    if (!ok) return

    setIsSubmitting(true)
    const emp = employees.find((item) => item.id === selectedEmp)
    if (emp) {
      const { error } = await supabase.rpc('admin_give_bonus', {
        target_employee: selectedEmp,
        amount,
      })

      if (error) {
        await showAlert('Gagal mengirim bonus: ' + error.message, 'Error')
      } else {
        await showAlert('Bonus / penyesuaian saldo berhasil dikirim.', 'Berhasil')
        setAmountStr('')
        setNote('')
        await fetchEmployees()
      }
    }
    setIsSubmitting(false)
  }

  if (isLoading && !employees.length) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-[#4B4B52]">
        Memuat daftar karyawan...
      </div>
    )
  }

  const activeEmp = employees.find((e) => e.id === selectedEmp)

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-16">
      <header className="border-b border-[#0B0B0D]/10 pb-6">
        <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Keuangan</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
          Bonus &amp; Koreksi Saldo
        </h1>
        <p className="mt-1 text-xs text-[#4B4B52]">
          Kirim bonus Rupiah langsung atau lakukan potongan saldo pada akun karyawan tertentu.
        </p>
      </header>

      <form
        onSubmit={handleSendBonus}
        className="space-y-5 rounded-xl border border-[#0B0B0D]/10 bg-white p-6"
      >
        <div>
          <label htmlFor="bonus-emp" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
            Pilih Karyawan
          </label>
          <CustomSelect
            id="bonus-emp"
            required
            value={selectedEmp}
            onChange={(val) => setSelectedEmp(val)}
            placeholder="Pilih karyawan..."
            options={employees.map((emp) => ({
              value: emp.id,
              label: emp.name,
              sublabel: `${emp.job_positions?.title || 'Tanpa Jabatan'} · Saldo: Rp ${Number(emp.total_rvc || 0).toLocaleString('id-ID')}`,
            }))}
          />
        </div>

        {activeEmp && (
          <div className="flex items-center justify-between rounded-lg border border-[#0B0B0D]/8 bg-[#F6F6F5] px-4 py-3 text-xs">
            <span className="text-[#4B4B52]">Saldo saat ini ({activeEmp.name})</span>
            <span className="font-bold tabular-nums text-[#0B0B0D]">
              Rp {Number(activeEmp.total_rvc || 0).toLocaleString('id-ID')}
            </span>
          </div>
        )}

        <div>
          <label htmlFor="bonus-amount" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
            Nominal (Rp)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-semibold text-[#4B4B52]">
              Rp
            </span>
            <input
              id="bonus-amount"
              required
              type="text"
              placeholder="50.000 (gunakan tanda minus untuk potongan)"
              value={amountStr}
              onChange={(e) => {
                const val = e.target.value
                const isNegative = val.startsWith('-')
                const raw = val.replace(/[^0-9]/g, '')
                const formatted = raw ? parseInt(raw, 10).toLocaleString('id-ID') : ''
                setAmountStr(
                  isNegative && formatted ? '-' + formatted : isNegative ? '-' : formatted
                )
              }}
              className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] py-2 pr-3.5 pl-10 text-sm font-bold tabular-nums text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
            />
          </div>
          <p className="mt-1 text-[11px] text-[#4B4B52]">
            Masukkan angka positif untuk bonus, atau awali dengan minus (-) untuk pemotongan saldo.
          </p>
        </div>

        <div>
          <label htmlFor="bonus-note" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
            Catatan / Alasan (Opsional)
          </label>
          <input
            id="bonus-note"
            type="text"
            placeholder="Contoh: Bonus penyelesaian proyek klien tepat waktu"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={
            isSubmitting || !selectedEmp || !amountStr || amountStr === '-' || amountStr === '0'
          }
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white transition-colors hover:bg-[#27272A] disabled:opacity-45"
        >
          <PaperPlaneTilt size={15} weight="bold" aria-hidden="true" />
          {isSubmitting ? 'Memproses...' : 'Kirim Bonus / Penyesuaian'}
        </button>
      </form>
    </div>
  )
}
