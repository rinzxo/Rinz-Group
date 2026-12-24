import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import type { ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Info, Warning } from '@phosphor-icons/react'

type UIContextType = {
  showAlert: (message: string, title?: string) => Promise<void>
  showConfirm: (message: string, title?: string) => Promise<boolean>
}

const UIContext = createContext<UIContextType | undefined>(undefined)

type ModalState = {
  isOpen: boolean
  type: 'alert' | 'confirm'
  title: string
  message: string
  resolve: ((value: boolean | PromiseLike<boolean>) => void) | null
}

export function UIProvider({ children }: { children: ReactNode }) {
  const [modal, setModal] = useState<ModalState>({
    isOpen: false,
    type: 'alert',
    title: '',
    message: '',
    resolve: null,
  })

  const showAlert = useCallback((message: string, title = 'Notifikasi') => {
    return new Promise<void>((resolve) => {
      setModal({
        isOpen: true,
        type: 'alert',
        title,
        message,
        resolve: () => resolve(),
      })
    })
  }, [])

  const showConfirm = useCallback((message: string, title = 'Konfirmasi') => {
    return new Promise<boolean>((resolve) => {
      setModal({
        isOpen: true,
        type: 'confirm',
        title,
        message,
        resolve,
      })
    })
  }, [])

  const handleClose = useCallback((result: boolean) => {
    setModal((prev) => {
      if (prev.resolve) prev.resolve(result)
      return { ...prev, isOpen: false }
    })
  }, [])

  useEffect(() => {
    if (!modal.isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose(modal.type === 'alert')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modal.isOpen, modal.type, handleClose])

  return (
    <UIContext.Provider value={{ showAlert, showConfirm }}>
      {children}

      {/* Global Monochrome CRM Modal */}
      <AnimatePresence>
        {modal.isOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-ui-modal-title"
            className="finance-workbench fixed inset-0 z-[99999] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="absolute inset-0 bg-black/50"
              onClick={() => (modal.type === 'alert' ? handleClose(true) : handleClose(false))}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ duration: 0.14 }}
              className="relative w-full max-w-sm rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl"
            >
              <h3
                id="global-ui-modal-title"
                className="mb-2 flex items-center gap-2 text-base font-bold text-[#0B0B0D]"
              >
                {modal.type === 'confirm' ? (
                  <Warning size={20} weight="fill" className="shrink-0 text-[#0B0B0D]" aria-hidden="true" />
                ) : (
                  <Info size={20} weight="fill" className="shrink-0 text-[#0B0B0D]" aria-hidden="true" />
                )}
                {modal.title}
              </h3>
              <p className="mb-6 whitespace-pre-wrap text-sm leading-relaxed text-[#4B4B52]">
                {modal.message}
              </p>

              <div className="flex justify-end gap-2">
                {modal.type === 'confirm' && (
                  <button
                    type="button"
                    onClick={() => handleClose(false)}
                    className="min-h-[40px] rounded-lg border border-[#0B0B0D]/20 bg-white px-4 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#F6F6F5]"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleClose(true)}
                  className="min-h-[40px] rounded-lg bg-[#0B0B0D] px-5 text-xs font-bold text-white transition-colors hover:bg-[#27272A]"
                >
                  {modal.type === 'confirm' ? 'Konfirmasi' : 'OK'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </UIContext.Provider>
  )
}

export function useUI() {
  const context = useContext(UIContext)
  if (!context) {
    throw new Error('useUI must be used within a UIProvider')
  }
  return context
}
