import { Outlet, Link, useLocation, Navigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import { useMember } from '../../context/MemberContext'
import { NdaGateway } from '../../components/NdaGateway'

export function MemberLayout() {
  const location = useLocation()
  const { isLoading, profile } = useMember()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const closeMenu = () => setIsMobileMenuOpen(false)

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0c0e]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[#d0b06f]" />
      </div>
    )
  }

  if (!profile) {
    return <Navigate to="/login" replace />
  }

  const navItems = [
    { to: '/', label: 'Dashboard' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/guides', label: 'Panduan Jabatan' },
    { to: '/missions', label: 'Missions' },
    { to: '/profile', label: 'My Profile' },
    { to: '/finance', label: 'Finance Report' },
    { to: '/chat', label: 'Messages' },
  ]

  const renderNavLinks = (isMobile: boolean = false) => (
    <>
      {navItems.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={isMobile ? closeMenu : undefined}
          className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
            location.pathname === item.to ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
          } ${isMobile ? 'text-lg py-4' : ''}`}
        >
          {item.label}
        </Link>
      ))}
      {profile?.level >= 10 && (
        <Link
          to="/admin"
          onClick={isMobile ? closeMenu : undefined}
          className={`mt-4 block rounded-lg px-4 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10 ${isMobile ? 'text-lg py-4 border border-red-500/30' : 'py-3'}`}
        >
          ★ Admin Panel
        </Link>
      )}
    </>
  )

  return (
    <div className="flex min-h-screen bg-[#0a0c0e] text-white">
      {/* Sidebar (Desktop) */}
      <aside className="hidden w-64 flex-col border-r border-white/5 bg-white/2 md:flex">
        <div className="flex h-16 items-center px-6 border-b border-white/5">
          <img src="/assets/logo/RINZ.png" alt="Rinz Member" className="h-8 object-contain" />
        </div>
        <nav className="flex-1 space-y-1 p-4">
          {renderNavLinks(false)}
        </nav>
        <div className="border-t border-white/5 p-4">
          <Link
            to="/login"
            className="block w-full rounded-lg px-4 py-3 text-sm font-medium text-red-400 transition-colors hover:bg-white/5 hover:text-red-300"
            onClick={() => {
              import('../../services/supabase').then(s => s.supabase.auth.signOut())
            }}
          >
            Sign Out
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Mobile Header */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/5 bg-white/2 px-6 md:hidden">
          <img src="/assets/logo/RINZ.png" alt="Rinz Member" className="h-6 object-contain" />
          <button 
            type="button" 
            className="text-white/60 hover:text-white p-2 -mr-2"
            onClick={() => setIsMobileMenuOpen(true)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        </header>

        {/* Mobile Fullscreen Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-xl md:hidden"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-6">
                <img src="/assets/logo/RINZ.png" alt="Rinz Member" className="h-6 object-contain" />
                <button 
                  type="button" 
                  className="text-white hover:text-red-400 p-2 -mr-2 transition-colors"
                  onClick={closeMenu}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>
              <nav className="flex-1 space-y-2 overflow-y-auto p-6">
                {renderNavLinks(true)}
              </nav>
              <div className="border-t border-white/10 p-6">
                <Link
                  to="/login"
                  className="block w-full rounded-xl bg-red-500/10 px-4 py-4 text-center text-base font-bold tracking-widest text-red-400 transition-colors hover:bg-red-500/20"
                  onClick={() => {
                    closeMenu();
                    import('../../services/supabase').then(s => s.supabase.auth.signOut())
                  }}
                >
                  SIGN OUT
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10">
          <NdaGateway>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </NdaGateway>
        </div>
      </main>
    </div>
  )
}
