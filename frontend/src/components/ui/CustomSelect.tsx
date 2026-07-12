import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'

export type Option = {
  label: string
  value: string
}

type CustomSelectProps = {
  options: Option[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  required?: boolean
}

export function CustomSelect({ options, value, onChange, placeholder = 'Select an option', className = '', required }: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [dropdownPos, setDropdownPos] = useState({ top: 0, bottom: 0, left: 0, width: 0, spaceBelow: 0 })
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

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Hidden native input for required form validation */}
      {required && (
        <input
          type="text"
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
        <span className={selectedOption ? 'text-white' : 'text-white/50'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <motion.svg
          animate={{ rotate: isOpen ? 180 : 0 }}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-white/50"
        >
          <path d="M6 9l6 6 6-6" />
        </motion.svg>
      </button>

      {createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={dropdownRef}
              initial={{ opacity: 0, y: dropdownPos.spaceBelow < 200 ? 10 : -10, scaleY: 0.95 }}
              animate={{ opacity: 1, y: 0, scaleY: 1 }}
              exit={{ opacity: 0, y: dropdownPos.spaceBelow < 200 ? 10 : -10, scaleY: 0.95 }}
              transition={{ duration: 0.15 }}
              style={{ 
                position: 'fixed',
                top: dropdownPos.spaceBelow < 200 ? 'auto' : `${dropdownPos.top + 8}px`,
                bottom: dropdownPos.spaceBelow < 200 ? `${dropdownPos.bottom + 8}px` : 'auto',
                left: `${dropdownPos.left}px`,
                width: `${dropdownPos.width}px`,
                transformOrigin: dropdownPos.spaceBelow < 200 ? 'bottom' : 'top',
                zIndex: 999999
              }}
              className="max-h-60 overflow-y-auto rounded-xl border border-white/10 bg-[#121519] py-2 shadow-2xl custom-scrollbar"
            >
              {options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value)
                    setIsOpen(false)
                  }}
                  className={`w-full flex items-center justify-start text-left px-4 py-2.5 text-sm transition-colors ${
                    value === opt.value
                      ? 'bg-[#d0b06f]/10 text-[#d0b06f]'
                      : 'text-white/80 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {options.length === 0 && (
                <div className="px-4 py-3 text-sm text-white/40 text-center">No options available</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}
