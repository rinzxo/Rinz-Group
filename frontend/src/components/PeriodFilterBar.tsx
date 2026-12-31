import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react'
import { CustomSelect } from './ui/CustomSelect'
import { getWibTodayStr, shiftMonthStr } from '../services/finance'
import type { DateFilterMode, DateFilterState } from '../types/finance'

interface PeriodFilterBarProps {
  value: DateFilterState
  onChange: (next: DateFilterState) => void
  compact?: boolean
}

const MODES: Array<{ id: DateFilterMode; label: string }> = [
  { id: 'month', label: 'Bulanan' },
  { id: 'date_range', label: 'Harian / Tanggal' },
  { id: 'year', label: 'Tahunan' },
  { id: 'all_time', label: 'Semua' },
]

const MONTH_OPTIONS = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
]

const DAY_HEADERS = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg']

function shiftDaysStr(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
}

function formatShortDateId(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ymd
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function CalendarDateButton({
  value,
  onChange,
  ariaLabel,
  compact,
}: {
  value: string
  onChange: (nextYmd: string) => void
  ariaLabel: string
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [viewYm, setViewYm] = useState(() => (value || getWibTodayStr()).slice(0, 7))
  const [pos, setPos] = useState({ top: 0, left: 0, openUp: false })
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (value) setViewYm(value.slice(0, 7))
  }, [value])

  const updatePos = () => {
    if (!btnRef.current) return
    const rect = btnRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < 290
    const left = Math.min(rect.left, Math.max(8, window.innerWidth - 268))
    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      openUp,
    })
  }

  useEffect(() => {
    if (!open) return
    updatePos()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onClickOut = (e: MouseEvent) => {
      const t = e.target as Node
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return
      setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    document.addEventListener('mousedown', onClickOut)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
      document.removeEventListener('mousedown', onClickOut)
    }
  }, [open])

  const [yr, mo] = viewYm.split('-').map(Number)
  const firstDow = (new Date(Date.UTC(yr, mo - 1, 1)).getUTCDay() + 6) % 7 // Monday = 0
  const daysInMonth = new Date(Date.UTC(yr, mo, 0)).getUTCDate()
  const monthLabel = new Date(Date.UTC(yr, mo - 1, 1)).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  const cells: Array<string | null> = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${yr}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => {
          updatePos()
          setOpen((v) => !v)
        }}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-2.5 font-semibold text-[#0B0B0D] transition-colors hover:border-[#0B0B0D]/40 ${
          open ? 'border-[#0B0B0D]' : 'border-[#0B0B0D]/18'
        } ${compact ? 'min-h-[34px] text-[11px]' : 'min-h-[38px] text-xs'}`}
      >
        <CalendarBlank size={14} weight="bold" className="shrink-0 text-[#4B4B52]" aria-hidden="true" />
        <span className="whitespace-nowrap">{formatShortDateId(value)}</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="dialog"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: pos.openUp ? 'auto' : `${pos.top}px`,
              bottom: pos.openUp ? `${window.innerHeight - pos.top}px` : 'auto',
              left: `${pos.left}px`,
              width: '256px',
              zIndex: 999999,
            }}
            className="rounded-xl border border-[#0B0B0D]/15 bg-white p-3 shadow-xl"
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => setViewYm(shiftMonthStr(viewYm, -1))}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#0B0B0D]/12 text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <CaretLeft size={13} weight="bold" aria-hidden="true" />
              </button>
              <span className="text-xs font-bold text-[#0B0B0D]">{monthLabel}</span>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => setViewYm(shiftMonthStr(viewYm, 1))}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#0B0B0D]/12 text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <CaretRight size={13} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#4B4B52]">
              {DAY_HEADERS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
              {cells.map((ymd, idx) => {
                if (!ymd) return <div key={`empty-${idx}`} />
                const isSelected = ymd === value
                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => {
                      onChange(ymd)
                      setOpen(false)
                    }}
                    className={`flex h-7 w-full cursor-pointer items-center justify-center rounded-md font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#0B0B0D] text-white'
                        : 'text-[#0B0B0D] hover:bg-[#F6F6F5]'
                    }`}
                  >
                    {Number(ymd.slice(8, 10))}
                  </button>
                )
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}

export function PeriodFilterBar({ value, onChange, compact = false }: PeriodFilterBarProps) {
  const today = getWibTodayStr()
  const thisMonth = today.slice(0, 7)
  const lastMonth = shiftMonthStr(thisMonth, -1)
  const currentYear = Number(today.slice(0, 4))
  const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => ({
    value: String(y),
    label: String(y),
  }))

  const [selectedYear, selectedMonthNum] = (value.month || thisMonth).split('-')

  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? 'text-[11px]' : 'text-xs'}`}>
      <div
        role="tablist"
        aria-label="Mode filter periode"
        className="inline-flex max-w-full overflow-x-auto rounded-lg border border-[#0B0B0D]/12 bg-white p-0.5"
      >
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={value.mode === m.id}
            onClick={() => onChange({ ...value, mode: m.id })}
            className={`cursor-pointer whitespace-nowrap rounded-md font-semibold transition-colors ${
              compact ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[36px] px-3 text-xs'
            } ${
              value.mode === m.id
                ? 'bg-[#0B0B0D] text-white'
                : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {value.mode === 'month' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...value, mode: 'month', month: lastMonth })}
            className={`cursor-pointer rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[34px] text-[11px]' : 'min-h-[38px] text-xs'
            } ${
              value.month === lastMonth
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
            }`}
          >
            Bulan Lalu
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...value, mode: 'month', month: thisMonth })}
            className={`cursor-pointer rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[34px] text-[11px]' : 'min-h-[38px] text-xs'
            } ${
              value.month === thisMonth
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
            }`}
          >
            Bulan Ini
          </button>
          <div className="w-[126px]">
            <CustomSelect
              size="sm"
              value={selectedMonthNum || '01'}
              onChange={(m) => onChange({ ...value, mode: 'month', month: `${selectedYear || currentYear}-${m}` })}
              options={MONTH_OPTIONS}
              placeholder="Bulan"
            />
          </div>
          <div className="w-[92px]">
            <CustomSelect
              size="sm"
              value={selectedYear || String(currentYear)}
              onChange={(y) => onChange({ ...value, mode: 'month', month: `${y}-${selectedMonthNum || '01'}` })}
              options={yearOptions}
              placeholder="Tahun"
            />
          </div>
        </div>
      )}

      {value.mode === 'date_range' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...value, mode: 'date_range', from: today, to: today })}
            className={`cursor-pointer rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[34px] text-[11px]' : 'min-h-[38px] text-xs'
            } ${
              value.from === today && value.to === today
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
            }`}
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...value, mode: 'date_range', from: shiftDaysStr(today, -6), to: today })}
            className={`cursor-pointer rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[34px] text-[11px]' : 'min-h-[38px] text-xs'
            } ${
              value.from === shiftDaysStr(today, -6) && value.to === today
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
            }`}
          >
            7 Hari
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...value, mode: 'date_range', from: shiftDaysStr(today, -13), to: today })}
            className={`cursor-pointer rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[34px] text-[11px]' : 'min-h-[38px] text-xs'
            } ${
              value.from === shiftDaysStr(today, -13) && value.to === today
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
            }`}
          >
            14 Hari
          </button>
          <CalendarDateButton
            value={value.from}
            onChange={(nextFrom) => onChange({ ...value, mode: 'date_range', from: nextFrom })}
            ariaLabel="Pilih tanggal mulai"
            compact={compact}
          />
          <span className="text-[#4B4B52]">s/d</span>
          <CalendarDateButton
            value={value.to}
            onChange={(nextTo) => onChange({ ...value, mode: 'date_range', to: nextTo })}
            ariaLabel="Pilih tanggal akhir"
            compact={compact}
          />
        </div>
      )}

      {value.mode === 'year' && (
        <div className="w-[106px]">
          <CustomSelect
            size="sm"
            value={value.year || String(currentYear)}
            onChange={(yr) => onChange({ ...value, mode: 'year', year: yr })}
            options={yearOptions}
            placeholder="Tahun"
          />
        </div>
      )}
    </div>
  )
}
