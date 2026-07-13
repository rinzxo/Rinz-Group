import { Outlet, Navigate, Link, NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import { useMember } from '../../context/MemberContext'

export function AdminLayout() {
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

  // Access Control: Must be Chairman (Level 10) OR have delegation authority
  const isChairman = (profile?.level ?? 0) >= 10
  const canAssign = profile?.position?.can_assign_missions === true
  const isFinanceAuditor = profile?.position?.title?.toLowerCase().includes('finance') || profile?.position?.title?.toLowerCase().includes('auditor')

  if (!profile || (!isChairman && !canAssign && !isFinanceAuditor)) {
    return <Navigate to="/" replace />
  }

  const renderNavLinks = (isMobile: boolean = false) => {
    const linkClass = (isActive: boolean) => 
      `block rounded-xl px-4 text-sm font-semibold transition-colors ${isActive ? (isMobile ? 'bg-red-500/20 text-white' : 'bg-white/10 text-white') : 'text-white/60 hover:bg-white/5 hover:text-white'} ${isMobile ? 'text-lg py-4' : 'py-3'}`
    
    return (
      <>
        <NavLink to="/admin" end onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
          HR Management
        </NavLink>
        {isChairman && (
          <>
            <NavLink to="/admin/positions" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
              Roles & Delegation
            </NavLink>
            <NavLink to="/admin/bonus" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
              Direct Bonus
            </NavLink>
            <NavLink to="/admin/guides" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
              Panduan Jabatan
            </NavLink>
            <NavLink to="/admin/app-docs" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
              Panduan App (CMS)
            </NavLink>
          </>
        )}
        <NavLink to="/admin/missions" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
          Mission Management
        </NavLink>
        <NavLink to="/admin/withdrawals" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
          Withdrawals
        </NavLink>
        {(isChairman || isFinanceAuditor) && (
          <NavLink to="/admin/treasury" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
            Company Treasury
          </NavLink>
        )}
        <NavLink to="/admin/chat" onClick={isMobile ? closeMenu : undefined} className={({isActive}) => linkClass(isActive)}>
          Messages
        </NavLink>
      </>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#050607] text-white">
      {/* Sidebar (Desktop) */}
      <aside className="hidden w-64 flex-col border-r border-white/5 bg-[#0a0c0e] md:flex">
        <div className="flex h-16 items-center px-6 border-b border-white/5">
          <img src="/assets/logo/RINZ.png" alt="Rinz Admin" className="h-8 object-contain" />
        </div>
        <nav className="flex-1 space-y-1 p-4">
          {renderNavLinks(false)}
        </nav>
        <div className="border-t border-white/5 p-4">
          <Link
            to="/"
            className="block rounded-lg px-4 py-3 text-sm font-medium transition-colors text-white/60 hover:bg-white/5 hover:text-white"
          >
            Exit to Member Portal
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Mobile Header */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/5 bg-[#0a0c0e] px-6 md:hidden">
          <img src="/assets/logo/RINZ.png" alt="Rinz Admin" className="h-6 object-contain" />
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
                <img src="/assets/logo/RINZ.png" alt="Rinz Admin" className="h-6 object-contain" />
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
                  to="/"
                  className="block w-full rounded-xl bg-white/10 px-4 py-4 text-center text-base font-bold tracking-widest text-white transition-colors hover:bg-white/20"
                  onClick={closeMenu}
                >
                  EXIT TO MEMBER PORTAL
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10">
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
        </div>
      </main>
    </div>
  )
}
