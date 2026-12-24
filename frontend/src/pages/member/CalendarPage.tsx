import { useState, useMemo } from 'react'
import { useMember } from '../../context/MemberContext'

export function CalendarPage() {
  const { briefs, calendarEvents, addCalendarEvent } = useMember()

  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayOfMonth = new Date(year, month, 1).getDay()

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1))
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1))

  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ]

  const eventsMap = useMemo(() => {
    const map: Record<string, { type: 'mission' | 'agenda'; title: string; desc?: string }[]> = {}

    briefs.forEach((b) => {
      if (b.status !== 'completed' && b.deadline_date) {
        if (!map[b.deadline_date]) map[b.deadline_date] = []
        map[b.deadline_date].push({
          type: 'mission',
          title: `[Misi] ${b.title}`,
          desc: b.description,
        })
      }
    })

    calendarEvents.forEach((e) => {
      if (e.event_date) {
        if (!map[e.event_date]) map[e.event_date] = []
        map[e.event_date].push({ type: 'agenda', title: e.title, desc: e.description })
      }
    })

    return map
  }, [briefs, calendarEvents])

  const handleDayClick = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    setSelectedDateStr(dateStr)
    setIsAdding(false)
  }

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDateStr) return
    await addCalendarEvent({ title: newTitle, description: newDesc, event_date: selectedDateStr })
    setNewTitle('')
    setNewDesc('')
    setIsAdding(false)
  }

  const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i)
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1)

  return (
    <div className="mx-auto max-w-[1320px] space-y-8">
      <header className="flex flex-col gap-4 border-b border-[#0B0B0D]/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0B0B0D]">Calendar</h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Jadwal pribadi dan tenggat misi aktif Anda.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={prevMonth}
            className="min-h-[44px] min-w-[44px] rounded-full border border-[#0B0B0D]/15 bg-white text-sm font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
          >
            &lt;
          </button>
          <button
            type="button"
            onClick={() => setCurrentDate(new Date())}
            className="min-h-[44px] rounded-full border border-[#0B0B0D]/15 bg-white px-4 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
          >
            Hari Ini
          </button>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={nextMonth}
            className="min-h-[44px] min-w-[44px] rounded-full border border-[#0B0B0D]/15 bg-white text-sm font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
          >
            &gt;
          </button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-8">
          <h2 className="mb-6 text-xl font-bold text-[#0B0B0D]">
            {monthNames[month]} {year}
          </h2>

          <div className="mb-3 grid grid-cols-7">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
              <div key={d} className="text-center text-xs font-semibold text-[#71717A]">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {blanks.map((b) => (
              <div key={`blank-${b}`} className="min-h-[72px] rounded-2xl bg-[#F2F2F4]/50" />
            ))}
            {days.map((d) => {
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
              const dayEvents = eventsMap[dateStr] || []
              const isSelected = selectedDateStr === dateStr
              const isToday = new Date().toDateString() === new Date(year, month, d).toDateString()

              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDayClick(d)}
                  className={`flex min-h-[72px] flex-col rounded-2xl border p-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                      : isToday
                        ? 'border-[#0B0B0D] bg-[#F2F2F4] text-[#0B0B0D]'
                        : 'border-[#0B0B0D]/8 bg-white text-[#0B0B0D] hover:border-[#0B0B0D]/35'
                  }`}
                >
                  <span className="text-sm font-bold">{d}</span>
                  {dayEvents.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-1 pt-2">
                      {dayEvents.map((ev, idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected
                              ? 'bg-white'
                              : ev.type === 'mission'
                                ? 'bg-[#0B0B0D]'
                                : 'bg-[#71717A]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Selected Day Panel */}
        <div className="flex flex-col rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-4">
          {!selectedDateStr ? (
            <div className="flex flex-1 items-center justify-center py-12 text-center text-sm text-[#71717A]">
              Pilih tanggal pada kalender untuk melihat atau menambah agenda.
            </div>
          ) : (
            <div className="flex flex-1 flex-col">
              <h3 className="mb-5 text-lg font-bold text-[#0B0B0D]">
                {new Date(selectedDateStr).toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </h3>

              <div className="mb-5 flex-1 space-y-3 overflow-y-auto">
                {eventsMap[selectedDateStr] ? (
                  eventsMap[selectedDateStr].map((ev, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl p-4 ${
                        ev.type === 'mission'
                          ? 'bg-[#0B0B0D] text-white'
                          : 'border border-[#0B0B0D]/10 bg-[#F2F2F4] text-[#0B0B0D]'
                      }`}
                    >
                      <p
                        className={`text-[11px] font-semibold ${
                          ev.type === 'mission' ? 'text-white/65' : 'text-[#71717A]'
                        }`}
                      >
                        {ev.type === 'mission' ? 'Tenggat Misi' : 'Agenda'}
                      </p>
                      <h4 className="mt-1 text-sm font-bold">{ev.title}</h4>
                      {ev.desc && (
                        <p
                          className={`mt-1 text-xs ${
                            ev.type === 'mission' ? 'text-white/75' : 'text-[#52525B]'
                          }`}
                        >
                          {ev.desc}
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="py-8 text-center text-xs text-[#71717A]">
                    Belum ada agenda pada tanggal ini.
                  </p>
                )}
              </div>

              {isAdding ? (
                <form onSubmit={handleAddEvent} className="space-y-3 border-t border-[#0B0B0D]/10 pt-4">
                  <div>
                    <label htmlFor="agenda-title" className="sr-only">
                      Judul agenda
                    </label>
                    <input
                      id="agenda-title"
                      required
                      type="text"
                      placeholder="Judul agenda"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="agenda-desc" className="sr-only">
                      Deskripsi agenda
                    </label>
                    <textarea
                      id="agenda-desc"
                      rows={2}
                      placeholder="Catatan opsional"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      className="w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAdding(false)}
                      className="min-h-[44px] flex-1 rounded-full border border-[#0B0B0D]/20 text-xs font-semibold text-[#0B0B0D]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[44px] flex-1 rounded-full bg-[#0B0B0D] text-xs font-bold text-white"
                    >
                      Simpan
                    </button>
                  </div>
                </form>
              ) : (
                <div className="border-t border-[#0B0B0D]/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsAdding(true)}
                    className="min-h-[44px] w-full rounded-full bg-[#0B0B0D] py-2.5 text-xs font-bold text-white hover:bg-[#27272A]"
                  >
                    + Tambah Agenda
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
