import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useUiText } from '../i18n/useUiText'

import { CloudinaryImage } from './CloudinaryImage'

const fallbackBrandLogo = '/assets/logo/RINZ.png'

type NavbarProps = {
  logoPublicId?: string
  companyName?: string
}

function DesktopNavLink({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `rounded-full border px-5 py-3 text-xs tracking-[0.3em] uppercase transition-all duration-300 ${
          isActive
            ? 'border-white bg-white text-black shadow-[0_0_0_1px_rgba(255,255,255,0.35),0_10px_30px_rgba(255,255,255,0.14)]'
            : 'border-white/6 bg-white/4 text-white/84 hover:border-white/28 hover:bg-white/22 hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <span className={isActive ? 'text-black' : 'text-white'}>
          {label}
        </span>
      )}
    </NavLink>
  )
}

export function MainSiteNavbar({ logoPublicId, companyName }: NavbarProps) {
  const [open, setOpen] = useState(false)
  const { locale, setLocale, strings } = useUiText()

  const navItems = [
    { to: '/', label: strings.home },
    { to: '/about', label: strings.about },
    { to: '/people', label: strings.people },
    { to: '/news', label: strings.news },
  ]

  useEffect(() => {
    if (!open) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <>
      <div className="fixed top-[calc(1rem+var(--safe-area-top))] left-1/2 z-50 hidden w-[min(calc(100%-3rem),76rem)] -translate-x-1/2 md:block">
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="glass-panel grid grid-cols-[1fr_auto_1fr] items-center rounded-full border-white/18 bg-[linear-gradient(180deg,rgba(255,255,255,0.14),rgba(255,255,255,0.06))] px-4 py-3 shadow-[0_24px_70px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.16)]"
        >
          <div className="justify-self-start">
            <img
              src={fallbackBrandLogo}
              alt={companyName || 'Rinz Group'}
              className="h-12 w-auto object-contain opacity-95"
            />
          </div>

          <nav className="flex items-center justify-center gap-2">
            {navItems.map((item) => (
              <DesktopNavLink key={item.to} to={item.to} label={item.label} />
            ))}
          </nav>

          <div className="justify-self-end">
            <div className="flex items-center gap-3">
              <div className="flex rounded-full border border-white/10 bg-white/6 p-1">
                <button
                  type="button"
                  onClick={() => setLocale('id')}
                  className={`rounded-full px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                    locale === 'id' ? 'bg-white text-black' : 'text-white/62 hover:text-white'
                  }`}
                >
                  {strings.indonesian}
                </button>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={`rounded-full px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                    locale === 'en' ? 'bg-white text-black' : 'text-white/62 hover:text-white'
                  }`}
                >
                  {strings.english}
                </button>
              </div>
              <a
                href="/#business-units"
                className="inline-flex items-center justify-center rounded-full border border-white bg-white px-5 py-3 text-xs font-semibold tracking-[0.3em] uppercase shadow-[0_12px_32px_rgba(255,255,255,0.18)] transition-all duration-300 hover:bg-white/90"
              >
                <span className="text-black">{strings.exploreUnits}</span>
              </a>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="fixed top-[calc(0.875rem+var(--safe-area-top))] left-1/2 z-50 w-[min(calc(100%-2rem-var(--safe-area-left)-var(--safe-area-right)),42rem)] -translate-x-1/2 md:hidden">
        <motion.button
          type="button"
          onClick={() => setOpen(true)}
          initial={{ opacity: 0, y: -12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="glass-panel flex w-full items-center justify-between gap-3 rounded-full border-white/18 bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0.06))] px-4 py-3 text-left transition-colors duration-300 hover:bg-white/18"
        >
          <span className="flex items-center gap-3">
            <img
              src={fallbackBrandLogo}
              alt={companyName || 'Rinz Group'}
              className="h-10 w-auto object-contain opacity-95"
            />
          </span>
          <span className="flex items-center gap-3">
            <span className="text-right">
              <span className="block text-[10px] tracking-[0.35em] text-white/62 uppercase">
                {strings.navigate}
              </span>
              <span className="mt-1 block text-sm text-white">{strings.openMenu}</span>
            </span>
            <span className="space-y-1.5">
              <span className="block h-px w-4 bg-white" />
              <span className="block h-px w-4 bg-white" />
              <span className="block h-px w-4 bg-white" />
            </span>
          </span>
        </motion.button>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            key="mobile-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            className="fixed inset-0 z-60 md:hidden"
          >
            <div className="absolute inset-0 bg-black/86 backdrop-blur-2xl" />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex min-h-dvh flex-col overflow-y-auto px-6 pt-[calc(1rem+var(--safe-area-top))] pr-[calc(1.5rem+var(--safe-area-right))] pb-[calc(1rem+var(--safe-area-bottom))] pl-[calc(1.5rem+var(--safe-area-left))]"
            >
              <div className="mb-8 flex items-center justify-between">
                {logoPublicId ? (
                  <CloudinaryImage
                    publicId={logoPublicId}
                    alt={companyName || 'Rinz Group'}
                    className="h-10 w-auto object-contain opacity-95"
                  />
                ) : (
                  <img
                    src={fallbackBrandLogo}
                    alt={companyName || 'Rinz Group'}
                    className="h-10 w-auto object-contain opacity-95"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="glass-panel rounded-full border border-white/18 bg-white/10 px-4 py-3 text-xs tracking-[0.3em] text-white uppercase transition-colors duration-300 hover:bg-white/18"
                >
                  {strings.close}
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-center gap-4 py-4">
                {navItems.map((item, index) => (
                  <motion.div
                    key={item.to}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                    transition={{ delay: 0.05 + index * 0.06, duration: 0.26 }}
                  >
                    <NavLink
                      to={item.to}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between rounded-[28px] border px-5 py-5 transition-all duration-300 ${
                          isActive
                            ? 'border-white bg-white text-black shadow-[0_10px_30px_rgba(255,255,255,0.12)]'
                            : 'border-white/16 bg-white/10 text-white hover:border-white/28 hover:bg-white/20 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={`font-(--font-display) text-3xl tracking-[-0.04em] ${
                              isActive ? 'text-black' : 'text-white'
                            }`}
                          >
                            {item.label}
                          </span>
                          <span className={isActive ? 'text-black/55' : 'text-white/40'}>/</span>
                        </>
                      )}
                    </NavLink>
                  </motion.div>
                ))}
              </div>

              <div className="mt-6 pb-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex rounded-full border border-white/10 bg-white/6 p-1">
                    <button
                      type="button"
                      onClick={() => setLocale('id')}
                      className={`rounded-full px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                        locale === 'id' ? 'bg-white text-black' : 'text-white/62 hover:text-white'
                      }`}
                    >
                      {strings.indonesian}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocale('en')}
                      className={`rounded-full px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                        locale === 'en' ? 'bg-white text-black' : 'text-white/62 hover:text-white'
                      }`}
                    >
                      {strings.english}
                    </button>
                  </div>
                  <a
                    href="/#business-units"
                    onClick={() => setOpen(false)}
                    className="flex flex-1 items-center justify-center rounded-full border border-white bg-white px-6 py-5 text-sm font-semibold tracking-[0.3em] uppercase shadow-[0_14px_34px_rgba(255,255,255,0.18)] transition-all duration-300 hover:bg-white/90"
                  >
                    <span className="text-black">{strings.exploreUnits}</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}
