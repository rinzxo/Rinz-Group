import React, { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'

type CustomDatePickerProps = {
  value: string // YYYY-MM-DD
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  required?: boolean
}

export function CustomDatePicker({ value, onChange, placeholder = 'Select date', className = '', required }: CustomDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [dropdownPos, setDropdownPos] = useState({ top: 0, bottom: 0, left: 0, width: 0, spaceBelow: 0 })
  const containerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Current view month/year
  const [viewDate, setViewDate] = useState(() => {
    return value ? new Date(value) : new Date()
  })

  const updatePosition = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect()
      setDropdownPos({
        top: rect.bottom,
        bottom: window.innerHeight - rect.top,
        left: rect.left,
        width: Math.max(rect.width, 280), // min width for calendar
        spaceBelow: window.innerHeight - rect.bottom
      })
    }
  }

  useEffect(() => {
    if (isOpen) {
      updatePosition()
      window.addEventListener('scroll', updatePosition, true)
      window.addEventListener('resize', updatePosition)
    }
    return () => {
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [isOpen])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelectDate = (d: number) => {
    const year = viewDate.getFullYear()
    const month = viewDate.getMonth()
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    onChange(dateStr)
    setIsOpen(false)
  }

  const prevMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))
  }

  const nextMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))
  }

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayOfMonth = new Date(year, month, 1).getDay()

  const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i)
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1)

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const displayValue = value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : ''

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Hidden input for required validation */}
      {required && (
        <input
          type="date"
          value={value}
          onChange={() => {}}
          required
          className="absolute inset-0 opacity-0 pointer-events-none -z-10"
          tabIndex={-1}
        />
      )}

      <button
        type="button"
        onClick={() => {
          updatePosition()
          setIsOpen(!isOpen)
        }}
        className="w-full flex items-center justify-between rounded-xl bg-black/60 border border-white/10 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#d0b06f] transition-colors"
      >
        <span className={displayValue ? 'text-white' : 'text-white/50'}>
          {displayValue || placeholder}
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white/50">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={dropdownRef}
              initial={{ opacity: 0, y: dropdownPos.spaceBelow < 300 ? 10 : -10, scaleY: 0.95 }}
              animate={{ opacity: 1, y: 0, scaleY: 1 }}
              exit={{ opacity: 0, y: dropdownPos.spaceBelow < 300 ? 10 : -10, scaleY: 0.95 }}
              transition={{ duration: 0.15 }}
              style={{ 
                position: 'fixed',
                top: dropdownPos.spaceBelow < 300 ? 'auto' : `${dropdownPos.top + 8}px`,
                bottom: dropdownPos.spaceBelow < 300 ? `${dropdownPos.bottom + 8}px` : 'auto',
                left: `${dropdownPos.left}px`,
                width: `${dropdownPos.width}px`,
                transformOrigin: dropdownPos.spaceBelow < 300 ? 'bottom' : 'top',
                zIndex: 999999
              }}
              className="rounded-xl border border-white/10 bg-[#121519] p-4 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-4">
                <button type="button" onClick={prevMonth} className="p-1 rounded-md text-white/50 hover:bg-white/10 hover:text-white transition-colors">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                <div className="text-sm font-semibold text-white">
                  {monthNames[month]} {year}
                </div>
                <button type="button" onClick={nextMonth} className="p-1 rounded-md text-white/50 hover:bg-white/10 hover:text-white transition-colors">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
                </button>
              </div>

              <div className="grid grid-cols-7 mb-2">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                  <div key={d} className="text-center text-[10px] font-bold tracking-widest text-white/40 uppercase">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {blanks.map(b => (
                  <div key={`blank-${b}`} className="h-8" />
                ))}
                {days.map(d => {
                  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
                  const isSelected = value === dateStr
                  const isToday = new Date().toDateString() === new Date(year, month, d).toDateString()

                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleSelectDate(d)}
                      className={`
                        h-8 w-full rounded-lg text-xs font-medium transition-colors flex items-center justify-center
                        ${isSelected ? 'bg-[#d0b06f] text-black shadow-[0_0_10px_rgba(208,176,111,0.3)]' : 
                          isToday ? 'border border-white/20 text-[#d0b06f]' : 
                          'text-white/80 hover:bg-white/10 hover:text-white'
                        }
                      `}
                    >
                      {d}
                    </button>
                  )
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}
