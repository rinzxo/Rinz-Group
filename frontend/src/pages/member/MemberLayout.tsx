import { Outlet, Link, useLocation, Navigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useMember } from '../../context/MemberContext'
import { NdaGateway } from '../../components/NdaGateway'

export function MemberLayout() {
  const location = useLocation()
  const { isLoading, profile } = useMember()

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

  return (
    <div className="flex min-h-screen bg-[#0a0c0e] text-white">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-white/5 bg-white/2 md:flex">
        <div className="flex h-16 items-center px-6 border-b border-white/5">
          <img src="/assets/logo/RINZ.png" alt="Rinz Member" className="h-8 object-contain" />
        </div>
        <nav className="flex-1 space-y-1 p-4">
          <Link
            to="/"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            Dashboard
          </Link>
          <Link
            to="/calendar"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/calendar' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            Calendar
          </Link>
          <Link
            to="/guides"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/guides' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            Panduan Jabatan
          </Link>
          <Link
            to="/missions"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/missions' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            Missions
          </Link>
          <Link
            to="/profile"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/profile' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            My Profile
          </Link>
          <Link
            to="/finance"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/finance' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            Finance Report
          </Link>
          <Link
            to="/chat"
            className={`block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
              location.pathname === '/chat' ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            Messages
          </Link>
          {profile?.level >= 10 && (
            <Link
              to="/admin"
              className="mt-4 block rounded-lg px-4 py-3 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10"
            >
              ★ Admin Panel
            </Link>
          )}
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
        <header className="flex h-16 items-center justify-between border-b border-white/5 bg-white/2 px-6 md:hidden">
          <img src="/assets/logo/RINZ.png" alt="Rinz Member" className="h-6 object-contain" />
          <button type="button" className="text-white/60 hover:text-white">
            Menu
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6 lg:p-10">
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
