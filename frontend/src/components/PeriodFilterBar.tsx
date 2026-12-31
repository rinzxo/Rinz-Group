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

export function PeriodFilterBar({ value, onChange, compact = false }: PeriodFilterBarProps) {
  const today = getWibTodayStr()
  const thisMonth = today.slice(0, 7)
  const lastMonth = shiftMonthStr(thisMonth, -1)
  const currentYear = Number(today.slice(0, 4))
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1].map(String)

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
            className={`whitespace-nowrap rounded-md font-semibold transition-colors ${
              compact ? 'min-h-[30px] px-2.5 text-[11px]' : 'min-h-[36px] px-3 text-xs'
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
            className={`rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[32px] text-[11px]' : 'min-h-[38px] text-xs'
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
            className={`rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[32px] text-[11px]' : 'min-h-[38px] text-xs'
            } ${
              value.month === thisMonth
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
            }`}
          >
            Bulan Ini
          </button>
          <input
            type="month"
            aria-label="Pilih bulan tertentu"
            value={value.month}
            onChange={(e) => {
              if (e.target.value) onChange({ ...value, mode: 'month', month: e.target.value })
            }}
            className={`rounded-lg border border-[#0B0B0D]/18 bg-white px-2.5 font-semibold text-[#0B0B0D] ${
              compact ? 'min-h-[32px] text-[11px]' : 'min-h-[38px] text-xs'
            }`}
          />
        </div>
      )}

      {value.mode === 'date_range' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...value, mode: 'date_range', from: today, to: today })}
            className={`rounded-lg border px-2.5 font-semibold transition-colors ${
              compact ? 'min-h-[32px] text-[11px]' : 'min-h-[38px] text-xs'
            } ${
              value.from === today && value.to === today
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
            }`}
          >
            Hari Ini
          </button>
          <input
            type="date"
            aria-label="Tanggal mulai"
            value={value.from}
            onChange={(e) => {
              if (e.target.value) onChange({ ...value, mode: 'date_range', from: e.target.value })
            }}
            className={`rounded-lg border border-[#0B0B0D]/18 bg-white px-2 font-semibold text-[#0B0B0D] ${
              compact ? 'min-h-[32px] text-[11px]' : 'min-h-[38px] text-xs'
            }`}
          />
          <span className="text-[#4B4B52]">s/d</span>
          <input
            type="date"
            aria-label="Tanggal akhir"
            value={value.to}
            onChange={(e) => {
              if (e.target.value) onChange({ ...value, mode: 'date_range', to: e.target.value })
            }}
            className={`rounded-lg border border-[#0B0B0D]/18 bg-white px-2 font-semibold text-[#0B0B0D] ${
              compact ? 'min-h-[32px] text-[11px]' : 'min-h-[38px] text-xs'
            }`}
          />
        </div>
      )}

      {value.mode === 'year' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {yearOptions.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => onChange({ ...value, mode: 'year', year: yr })}
              className={`rounded-lg border px-3 font-semibold transition-colors ${
                compact ? 'min-h-[32px] text-[11px]' : 'min-h-[38px] text-xs'
              } ${
                value.year === yr
                  ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                  : 'border-[#0B0B0D]/15 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
