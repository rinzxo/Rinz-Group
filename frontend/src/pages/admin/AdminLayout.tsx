import { Outlet, Navigate, Link, NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useMember } from '../../context/MemberContext'

export function AdminLayout() {
  const location = useLocation()
  const { isLoading, profile } = useMember()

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

  return (
    <div className="flex min-h-screen bg-[#050607] text-white">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-white/5 bg-[#0a0c0e] md:flex">
        <div className="flex h-16 items-center px-6 border-b border-white/5">
          <img src="/assets/logo/RINZ.png" alt="Rinz Admin" className="h-8 object-contain" />
        </div>
        <nav className="flex-1 space-y-1 p-4">
          <Link
            to="/admin"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/admin' ? 'bg-red-500/10 text-red-400' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            HR Management
          </Link>
          {isChairman && (
            <>
              <Link
                to="/admin/positions"
                className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                  location.pathname === '/admin/positions' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
                }`}
              >
                Roles & Delegation
              </Link>
              <Link
                to="/admin/bonus"
                className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                  location.pathname === '/admin/bonus' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
                }`}
              >
                Direct Bonus
              </Link>
              <Link
                to="/admin/guides"
                className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                  location.pathname === '/admin/guides' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
                }`}
              >
                Panduan Jabatan
              </Link>
            </>
          )}
          
          <Link
            to="/admin/missions"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/admin/missions' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            Mission Management
          </Link>

          <NavLink 
            to="/admin/withdrawals"
            className={({ isActive }) => `block rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
          >
            Withdrawals
          </NavLink>

          {(isChairman || isFinanceAuditor) && (
            <NavLink 
              to="/admin/treasury"
              className={({ isActive }) => `block rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
            >
              Company Treasury
            </NavLink>
          )}

          <NavLink 
            to="/admin/chat"
            className={({ isActive }) => `block rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
          >
            Messages
          </NavLink>
          <Link
            to="/"
            className="block rounded-lg px-4 py-3 text-sm font-medium transition-colors text-white/60 hover:bg-white/5 hover:text-white"
          >
            Exit to Member Portal
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Mobile Header */}
        <header className="flex h-16 items-center justify-between border-b border-white/5 bg-[#0a0c0e] px-6 md:hidden">
          <img src="/assets/logo/RINZ.png" alt="Rinz Admin" className="h-6 object-contain" />
          <div className="flex gap-4">
            <Link to="/admin/missions" className="text-xs text-white/60 hover:text-white">Missions</Link>
            <Link to="/admin/guides" className="text-xs text-white/60 hover:text-white">Panduan Jabatan</Link>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 lg:p-10">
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
