import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { CaretDown, Check } from '@phosphor-icons/react'

export type Option = {
  label: string
  value: string
  sublabel?: string
}

type CustomSelectProps = {
  id?: string
  options: Option[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  required?: boolean
  disabled?: boolean
  size?: 'sm' | 'md'
}

export function CustomSelect({
  id,
  options,
  value,
  onChange,
  placeholder = 'Pilih opsi...',
  className = '',
  required,
  disabled = false,
  size = 'md',
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [dropdownPos, setDropdownPos] = useState({
    top: 0,
    bottom: 0,
    left: 0,
    width: 0,
    spaceBelow: 300,
  })
  const containerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find((opt) => opt.value === value)

  const updatePosition = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect()
      setDropdownPos({
        top: rect.bottom,
        bottom: window.innerHeight - rect.top,
        left: rect.left,
        width: rect.width,
        spaceBelow: window.innerHeight - rect.bottom,
      })
    }
  }

  useEffect(() => {
    if (!isOpen) return
    updatePosition()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('scroll', updatePosition, true)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const openUpward = dropdownPos.spaceBelow < 220

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {required && (
        <input
          type="text"
          value={value}
          onChange={() => {}}
          required
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-0"
          tabIndex={-1}
        />
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (disabled) return
          updatePosition()
          setIsOpen((prev) => !prev)
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border text-left transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
          size === 'sm' ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[42px] px-3.5 py-2 text-sm'
        } ${
          isOpen
            ? 'border-[#0B0B0D] bg-white text-[#0B0B0D]'
            : 'border-[#0B0B0D]/18 bg-[#F6F6F5] text-[#0B0B0D] hover:border-[#0B0B0D]/35 hover:bg-white'
        }`}
      >
        <span className={`truncate font-medium ${selectedOption ? 'text-[#0B0B0D]' : 'text-[#4B4B52]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <CaretDown
          size={14}
          weight="bold"
          aria-hidden="true"
          className={`shrink-0 text-[#4B4B52] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#0B0B0D]' : ''
          }`}
        />
      </button>

      {createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={dropdownRef}
              role="listbox"
              initial={{ opacity: 0, y: openUpward ? 6 : -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: openUpward ? 6 : -6, scale: 0.98 }}
              transition={{ duration: 0.12 }}
              style={{
                position: 'fixed',
                top: openUpward ? 'auto' : `${dropdownPos.top + 6}px`,
                bottom: openUpward ? `${dropdownPos.bottom + 6}px` : 'auto',
                left: `${dropdownPos.left}px`,
                width: `${Math.max(dropdownPos.width, 200)}px`,
                transformOrigin: openUpward ? 'bottom' : 'top',
                zIndex: 999999,
              }}
              className="max-h-64 overflow-y-auto rounded-xl border border-[#0B0B0D]/12 bg-white p-1.5 shadow-xl"
            >
              {options.map((opt) => {
                const isSelected = value === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value)
                      setIsOpen(false)
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                      size === 'sm' ? 'text-xs' : 'text-sm'
                    } ${
                      isSelected
                        ? 'bg-[#0B0B0D] font-semibold text-white'
                        : 'text-[#0B0B0D] hover:bg-[#F6F6F5]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{opt.label}</p>
                      {opt.sublabel && (
                        <p
                          className={`truncate text-[11px] ${
                            isSelected ? 'text-white/70' : 'text-[#4B4B52]'
                          }`}
                        >
                          {opt.sublabel}
                        </p>
                      )}
                    </div>
                    {isSelected && <Check size={14} weight="bold" className="shrink-0" aria-hidden="true" />}
                  </button>
                )
              })}
              {options.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-[#4B4B52]">
                  Tidak ada opsi tersedia
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}
