import { createContext, useContext, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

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

  const showAlert = useCallback((message: string, title = 'Notification') => {
    return new Promise<void>((resolve) => {
      setModal({
        isOpen: true,
        type: 'alert',
        title,
        message,
        resolve: () => resolve(), // Alert resolve doesn't return value
      })
    })
  }, [])

  const showConfirm = useCallback((message: string, title = 'Confirmation') => {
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

  const handleClose = (result: boolean) => {
    setModal((prev) => {
      if (prev.resolve) prev.resolve(result)
      return { ...prev, isOpen: false }
    })
  }

  return (
    <UIContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      
      {/* Global UI Modal */}
      <AnimatePresence>
        {modal.isOpen && (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => modal.type === 'alert' ? handleClose(true) : handleClose(false)}
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-[#0a0c0e] p-6 shadow-2xl"
            >
              {/* Decorative Background */}
              <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#d0b06f]/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="relative">
                <h3 className="mb-2 text-lg font-bold text-white flex items-center gap-2">
                  {modal.type === 'confirm' ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d0b06f" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4m0 4h.01"/></svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d0b06f" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></svg>
                  )}
                  {modal.title}
                </h3>
                <p className="mb-8 text-sm text-white/70 leading-relaxed whitespace-pre-wrap">{modal.message}</p>
                
                <div className="flex gap-3 justify-end">
                  {modal.type === 'confirm' && (
                    <button
                      onClick={() => handleClose(false)}
                      className="rounded-xl px-4 py-2 text-sm font-semibold text-white/60 hover:bg-white/10 hover:text-white transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={() => handleClose(true)}
                    className="rounded-xl bg-[#d0b06f] px-6 py-2 text-sm font-bold text-black shadow-[0_0_15px_rgba(208,176,111,0.3)] hover:bg-[#d0b06f]/90 transition-colors"
                  >
                    {modal.type === 'confirm' ? 'Confirm' : 'OK'}
                  </button>
                </div>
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
