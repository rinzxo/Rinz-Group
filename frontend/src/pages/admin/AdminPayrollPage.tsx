import { useState, useEffect, useMemo } from 'react'
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  Check,
  Money,
  UploadSimple,
  X,
} from '@phosphor-icons/react'
import { supabase } from '../../services/supabase'
import { useUI } from '../../context/UIContext'
import { uploadToCloudinary } from '../../services/cloudinary'
import { sendPushNotification } from '../../services/notify'
import { fetchMonthlyAttendanceCounts } from '../../services/attendance'

type PayrollRun = {
  id: string
  period_month: string
  status: 'draft' | 'paid'
  notes?: string
}

type PayrollItem = {
  id: string
  payroll_run_id: string
  employee_id: string
  position_title: string
  base_salary_idr: number
  incentive_idr: number
  deduction_idr: number
  net_pay_idr: number
  status: 'pending' | 'paid'
  paid_at?: string | null
  proof_url?: string | null
  notes?: string
  employee_profiles?: {
    name: string
    email: string
    payment_account?: string | null
    payment_channels?: { name: string } | null
  } | null
}

type RowEdit = {
  base: string
  incentive: string
  deduction: string
  notes: string
}

function parseIdr(val: string): number {
  const raw = val.replace(/[^0-9]/g, '')
  return raw ? parseInt(raw, 10) : 0
}

function fmtInput(val: number | string | undefined): string {
  const num = typeof val === 'number' ? val : parseIdr(val || '')
  return num > 0 ? num.toLocaleString('id-ID') : ''
}

function currentYearMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function AdminPayrollPage() {
  const { showAlert } = useUI()
  const [periodMonth, setPeriodMonth] = useState(currentYearMonth)
  const [run, setRun] = useState<PayrollRun | null>(null)
  const [items, setItems] = useState<PayrollItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [setupError, setSetupError] = useState<string | null>(null)

  const [edits, setEdits] = useState<Record<string, RowEdit>>({})
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({})
  const [attendanceMap, setAttendanceMap] = useState<Record<string, { presentDays: number; completedDays: number }>>({})

  // Pay modal
  const [payingItem, setPayingItem] = useState<PayrollItem | null>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [syncCashflow, setSyncCashflow] = useState(true)
  const [isPaying, setIsPaying] = useState(false)

  useEffect(() => {
    void loadPeriod(periodMonth)
  }, [periodMonth])

  useEffect(() => {
    if (!payingItem) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPayingItem(null)
        setProofFile(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [payingItem])

  const loadPeriod = async (month: string) => {
    setIsLoading(true)
    setSetupError(null)
    setEdits({})

    const { data: runRow, error: runErr } = await supabase
      .from('payroll_runs')
      .select('*')
      .eq('period_month', month)
      .maybeSingle()

    if (runErr) {
      setSetupError(
        runErr.message.includes('does not exist')
          ? 'Tabel payroll belum dibuat di Supabase. Jalankan supabase_payroll_system.sql terlebih dahulu.'
          : runErr.message
      )
      setRun(null)
      setItems([])
      setIsLoading(false)
      return
    }

    if (!runRow) {
      setRun(null)
      setItems([])
      setIsLoading(false)
      return
    }

    setRun(runRow as PayrollRun)
    const [{ data: itemRows }, attCounts] = await Promise.all([
      supabase
        .from('payroll_items')
        .select('*, employee_profiles(name, email, payment_account, payment_channels(name))')
        .eq('payroll_run_id', runRow.id)
        .order('status', { ascending: true }),
      fetchMonthlyAttendanceCounts(month),
    ])

    setItems((itemRows || []) as PayrollItem[])
    setAttendanceMap(attCounts)
    setIsLoading(false)
  }

  const handleGenerate = async () => {
    setIsGenerating(true)
    try {
      const { error } = await supabase.rpc('generate_monthly_payroll', {
        p_period_month: periodMonth,
      })
      if (error) throw error
      await loadPeriod(periodMonth)
    } catch (err: any) {
      await showAlert('Gagal membuat draft payroll: ' + err.message, 'Error')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleEdit = (item: PayrollItem, field: keyof RowEdit, value: string) => {
    const formatted = field === 'notes' ? value : fmtInput(value)
    setEdits((prev) => {
      const cur = prev[item.id] || {
        base: fmtInput(item.base_salary_idr),
        incentive: fmtInput(item.incentive_idr),
        deduction: fmtInput(item.deduction_idr),
        notes: item.notes || '',
      }
      return { ...prev, [item.id]: { ...cur, [field]: formatted } }
    })
  }

  const handleResetRow = (id: string) => {
    setEdits((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const handleSaveRow = async (item: PayrollItem) => {
    const edit = edits[item.id]
    if (!edit) return
    setSavingIds((prev) => ({ ...prev, [item.id]: true }))
    const base_salary_idr = parseIdr(edit.base)
    const incentive_idr = parseIdr(edit.incentive)
    const deduction_idr = parseIdr(edit.deduction)

    const { error } = await supabase
      .from('payroll_items')
      .update({
        base_salary_idr,
        incentive_idr,
        deduction_idr,
        notes: edit.notes.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)

    setSavingIds((prev) => ({ ...prev, [item.id]: false }))
    if (error) {
      await showAlert('Gagal menyimpan item payroll: ' + error.message, 'Error')
      return
    }

    handleResetRow(item.id)
    await loadPeriod(periodMonth)
  }

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!payingItem) return
    setIsPaying(true)
    try {
      // Save unsaved edits on this row first if any
      if (edits[payingItem.id]) {
        await handleSaveRow(payingItem)
      }

      let proofUrl: string | null = null
      if (proofFile) {
        proofUrl = await uploadToCloudinary(proofFile)
      }

      const { error } = await supabase.rpc('mark_payroll_item_paid', {
        p_item_id: payingItem.id,
        p_proof_url: proofUrl,
        p_sync_bank_mutation: syncCashflow,
      })
      if (error) throw error

      sendPushNotification(
        [payingItem.employee_id],
        `Slip Gaji ${periodMonth} Dibayarkan`,
        `Gaji sebesar Rp ${Number(payingItem.net_pay_idr || 0).toLocaleString('id-ID')} telah ditransfer. Cek slip gaji di My Profile.`,
        '/profile'
      )

      setPayingItem(null)
      setProofFile(null)
      await loadPeriod(periodMonth)
      await showAlert('Pembayaran gaji berhasil dicatat.', 'Tersimpan')
    } catch (err: any) {
      await showAlert('Gagal mencatat pembayaran gaji: ' + err.message, 'Error')
    } finally {
      setIsPaying(false)
    }
  }

  const totals = useMemo(() => {
    let totalNet = 0
    let paidNet = 0
    for (const it of items) {
      const ed = edits[it.id]
      const net = ed
        ? Math.max(0, parseIdr(ed.base) + parseIdr(ed.incentive) - parseIdr(ed.deduction))
        : Number(it.net_pay_idr || 0)
      totalNet += net
      if (it.status === 'paid') paidNet += Number(it.net_pay_idr || 0)
    }
    return { totalNet, paidNet, unpaidNet: Math.max(0, totalNet - paidNet) }
  }, [items, edits])

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-16">
      {/* HEADER + INLINE KPIS */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Keuangan</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Payroll Bulanan
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Generate gaji pokok bulanan dari skema jabatan, sesuaikan insentif/potongan, dan catat pembayaran otomatis ke mutasi kas Finance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
          <div>
            <p className="text-xl font-bold tabular-nums text-[#0B0B0D]">
              Rp {totals.totalNet.toLocaleString('id-ID')}
            </p>
            <p className="text-xs text-[#4B4B52]">Total beban gaji</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold tabular-nums text-[#065F46]">
              Rp {totals.paidNet.toLocaleString('id-ID')}
            </p>
            <p className="text-xs text-[#4B4B52]">Sudah dibayar</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold tabular-nums text-[#0B0B0D]">
              Rp {totals.unpaidNet.toLocaleString('id-ID')}
            </p>
            <p className="text-xs text-[#4B4B52]">Belum dibayar</p>
          </div>
        </div>
      </header>

      {/* PERIOD CONTROLS */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#0B0B0D]/10 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="payroll-month" className="text-xs font-semibold text-[#4B4B52]">
            Periode Bulan
          </label>
          <input
            id="payroll-month"
            type="month"
            value={periodMonth}
            onChange={(e) => setPeriodMonth(e.target.value)}
            className="min-h-[38px] rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs font-bold text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
          />
          {run && (
            <span
              className={`rounded px-2.5 py-1 text-[11px] font-bold uppercase ${
                run.status === 'paid'
                  ? 'bg-[#ECFDF5] text-[#065F46]'
                  : 'bg-[#F6F6F5] text-[#0B0B0D]'
              }`}
            >
              {run.status === 'paid' ? 'Lunas Semua' : 'Draft / Berjalan'}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={() => void handleGenerate()}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
        >
          <Money size={16} weight="bold" aria-hidden="true" />
          {isGenerating
            ? 'Memproses...'
            : run
              ? 'Sinkron Karyawan & Gaji Pokok'
              : `Generate Draft Payroll ${periodMonth}`}
        </button>
      </div>

      {/* SETUP ERROR OR TABLE */}
      {setupError ? (
        <div className="rounded-xl border border-[#991B1B]/25 bg-white p-6 text-center text-sm text-[#991B1B]">
          {setupError}
        </div>
      ) : isLoading ? (
        <div className="flex min-h-[220px] items-center justify-center text-sm text-[#4B4B52]">
          Memuat data payroll...
        </div>
      ) : !run ? (
        <div className="rounded-xl border border-dashed border-[#0B0B0D]/18 bg-white py-14 text-center">
          <p className="text-sm font-bold text-[#0B0B0D]">
            Belum ada draft payroll untuk periode {periodMonth}
          </p>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Klik tombol Generate Draft Payroll di atas untuk menarik otomatis gaji pokok seluruh karyawan aktif.
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#0B0B0D]/10 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#0B0B0D]/10 bg-[#F6F6F5]/70 text-[11px] font-semibold uppercase tracking-wide text-[#4B4B52]">
                <tr>
                  <th className="px-5 py-3">Karyawan &amp; Rekening</th>
                  <th className="px-3 py-3">Gaji Pokok (Rp)</th>
                  <th className="px-3 py-3">Insentif / Bonus</th>
                  <th className="px-3 py-3">Potongan</th>
                  <th className="px-4 py-3 text-right">Total Terima</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B0B0D]/8">
                {items.map((item) => {
                  const isPaid = item.status === 'paid'
                  const ed = edits[item.id]
                  const isDirty = !!ed
                  const isSaving = !!savingIds[item.id]
                  const baseVal = ed ? ed.base : fmtInput(item.base_salary_idr)
                  const incVal = ed ? ed.incentive : fmtInput(item.incentive_idr)
                  const dedVal = ed ? ed.deduction : fmtInput(item.deduction_idr)
                  const previewNet = ed
                    ? Math.max(0, parseIdr(ed.base) + parseIdr(ed.incentive) - parseIdr(ed.deduction))
                    : Number(item.net_pay_idr || 0)

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isDirty ? 'bg-[#F6F6F5]/80' : 'hover:bg-[#F6F6F5]/45'
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-[#0B0B0D]">
                            {item.employee_profiles?.name || '-'}
                          </p>
                          <span className="rounded bg-[#F6F6F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B4B52]">
                            Hadir: {attendanceMap[item.employee_id]?.presentDays || 0} hr
                          </span>
                        </div>
                        <p className="text-xs text-[#4B4B52]">{item.position_title}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#4B4B52]">
                          {item.employee_profiles?.payment_channels?.name || 'Rekening belum diatur'}
                          {item.employee_profiles?.payment_account
                            ? ` · ${item.employee_profiles.payment_account}`
                            : ''}
                        </p>
                      </td>

                      <td className="px-3 py-3.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isPaid}
                          placeholder="0"
                          value={baseVal}
                          onChange={(e) => handleEdit(item, 'base', e.target.value)}
                          className="min-h-[36px] w-32 rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 text-xs font-semibold tabular-nums text-[#0B0B0D] disabled:bg-[#F6F6F5] disabled:text-[#4B4B52]"
                        />
                      </td>

                      <td className="px-3 py-3.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isPaid}
                          placeholder="0"
                          value={incVal}
                          onChange={(e) => handleEdit(item, 'incentive', e.target.value)}
                          className="min-h-[36px] w-28 rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 text-xs font-semibold tabular-nums text-[#0B0B0D] disabled:bg-[#F6F6F5] disabled:text-[#4B4B52]"
                        />
                      </td>

                      <td className="px-3 py-3.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isPaid}
                          placeholder="0"
                          value={dedVal}
                          onChange={(e) => handleEdit(item, 'deduction', e.target.value)}
                          className="min-h-[36px] w-28 rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 text-xs font-semibold tabular-nums text-[#0B0B0D] disabled:bg-[#F6F6F5] disabled:text-[#4B4B52]"
                        />
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <p className="text-sm font-extrabold tabular-nums text-[#0B0B0D]">
                          Rp {previewNet.toLocaleString('id-ID')}
                        </p>
                        <span
                          className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            isPaid
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-[#F6F6F5] text-[#4B4B52]'
                          }`}
                        >
                          {isPaid ? 'Dibayar' : 'Pending'}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {isPaid ? (
                          item.proof_url ? (
                            <a
                              href={item.proof_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                            >
                              Bukti
                              <ArrowSquareOut size={13} weight="bold" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-[11px] font-medium text-[#065F46]">Lunas</span>
                          )
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {isDirty && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleResetRow(item.id)}
                                  title="Batal"
                                  className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 bg-white text-[#4B4B52] hover:text-[#0B0B0D]"
                                >
                                  <ArrowCounterClockwise size={13} weight="bold" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void handleSaveRow(item)}
                                  className="min-h-[34px] rounded-lg border border-[#0B0B0D] bg-white px-2.5 text-xs font-bold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                                >
                                  {isSaving ? '...' : 'Simpan'}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setPayingItem(item)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0B0B0D] px-3 text-xs font-bold text-white hover:bg-[#27272A]"
                            >
                              <Check size={13} weight="bold" aria-hidden="true" />
                              Bayar
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* MODAL KONFIRMASI BAYAR GAJI */}
      {payingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleConfirmPay}
            className="w-full max-w-md space-y-5 rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#0B0B0D]/10 pb-3.5">
              <h2 id="pay-modal-title" className="text-base font-bold text-[#0B0B0D]">
                Konfirmasi Pembayaran Gaji
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPayingItem(null)
                  setProofFile(null)
                }}
                aria-label="Tutup modal"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-4">
              <p className="text-xs text-[#4B4B52]">Periode {periodMonth}</p>
              <p className="mt-0.5 text-sm font-bold text-[#0B0B0D]">
                {payingItem.employee_profiles?.name}
              </p>
              <p className="my-1.5 text-2xl font-extrabold tabular-nums text-[#0B0B0D]">
                Rp {Number(payingItem.net_pay_idr || 0).toLocaleString('id-ID')}
              </p>
              <p className="text-xs text-[#4B4B52]">
                {payingItem.employee_profiles?.payment_channels?.name || 'Rekening belum diisi'} ·{' '}
                <span className="font-mono font-semibold text-[#0B0B0D]">
                  {payingItem.employee_profiles?.payment_account || '-'}
                </span>
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Bukti Transfer (Opsional)
              </label>
              <label className="flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-5 text-center hover:border-[#0B0B0D]">
                <UploadSimple size={20} weight="bold" className="text-[#4B4B52]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[#0B0B0D]">
                  {proofFile ? proofFile.name : 'Klik untuk unggah bukti transfer'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#0B0B0D]">
              <input
                type="checkbox"
                checked={syncCashflow}
                onChange={(e) => setSyncCashflow(e.target.checked)}
                className="h-4 w-4 rounded border-[#0B0B0D]/30 accent-[#0B0B0D]"
              />
              Otomatis catat sebagai pengeluaran (OUT) di mutasi kas Finance
            </label>

            <div className="flex gap-2 border-t border-[#0B0B0D]/10 pt-4">
              <button
                type="button"
                onClick={() => {
                  setPayingItem(null)
                  setProofFile(null)
                }}
                className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/18 bg-white text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isPaying}
                className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
              >
                {isPaying ? 'Memproses...' : 'Tandai Dibayar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
