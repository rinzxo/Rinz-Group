import { CaretLeft, CaretRight } from '@phosphor-icons/react'

interface PaginationBarProps {
  page: number
  totalItems: number
  pageSize: number
  onPageChange: (nextPage: number) => void
  itemLabel?: string
}

export function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = 'data',
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  if (totalPages <= 1) return null

  const start = (page - 1) * pageSize + 1
  const end = Math.min(totalItems, page * pageSize)

  return (
    <nav
      aria-label={`Navigasi halaman ${itemLabel}`}
      className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-[#0B0B0D]/10 pt-4 text-xs sm:flex-row"
    >
      <p className="text-[#4B4B52]">
        Menampilkan <strong className="text-[#0B0B0D]">{start}-{end}</strong> dari{' '}
        <strong className="text-[#0B0B0D]">{totalItems}</strong> {itemLabel}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#0B0B0D]/15 bg-white px-3 font-semibold text-[#0B0B0D] transition-colors hover:bg-[#F6F6F5] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px]"
        >
          <CaretLeft size={14} weight="bold" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>
        <span className="px-2 font-semibold tabular-nums text-[#0B0B0D]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Halaman berikutnya"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#0B0B0D]/15 bg-white px-3 font-semibold text-[#0B0B0D] transition-colors hover:bg-[#F6F6F5] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px]"
        >
          <span>Berikutnya</span>
          <CaretRight size={14} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}
