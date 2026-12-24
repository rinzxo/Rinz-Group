import { useEffect, useState } from 'react'
import { CheckCircle, Clock, WarningCircle } from '@phosphor-icons/react'
import { useMember } from '../context/MemberContext'
import { useUI } from '../context/UIContext'
import {
  canCompleteCheckout,
  checkInToday,
  checkOutAttendance,
  fetchTodayAttendance,
  fetchTodaySystemProgress,
  fetchUnclosedPreviousAttendance,
  fetchWorkSchedule,
  getWibParts,
  isWithinWorkWindow,
  type AttendanceLog,
  type TodaySystemProgress,
  type WorkMode,
  type WorkSchedule,
} from '../services/attendance'

export function AttendanceGateway() {
  const { profile } = useMember()
  const { showAlert } = useUI()

  const [schedule, setSchedule] = useState<WorkSchedule | null>(null)
  const [unclosedPrev, setUnclosedPrev] = useState<AttendanceLog | null>(null)
  const [prevProgress, setPrevProgress] = useState<TodaySystemProgress | null>(null)
  const [needsCheckIn, setNeedsCheckIn] = useState(false)
  const [isReady, setIsReady] = useState(false)

  // Check-In form state
  const [workMode, setWorkMode] = useState<WorkMode>('wfh')
  const [planToday, setPlanToday] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Overdue progress form state
  const [overdueSummary, setOverdueSummary] = useState('')

  useEffect(() => {
    if (!profile || !profile.is_approved || !profile.nda_signed_at || profile.appRole === 'client') {
      setIsReady(true)
      return
    }
    void checkGate()
  }, [profile?.id, profile?.nda_signed_at])

  const checkGate = async () => {
    if (!profile) return
    try {
      const [sched, todayLog, prevLog] = await Promise.all([
        fetchWorkSchedule(),
        fetchTodayAttendance(profile.id),
        fetchUnclosedPreviousAttendance(profile.id),
      ])
      setSchedule(sched)

      if (prevLog) {
        setUnclosedPrev(prevLog)
        const prog = await fetchTodaySystemProgress(profile.id, prevLog.work_date)
        setPrevProgress(prog)
      } else {
        setUnclosedPrev(null)
      }

      const inWindow = isWithinWorkWindow(sched)
      setNeedsCheckIn(!todayLog && inWindow)
    } catch {
      // Optional before SQL migration is applied
      setNeedsCheckIn(false)
      setUnclosedPrev(null)
    } finally {
      setIsReady(true)
    }
  }

  const handleCompleteOverdue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!unclosedPrev || !schedule) return
    const autoCount = prevProgress?.totalCount || 0
    if (!canCompleteCheckout(overdueSummary, autoCount, schedule.min_progress_chars)) {
      await showAlert(
        `Isi ringkasan progres minimal ${schedule.min_progress_chars} karakter sebelum melanjutkan.`,
        'Progres Belum Lengkap'
      )
      return
    }

    setIsSubmitting(true)
    try {
      await checkOutAttendance({
        logId: unclosedPrev.id,
        progressSummary: overdueSummary,
        autoActivityCount: autoCount,
      })
      setOverdueSummary('')
      setUnclosedPrev(null)
      window.dispatchEvent(new CustomEvent('rinz:attendance-updated'))
    } catch (err: any) {
      await showAlert('Gagal menyimpan progres sebelumnya: ' + err.message, 'Error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setIsSubmitting(true)
    try {
      await checkInToday({
        employeeId: profile.id,
        workMode,
        planToday,
      })
      setNeedsCheckIn(false)
      window.dispatchEvent(new CustomEvent('rinz:attendance-updated'))
    } catch (err: any) {
      await showAlert('Gagal mencatat kehadiran: ' + err.message, 'Error')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isReady || (!unclosedPrev && !needsCheckIn)) return null

  const { timeLabel } = getWibParts()
  const minChars = schedule?.min_progress_chars ?? 15

  // 1. Overdue previous-day progress completion modal
  if (unclosedPrev) {
    const autoCount = prevProgress?.totalCount || 0
    const canSubmit = canCompleteCheckout(overdueSummary, autoCount, minChars)

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="overdue-att-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      >
        <form
          onSubmit={handleCompleteOverdue}
          className="w-full max-w-md space-y-5 rounded-2xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-2xl"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0D] text-white">
              <WarningCircle size={20} weight="bold" aria-hidden="true" />
            </div>
            <div>
              <h2 id="overdue-att-title" className="text-base font-bold text-[#0B0B0D]">
                Lengkapi Progres Hari Sebelumnya
              </h2>
              <p className="mt-0.5 text-xs text-[#4B4B52]">
                Anda belum menyelesaikan Check-Out pada tanggal{' '}
                <strong className="text-[#0B0B0D]">{unclosedPrev.work_date}</strong>. Lengkapi ringkasan progres terlebih dahulu sebelum mulai kerja hari ini.
              </p>
            </div>
          </div>

          {autoCount > 0 && (
            <div className="rounded-lg border border-[#065F46]/20 bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#065F46]">
              Terdeteksi otomatis: {autoCount} aktivitas sistem pada {unclosedPrev.work_date}.
            </div>
          )}

          <div>
            <label htmlFor="overdue-summary" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
              Ringkasan Progres Kerja ({unclosedPrev.work_date})
            </label>
            <textarea
              id="overdue-summary"
              required
              rows={4}
              value={overdueSummary}
              onChange={(e) => setOverdueSummary(e.target.value)}
              placeholder="Contoh: Selesaikan revisi desain klien, follow-up 3 prospek, update tiket bug..."
              className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
            />
            <p className="mt-1 text-[11px] text-[#4B4B52]">
              Minimal {minChars} karakter ({overdueSummary.trim().length}/{minChars}).
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !canSubmit}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
          >
            <CheckCircle size={16} weight="bold" aria-hidden="true" />
            {isSubmitting ? 'Menyimpan...' : 'Simpan Progres & Tutup Sesi Kemarin'}
          </button>
        </form>
      </div>
    )
  }

  // 2. Today's flexible Check-In modal
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleCheckIn}
        className="w-full max-w-md space-y-5 rounded-2xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0D] text-white">
              <Clock size={20} weight="bold" aria-hidden="true" />
            </div>
            <div>
              <h2 id="checkin-gate-title" className="text-base font-bold text-[#0B0B0D]">
                Kehadiran Kerja Hari Ini
              </h2>
              <p className="text-xs text-[#4B4B52]">
                Jam kerja aktif ({schedule?.window_start} – {schedule?.window_end} WIB) · Sekarang {timeLabel} WIB
              </p>
            </div>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">Mode Kerja</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'wfh', label: 'WFH / Remote' },
                { id: 'wfo', label: 'WFO / Kantor' },
                { id: 'mobile', label: 'Lapangan' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWorkMode(opt.id)}
                className={`min-h-[40px] rounded-lg border text-xs font-bold transition-colors ${
                  workMode === opt.id
                    ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                    : 'border-[#0B0B0D]/15 bg-[#F6F6F5] text-[#4B4B52] hover:text-[#0B0B0D]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="checkin-plan" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
            Target / Fokus Kerja Hari Ini (Opsional)
          </label>
          <input
            id="checkin-plan"
            type="text"
            value={planToday}
            onChange={(e) => setPlanToday(e.target.value)}
            placeholder="Contoh: Selesaikan revisi landing page & kirim laporan"
            className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
          />
        </div>

        <p className="rounded-lg bg-[#F6F6F5] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#4B4B52]">
          Jam pulang fleksibel: Anda dapat klik <strong className="text-[#0B0B0D]">Selesai Kerja</strong> kapan saja di Dashboard setelah ada task selesai atau mengisi laporan progres hari ini.
        </p>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
        >
          <CheckCircle size={16} weight="bold" aria-hidden="true" />
          {isSubmitting ? 'Mencatat Kehadiran...' : 'Masuk Kerja (Check-In)'}
        </button>
      </form>
    </div>
  )
}
