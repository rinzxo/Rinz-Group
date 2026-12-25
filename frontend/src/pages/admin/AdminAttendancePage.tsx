import { useEffect, useState } from 'react'
import { ArrowSquareOut, CalendarX, Check, Clock, LockSimple, Plus, Trash } from '@phosphor-icons/react'
import { supabase } from '../../services/supabase'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { fetchIsMajorityDirector } from '../../services/psa'
import {
  DEFAULT_WORK_SCHEDULE,
  fetchTeamAttendanceByDate,
  fetchWorkSchedule,
  getWibParts,
  updateWorkSchedule,
  type AttendanceLog,
  type WorkSchedule,
} from '../../services/attendance'

const DAY_LABELS = [
  { id: 1, label: 'Sen' },
  { id: 2, label: 'Sel' },
  { id: 3, label: 'Rab' },
  { id: 4, label: 'Kam' },
  { id: 5, label: 'Jum' },
  { id: 6, label: 'Sab' },
  { id: 7, label: 'Min' },
]

function fmtWib(iso: string | null | undefined): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

export function AdminAttendancePage() {
  const { profile } = useMember()
  const { showAlert } = useUI()

  const [activeTab, setActiveTab] = useState<'recap' | 'schedule'>('recap')
  const [selectedDate, setSelectedDate] = useState(() => getWibParts().dateStr)
  const [logs, setLogs] = useState<AttendanceLog[]>([])
  const [totalEmployees, setTotalEmployees] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  const [schedule, setSchedule] = useState<WorkSchedule>(DEFAULT_WORK_SCHEDULE)
  const [canEditSchedule, setCanEditSchedule] = useState(false)
  const [isSavingSchedule, setIsSavingSchedule] = useState(false)
  const [newHolidayDate, setNewHolidayDate] = useState('')
  const [newHolidayName, setNewHolidayName] = useState('')

  useEffect(() => {
    void loadInitial()
  }, [])

  useEffect(() => {
    void loadDateLogs(selectedDate)
  }, [selectedDate])

  const loadInitial = async () => {
    const [sched, isMajDir, empRes] = await Promise.all([
      fetchWorkSchedule(),
      fetchIsMajorityDirector(),
      supabase
        .from('employee_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('is_approved', true)
        .neq('app_role', 'client'),
    ])
    setSchedule(sched)
    setCanEditSchedule(isMajDir || profile?.appRole === 'holding_admin')
    setTotalEmployees(empRes.count || 0)
  }

  const loadDateLogs = async (dateStr: string) => {
    setIsLoading(true)
    try {
      const data = await fetchTeamAttendanceByDate(dateStr)
      setLogs(data)
    } catch (err: any) {
      await showAlert('Gagal memuat data kehadiran: ' + err.message, 'Error')
    } finally {
      setIsLoading(false)
    }
  }

  const toggleDay = (dayId: number) => {
    if (!canEditSchedule) return
    setSchedule((prev) => {
      const exists = prev.active_days.includes(dayId)
      const nextDays = exists
        ? prev.active_days.filter((d) => d !== dayId)
        : [...prev.active_days, dayId].sort((a, b) => a - b)
      return { ...prev, active_days: nextDays }
    })
  }

  const addHoliday = () => {
    if (!canEditSchedule || !newHolidayDate) return
    const label = newHolidayName.trim() || 'Hari Libur / Tanggal Merah'
    setSchedule((prev) => {
      const filtered = (prev.holidays || []).filter((h) => h.date !== newHolidayDate)
      const next = [...filtered, { date: newHolidayDate, name: label }].sort((a, b) =>
        a.date.localeCompare(b.date)
      )
      return { ...prev, holidays: next }
    })
    setNewHolidayDate('')
    setNewHolidayName('')
  }

  const removeHoliday = (date: string) => {
    if (!canEditSchedule) return
    setSchedule((prev) => ({
      ...prev,
      holidays: (prev.holidays || []).filter((h) => h.date !== date),
    }))
  }

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !canEditSchedule) return
    setIsSavingSchedule(true)
    try {
      const saved = await updateWorkSchedule(
        {
          active_days: schedule.active_days,
          window_start: schedule.window_start,
          window_end: schedule.window_end,
          enforce_checkin: schedule.enforce_checkin,
          min_progress_chars: Math.max(5, Number(schedule.min_progress_chars) || 15),
          holidays: schedule.holidays || [],
        },
        profile.id
      )
      setSchedule(saved)
      await showAlert('Jadwal, jam kerja, dan daftar tanggal libur berhasil disimpan.', 'Tersimpan')
    } catch (err: any) {
      await showAlert('Gagal menyimpan jadwal kerja: ' + err.message, 'Error')
    } finally {
      setIsSavingSchedule(false)
    }
  }

  const workingCount = logs.filter((l) => l.status === 'working').length
  const completedCount = logs.filter((l) => l.status === 'completed').length

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-16">
      <header className="flex flex-col justify-between gap-5 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Operasional</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Kehadiran &amp; Progres Harian
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Pantau kehadiran fleksibel tim, laporan progres harian, dan atur jendela jam kerja resmi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">
              {logs.length}
              <span className="text-sm font-medium text-[#4B4B52]">/{totalEmployees}</span>
            </p>
            <p className="text-xs text-[#4B4B52]">Hadir ({selectedDate})</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">{workingCount}</p>
            <p className="text-xs text-[#4B4B52]">Sedang bekerja</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#065F46]">{completedCount}</p>
            <p className="text-xs text-[#4B4B52]">Selesai + Progres</p>
          </div>
        </div>
      </header>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div role="tablist" className="inline-flex rounded-lg border border-[#0B0B0D]/12 bg-white p-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'recap'}
            onClick={() => setActiveTab('recap')}
            className={`min-h-[38px] rounded-md px-4 text-xs font-semibold ${
              activeTab === 'recap'
                ? 'bg-[#0B0B0D] text-white'
                : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
            }`}
          >
            Rekap Kehadiran Tim
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'schedule'}
            onClick={() => setActiveTab('schedule')}
            className={`min-h-[38px] rounded-md px-4 text-xs font-semibold ${
              activeTab === 'schedule'
                ? 'bg-[#0B0B0D] text-white'
                : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
            }`}
          >
            Jadwal &amp; Jam Kerja (Dirut)
          </button>
        </div>

        {activeTab === 'recap' && (
          <div className="flex items-center gap-2">
            <label htmlFor="att-date" className="text-xs font-semibold text-[#4B4B52]">
              Tanggal
            </label>
            <input
              id="att-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[38px] rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs font-bold text-[#0B0B0D]"
            />
          </div>
        )}
      </div>

      {activeTab === 'recap' && (
        <section className="overflow-hidden rounded-xl border border-[#0B0B0D]/10 bg-white">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-[#4B4B52]">Memuat rekap kehadiran...</div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#4B4B52]">
              Belum ada karyawan yang mencatat kehadiran pada tanggal {selectedDate}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#0B0B0D]/10 bg-[#F6F6F5]/70 text-[11px] font-semibold uppercase tracking-wide text-[#4B4B52]">
                  <tr>
                    <th className="px-5 py-3">Karyawan</th>
                    <th className="px-4 py-3">Mode &amp; Jam</th>
                    <th className="px-4 py-3">Fokus / Laporan Progres</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B0B0D]/8">
                  {logs.map((log) => {
                    const pos = Array.isArray(log.employee_profiles?.job_positions)
                      ? log.employee_profiles?.job_positions[0]
                      : log.employee_profiles?.job_positions
                    return (
                      <tr key={log.id} className="hover:bg-[#F6F6F5]/50">
                        <td className="px-5 py-4 align-top">
                          <p className="font-bold text-[#0B0B0D]">
                            {log.employee_profiles?.name || '-'}
                          </p>
                          <p className="text-xs text-[#4B4B52]">{pos?.title || '-'}</p>
                        </td>
                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B0B0D]">
                            {log.work_mode}
                          </span>
                          <p className="mt-1 text-xs font-semibold tabular-nums text-[#0B0B0D]">
                            {fmtWib(log.check_in_at)} – {fmtWib(log.check_out_at)} WIB
                          </p>
                        </td>
                        <td className="max-w-md px-4 py-4 align-top text-xs">
                          {log.progress_summary ? (
                            <p className="whitespace-pre-wrap text-[#0B0B0D]">
                              {log.progress_summary}
                            </p>
                          ) : log.plan_today ? (
                            <p className="text-[#4B4B52]">Fokus: {log.plan_today}</p>
                          ) : (
                            <p className="text-[#4B4B52]">-</p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            {log.auto_activity_count > 0 && (
                              <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-bold text-[#065F46]">
                                {log.auto_activity_count} aktivitas sistem
                              </span>
                            )}
                            {log.proof_url && (
                              <a
                                href={log.proof_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B0B0D] underline underline-offset-2"
                              >
                                Lihat Bukti
                                <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right align-top whitespace-nowrap">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              log.status === 'completed'
                                ? 'bg-[#ECFDF5] text-[#065F46]'
                                : 'bg-[#EFF6FF] text-[#1E40AF]'
                            }`}
                          >
                            {log.status === 'completed' ? 'Selesai + Progres' : 'Sedang Bekerja'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'schedule' && (
        <form
          onSubmit={handleSaveSchedule}
          className="max-w-2xl space-y-6 rounded-xl border border-[#0B0B0D]/10 bg-white p-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B0B0D] text-white">
              <Clock size={20} weight="bold" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0B0B0D]">Pengaturan Jam Kerja Fleksibel</h2>
              <p className="text-xs text-[#4B4B52]">
                Karyawan yang login pada hari &amp; rentang jam di bawah otomatis diminta Check-In, dan bebas Check-Out kapan saja setelah mengisi progres.
              </p>
            </div>
          </div>

          {!canEditSchedule && (
            <div className="flex items-center gap-2 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] p-3 text-xs text-[#4B4B52]">
              <LockSimple size={15} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
              Hanya Direktur Umum / Holding Admin yang dapat mengubah jadwal kerja.
            </div>
          )}

          <div>
            <span className="mb-2 block text-xs font-semibold text-[#4B4B52]">Hari Kerja Aktif</span>
            <div className="flex flex-wrap gap-2">
              {DAY_LABELS.map((d) => {
                const active = schedule.active_days.includes(d.id)
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={!canEditSchedule}
                    onClick={() => toggleDay(d.id)}
                    className={`min-h-[38px] min-w-[52px] rounded-lg border text-xs font-bold transition-colors ${
                      active
                        ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                        : 'border-[#0B0B0D]/15 bg-[#F6F6F5] text-[#4B4B52]'
                    }`}
                  >
                    {d.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ws-start" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Jam Mulai (WIB)
              </label>
              <input
                id="ws-start"
                type="time"
                disabled={!canEditSchedule}
                value={schedule.window_start}
                onChange={(e) => setSchedule({ ...schedule, window_start: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm font-bold text-[#0B0B0D]"
              />
            </div>
            <div>
              <label htmlFor="ws-end" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Jam Akhir (WIB)
              </label>
              <input
                id="ws-end"
                type="time"
                disabled={!canEditSchedule}
                value={schedule.window_end}
                onChange={(e) => setSchedule({ ...schedule, window_end: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm font-bold text-[#0B0B0D]"
              />
            </div>
            <div>
              <label htmlFor="ws-chars" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Min. Karakter Progres
              </label>
              <input
                id="ws-chars"
                type="number"
                min={5}
                max={200}
                disabled={!canEditSchedule}
                value={schedule.min_progress_chars}
                onChange={(e) =>
                  setSchedule({ ...schedule, min_progress_chars: Number(e.target.value) || 15 })
                }
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm font-bold tabular-nums text-[#0B0B0D]"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#0B0B0D]">
            <input
              type="checkbox"
              disabled={!canEditSchedule}
              checked={schedule.enforce_checkin}
              onChange={(e) => setSchedule({ ...schedule, enforce_checkin: e.target.checked })}
              className="h-4 w-4 accent-[#0B0B0D]"
            />
            Wajibkan pop-up Check-In saat karyawan login di dalam jam kerja aktif
          </label>

          {/* Tanggal Libur / Hari Merah */}
          <div className="space-y-3 border-t border-[#0B0B0D]/10 pt-5">
            <div className="flex items-center gap-2">
              <CalendarX size={16} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
              <div>
                <h3 className="text-xs font-bold text-[#0B0B0D]">Tanggal Libur / Hari Merah</h3>
                <p className="text-[11px] text-[#4B4B52]">
                  Pada tanggal libur di bawah, sistem otomatis menonaktifkan kewajiban Check-In.
                </p>
              </div>
            </div>

            {canEditSchedule && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="date"
                  value={newHolidayDate}
                  onChange={(e) => setNewHolidayDate(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
                />
                <input
                  type="text"
                  value={newHolidayName}
                  onChange={(e) => setNewHolidayName(e.target.value)}
                  placeholder="Keterangan libur (mis. Libur Tahun Baru)"
                  className="min-h-[38px] flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
                />
                <button
                  type="button"
                  onClick={addHoliday}
                  disabled={!newHolidayDate}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#0B0B0D] bg-white px-3.5 text-xs font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white disabled:opacity-40"
                >
                  <Plus size={14} weight="bold" /> Tambah
                </button>
              </div>
            )}

            {(schedule.holidays || []).length === 0 ? (
              <p className="rounded-lg bg-[#F6F6F5] px-3 py-2.5 text-xs text-[#4B4B52]">
                Belum ada tanggal libur / hari merah yang diatur.
              </p>
            ) : (
              <div className="divide-y divide-[#0B0B0D]/8 rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5]/60">
                {(schedule.holidays || []).map((h) => (
                  <div key={h.date} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded bg-white px-2 py-0.5 font-bold tabular-nums text-[#0B0B0D] border border-[#0B0B0D]/10">
                        {h.date}
                      </span>
                      <span className="font-medium text-[#0B0B0D]">{h.name}</span>
                    </div>
                    {canEditSchedule && (
                      <button
                        type="button"
                        onClick={() => removeHoliday(h.date)}
                        aria-label={`Hapus libur ${h.date}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#4B4B52] hover:bg-white hover:text-red-600"
                      >
                        <Trash size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {canEditSchedule && (
            <button
              type="submit"
              disabled={isSavingSchedule}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
            >
              <Check size={15} weight="bold" aria-hidden="true" />
              {isSavingSchedule ? 'Menyimpan...' : 'Simpan Pengaturan Jadwal'}
            </button>
          )}
        </form>
      )}
    </div>
  )
}
