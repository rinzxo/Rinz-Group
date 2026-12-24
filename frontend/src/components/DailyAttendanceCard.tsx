import { useEffect, useState } from 'react'
import {
  ArrowSquareOut,
  CheckCircle,
  Clock,
  SignOut,
  UploadSimple,
  X,
} from '@phosphor-icons/react'
import { useMember } from '../context/MemberContext'
import { useUI } from '../context/UIContext'
import { uploadToCloudinary } from '../services/cloudinary'
import {
  canCompleteCheckout,
  checkInToday,
  checkOutAttendance,
  fetchTodayAttendance,
  fetchTodaySystemProgress,
  fetchWorkSchedule,
  type AttendanceLog,
  type TodaySystemProgress,
  type WorkMode,
  type WorkSchedule,
} from '../services/attendance'

function formatWibTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

export function DailyAttendanceCard() {
  const { profile, briefs } = useMember()
  const { showAlert } = useUI()

  const [schedule, setSchedule] = useState<WorkSchedule | null>(null)
  const [todayLog, setTodayLog] = useState<AttendanceLog | null>(null)
  const [sysProgress, setSysProgress] = useState<TodaySystemProgress>({
    totalCount: 0,
    missionsCount: 0,
    ticketsCount: 0,
    timesheetsCount: 0,
  })
  const [isLoading, setIsLoading] = useState(true)

  // Quick check-in modal/inline
  const [isCheckInOpen, setIsCheckInOpen] = useState(false)
  const [workMode, setWorkMode] = useState<WorkMode>('wfh')
  const [planToday, setPlanToday] = useState('')

  // Check-out modal
  const [isCheckOutOpen, setIsCheckOutOpen] = useState(false)
  const [progressSummary, setProgressSummary] = useState('')
  const [linkedMissionId, setLinkedMissionId] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const loadState = async () => {
    if (!profile) return
    setIsLoading(true)
    try {
      const [sched, log, prog] = await Promise.all([
        fetchWorkSchedule(),
        fetchTodayAttendance(profile.id),
        fetchTodaySystemProgress(profile.id),
      ])
      setSchedule(sched)
      setTodayLog(log)
      setSysProgress(prog)
    } catch {
      // Optional before SQL is run
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadState()
    const onRefresh = () => void loadState()
    window.addEventListener('rinz:attendance-updated', onRefresh)
    return () => window.removeEventListener('rinz:attendance-updated', onRefresh)
  }, [profile?.id])

  useEffect(() => {
    if (!isCheckInOpen && !isCheckOutOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCheckInOpen(false)
        setIsCheckOutOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isCheckInOpen, isCheckOutOpen])

  if (!profile || isLoading) return null

  const minChars = schedule?.min_progress_chars ?? 15
  const canSubmitOut = canCompleteCheckout(progressSummary, sysProgress.totalCount, minChars)

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsBusy(true)
    try {
      const log = await checkInToday({ employeeId: profile.id, workMode, planToday })
      setTodayLog(log)
      setIsCheckInOpen(false)
      setPlanToday('')
    } catch (err: any) {
      await showAlert('Gagal Check-In: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleCheckOut = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!todayLog || !canSubmitOut) return
    setIsBusy(true)
    try {
      let proofUrl: string | null = null
      if (proofFile) {
        proofUrl = await uploadToCloudinary(proofFile, 'attendance-proofs')
      }
      const updated = await checkOutAttendance({
        logId: todayLog.id,
        progressSummary,
        proofUrl,
        linkedMissionId: linkedMissionId || null,
        autoActivityCount: sysProgress.totalCount,
      })
      setTodayLog(updated)
      setIsCheckOutOpen(false)
      setProgressSummary('')
      setProofFile(null)
      setLinkedMissionId('')
    } catch (err: any) {
      await showAlert('Gagal Check-Out: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <>
      <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                todayLog?.status === 'completed'
                  ? 'bg-[#ECFDF5] text-[#065F46]'
                  : todayLog?.status === 'working'
                    ? 'bg-[#0B0B0D] text-white'
                    : 'bg-[#F6F6F5] text-[#4B4B52]'
              }`}
            >
              {todayLog?.status === 'completed' ? (
                <CheckCircle size={20} weight="fill" aria-hidden="true" />
              ) : (
                <Clock size={20} weight="bold" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#0B0B0D]">Kehadiran Hari Ini</h2>
                {todayLog?.status === 'working' && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#065F46]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#065F46]" />
                    Sedang Bekerja · {todayLog.work_mode.toUpperCase()}
                  </span>
                )}
                {todayLog?.status === 'completed' && (
                  <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    Selesai + Ada Progres
                  </span>
                )}
              </div>

              {!todayLog ? (
                <p className="mt-0.5 text-xs text-[#4B4B52]">
                  Belum Check-In hari ini. Jadwal kerja: {schedule?.window_start || '08:00'} –{' '}
                  {schedule?.window_end || '17:00'} WIB (fleksibel).
                </p>
              ) : todayLog.status === 'working' ? (
                <p className="mt-0.5 text-xs text-[#4B4B52]">
                  Masuk pukul <strong className="text-[#0B0B0D]">{formatWibTime(todayLog.check_in_at)} WIB</strong>
                  {sysProgress.totalCount > 0
                    ? ` · ${sysProgress.totalCount} aktivitas sistem terdeteksi hari ini`
                    : ' · Anda bisa Check-Out kapan saja setelah mengisi progres.'}
                </p>
              ) : (
                <div className="mt-1 space-y-1">
                  <p className="text-xs text-[#4B4B52]">
                    {formatWibTime(todayLog.check_in_at)} – {formatWibTime(todayLog.check_out_at)} WIB ·{' '}
                    <span className="font-medium text-[#0B0B0D]">{todayLog.progress_summary}</span>
                  </p>
                  {todayLog.proof_url && (
                    <a
                      href={todayLog.proof_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B0B0D] underline underline-offset-2"
                    >
                      Lihat Bukti Progres
                      <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0">
            {!todayLog && (
              <button
                type="button"
                onClick={() => setIsCheckInOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
              >
                <Clock size={15} weight="bold" aria-hidden="true" />
                Masuk Kerja
              </button>
            )}
            {todayLog?.status === 'working' && (
              <button
                type="button"
                onClick={() => {
                  void fetchTodaySystemProgress(profile.id).then(setSysProgress)
                  setIsCheckOutOpen(true)
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0B0B0D] bg-white px-4 text-xs font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
              >
                <SignOut size={15} weight="bold" aria-hidden="true" />
                Selesai Kerja
              </button>
            )}
          </div>
        </div>
      </section>

      {/* QUICK CHECK-IN MODAL */}
      {isCheckInOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-ci-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleCheckIn}
            className="w-full max-w-md space-y-4 rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="quick-ci-title" className="text-base font-bold">Masuk Kerja (Check-In)</h2>
              <button
                type="button"
                onClick={() => setIsCheckInOpen(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#F6F6F5]"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'wfh', label: 'WFH' },
                  { id: 'wfo', label: 'WFO' },
                  { id: 'mobile', label: 'Lapangan' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setWorkMode(opt.id)}
                  className={`min-h-[38px] rounded-lg border text-xs font-bold ${
                    workMode === opt.id
                      ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                      : 'border-[#0B0B0D]/15 bg-[#F6F6F5] text-[#4B4B52]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="q-ci-plan" className="mb-1 block text-xs font-semibold text-[#4B4B52]">
                Fokus Kerja Hari Ini (Opsional)
              </label>
              <input
                id="q-ci-plan"
                type="text"
                value={planToday}
                onChange={(e) => setPlanToday(e.target.value)}
                placeholder="Apa target utama Anda hari ini?"
                className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={isBusy}
              className="min-h-[42px] w-full rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
            >
              {isBusy ? 'Menyimpan...' : 'Konfirmasi Masuk Kerja'}
            </button>
          </form>
        </div>
      )}

      {/* FLEXIBLE CHECK-OUT MODAL (REQUIRES PROGRESS) */}
      {isCheckOutOpen && todayLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="co-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#0B0B0D]/12 bg-white text-[#0B0B0D] shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-6 py-4">
              <div>
                <h2 id="co-modal-title" className="text-base font-bold">
                  Selesai Kerja &amp; Laporan Progres
                </h2>
                <p className="text-[11px] text-[#4B4B52]">
                  Masuk pukul {formatWibTime(todayLog.check_in_at)} WIB · Keluar fleksibel setelah ada progres.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckOutOpen(false)}
                aria-label="Tutup modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#F6F6F5]"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCheckOut} className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
              {/* Auto-detected system activity */}
              <div className="rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-3.5">
                <p className="font-bold text-[#0B0B0D]">Aktivitas Sistem Terdeteksi Hari Ini</p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-md bg-white p-2">
                    <span className="block text-base font-extrabold tabular-nums text-[#0B0B0D]">
                      {sysProgress.missionsCount}
                    </span>
                    <span className="text-[10px] text-[#4B4B52]">Misi Selesai/Review</span>
                  </div>
                  <div className="rounded-md bg-white p-2">
                    <span className="block text-base font-extrabold tabular-nums text-[#0B0B0D]">
                      {sysProgress.ticketsCount}
                    </span>
                    <span className="text-[10px] text-[#4B4B52]">Balasan Tiket</span>
                  </div>
                  <div className="rounded-md bg-white p-2">
                    <span className="block text-base font-extrabold tabular-nums text-[#0B0B0D]">
                      {sysProgress.timesheetsCount}
                    </span>
                    <span className="text-[10px] text-[#4B4B52]">Log Timesheet</span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="co-summary" className="mb-1.5 block font-semibold text-[#27272A]">
                  Ringkasan Progres / Hasil Kerja Hari Ini *
                </label>
                <textarea
                  id="co-summary"
                  required
                  rows={4}
                  value={progressSummary}
                  onChange={(e) => setProgressSummary(e.target.value)}
                  placeholder="Contoh: Selesaikan revisi desain feed klien A, follow-up 4 prospek, dan rapikan dokumen kontrak..."
                  className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-[#4B4B52]">
                  {sysProgress.totalCount > 0
                    ? `Aktivitas sistem terdeteksi (${sysProgress.totalCount}), cukup tulis catatan singkat (min. 3 karakter).`
                    : `Belum ada aktivitas otomatis; isi laporan progres minimal ${minChars} karakter (${progressSummary.trim().length}/${minChars}).`}
                </p>
              </div>

              {briefs.length > 0 && (
                <div>
                  <label htmlFor="co-mission" className="mb-1 block font-semibold text-[#27272A]">
                    Tautkan Misi Terkait (Opsional)
                  </label>
                  <select
                    id="co-mission"
                    value={linkedMissionId}
                    onChange={(e) => setLinkedMissionId(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
                  >
                    <option value="">-- Tidak menautkan misi --</option>
                    {briefs.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <span className="mb-1 block font-semibold text-[#27272A]">
                  Lampiran Bukti Kerja / Screenshot (Opsional)
                </span>
                <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-3.5 text-center hover:border-[#0B0B0D]">
                  <UploadSimple size={16} weight="bold" className="text-[#4B4B52]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#0B0B0D]">
                    {proofFile ? proofFile.name : 'Pilih foto / screenshot bukti progres'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCheckOutOpen(false)}
                  className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/18 bg-white font-semibold text-[#0B0B0D]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy || !canSubmitOut}
                  className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                >
                  {isBusy ? 'Menyimpan...' : 'Selesai Kerja (Check-Out)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
