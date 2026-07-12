import { useState, useMemo } from 'react'
import { useMember } from '../../context/MemberContext'

export function CalendarPage() {
  const { briefs, calendarEvents, addCalendarEvent } = useMember()

  const [currentDate, setCurrentDate] = useState(new Date())
  
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')

  // Calendar Logic
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayOfMonth = new Date(year, month, 1).getDay()

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1))
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1))

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  // Collect events for the current view
  const eventsMap = useMemo(() => {
    const map: Record<string, { type: 'mission' | 'agenda', title: string, desc?: string }[]> = {}
    
    // Mission Deadlines
    briefs.forEach(b => {
      if (b.status !== 'completed' && b.deadline_date) {
        if (!map[b.deadline_date]) map[b.deadline_date] = []
        map[b.deadline_date].push({ type: 'mission', title: `[Mission] ${b.title}`, desc: b.description })
      }
    })

    // Personal Agendas
    calendarEvents.forEach(e => {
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
    <div className="flex flex-col lg:flex-row gap-8 h-full">
      {/* Calendar Grid Area */}
      <div className="flex-1 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8 flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <h2 className="font-(--font-display) text-2xl text-white">
            {monthNames[month]} <span className="text-[#d0b06f]">{year}</span>
          </h2>
          <div className="flex gap-4">
            <button onClick={prevMonth} className="p-2 rounded-full bg-black/40 hover:bg-black/60 text-white/60 hover:text-white transition-colors">
              &lt;
            </button>
            <button onClick={() => setCurrentDate(new Date())} className="px-4 py-2 text-xs font-semibold rounded-lg bg-black/40 hover:bg-black/60 text-white/60 hover:text-white transition-colors">
              Today
            </button>
            <button onClick={nextMonth} className="p-2 rounded-full bg-black/40 hover:bg-black/60 text-white/60 hover:text-white transition-colors">
              &gt;
            </button>
          </div>
        </div>

        {/* Days of week */}
        <div className="grid grid-cols-7 mb-4">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="text-center text-xs font-semibold tracking-widest text-white/40 uppercase">
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 gap-2 flex-1 auto-rows-fr">
          {blanks.map(b => (
            <div key={`blank-${b}`} className="rounded-xl border border-transparent bg-white/2" />
          ))}
          {days.map(d => {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            const dayEvents = eventsMap[dateStr] || []
            const isSelected = selectedDateStr === dateStr
            const isToday = new Date().toDateString() === new Date(year, month, d).toDateString()

            return (
              <div 
                key={d} 
                onClick={() => handleDayClick(d)}
                className={`
                  relative rounded-xl border p-2 cursor-pointer transition-colors min-h-[80px] flex flex-col
                  ${isSelected ? 'border-[#d0b06f] bg-[#d0b06f]/10' : 'border-white/5 bg-black/40 hover:border-white/20'}
                  ${isToday && !isSelected ? 'border-white/30 bg-white/10' : ''}
                `}
              >
                <span className={`text-sm font-semibold mb-1 ${isToday ? 'text-[#d0b06f]' : 'text-white/80'}`}>
                  {d}
                </span>
                
                {dayEvents.length > 0 && (
                  <div className="mt-auto flex flex-wrap gap-1">
                    {dayEvents.map((ev, idx) => (
                      <div 
                        key={idx} 
                        className={`w-2 h-2 rounded-full ${ev.type === 'mission' ? 'bg-red-500' : 'bg-blue-400'}`} 
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Side Panel for Selected Date */}
      <div className="w-full lg:w-80 rounded-3xl border border-white/10 bg-white/5 p-6 flex flex-col h-full overflow-hidden">
        {!selectedDateStr ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <p className="text-white/40 text-sm">Select a date on the calendar to view or add events.</p>
          </div>
        ) : (
          <div className="flex flex-col h-full">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-(--font-display) text-xl text-[#d0b06f]">
                {new Date(selectedDateStr).toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' })}
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto mb-6 pr-2 space-y-4">
              {eventsMap[selectedDateStr] ? (
                eventsMap[selectedDateStr].map((ev, idx) => (
                  <div key={idx} className={`p-4 rounded-xl border ${ev.type === 'mission' ? 'border-red-500/30 bg-red-500/5' : 'border-blue-500/30 bg-blue-500/5'}`}>
                    <p className={`text-[10px] font-bold tracking-widest uppercase mb-1 ${ev.type === 'mission' ? 'text-red-400' : 'text-blue-400'}`}>
                      {ev.type === 'mission' ? 'Mission Deadline' : 'Agenda'}
                    </p>
                    <h4 className="text-sm font-semibold text-white mb-2">{ev.title}</h4>
                    {ev.desc && <p className="text-xs text-white/60">{ev.desc}</p>}
                  </div>
                ))
              ) : (
                <p className="text-sm text-white/40 text-center py-8">No events on this date.</p>
              )}
            </div>

            {isAdding ? (
              <form onSubmit={handleAddEvent} className="border-t border-white/10 pt-4 flex flex-col gap-3">
                <input required type="text" placeholder="Agenda Title" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm text-white outline-none focus:border-[#d0b06f]" />
                <textarea rows={2} placeholder="Description (Optional)" value={newDesc} onChange={e => setNewDesc(e.target.value)} className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm text-white outline-none focus:border-[#d0b06f]" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setIsAdding(false)} className="flex-1 rounded-lg bg-white/5 py-2 text-xs font-semibold text-white hover:bg-white/10">Cancel</button>
                  <button type="submit" className="flex-1 rounded-lg bg-[#d0b06f] py-2 text-xs font-semibold text-black hover:bg-[#d0b06f]/80">Save</button>
                </div>
              </form>
            ) : (
              <div className="border-t border-white/10 pt-4">
                <button onClick={() => setIsAdding(true)} className="w-full rounded-lg bg-[#d0b06f]/10 py-3 text-xs font-semibold tracking-widest text-[#d0b06f] uppercase hover:bg-[#d0b06f]/20 transition-colors border border-[#d0b06f]/20">
                  + Add Agenda
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
