import { Outlet, Navigate, Link, NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import {
  ArrowSquareOut,
  BookOpenText,
  ChartBar,
  ChatsCircle,
  CheckSquareOffset,
  ClockUser,
  FileText,
  Gift,
  List,
  Money,
  ShieldCheck,
  UsersThree,
  Wallet,
  X,
  type Icon,
} from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'

type AdminNavItem = {
  to: string
  label: string
  end?: boolean
  show: boolean
  Icon: Icon
}

export function AdminLayout() {
  const location = useLocation()
  const { isLoading, profile } = useMember()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)

  const closeMenu = () => setIsMobileMenuOpen(false)

  if (isLoading) {
    return (
      <div className="finance-workbench flex min-h-screen items-center justify-center bg-[#F6F6F5] text-[#0B0B0D]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B0B0D]/15 border-t-[#0B0B0D]" />
      </div>
    )
  }

  // Access Control berdasarkan appRole & wewenang delegasi
  const isChairman = profile?.appRole === 'holding_admin'
  const canAssign = profile?.position?.can_assign_missions === true || profile?.appRole === 'unit_lead'
  const positionTitle = profile?.position?.title?.toLowerCase() || ''
  const isFinanceAuditor =
    profile?.appRole === 'finance' ||
    positionTitle.includes('cfo') ||
    positionTitle.includes('finance') ||
    positionTitle.includes('auditor')

  if (!profile || (!isChairman && !canAssign && !isFinanceAuditor)) {
    return <Navigate to="/" replace />
  }

  const allItems: AdminNavItem[] = [
    { to: '/admin', label: 'HR Management', end: true, show: true, Icon: UsersThree },
    { to: '/admin/attendance', label: 'Kehadiran & Progres', show: true, Icon: ClockUser },
    { to: '/admin/positions', label: 'Jabatan & Gaji', show: isChairman, Icon: ShieldCheck },
    { to: '/admin/payroll', label: 'Payroll Bulanan', show: isChairman || isFinanceAuditor, Icon: Money },
    { to: '/admin/bonus', label: 'Direct Bonus', show: isChairman, Icon: Gift },
    { to: '/admin/missions', label: 'Mission Management', show: true, Icon: CheckSquareOffset },
    { to: '/admin/withdrawals', label: 'Withdrawals', show: true, Icon: Wallet },
    { to: '/admin/treasury', label: 'Company Treasury', show: isChairman || isFinanceAuditor, Icon: ChartBar },
    { to: '/admin/guides', label: 'Panduan Jabatan', show: isChairman, Icon: BookOpenText },
    { to: '/admin/app-docs', label: 'Panduan App (CMS)', show: isChairman, Icon: FileText },
    { to: '/admin/chat', label: 'Diskusi Tim', show: true, Icon: ChatsCircle },
  ].filter((i) => i.show)

  const primaryTabs = [
    { to: '/admin', label: 'HR Roster', end: true },
    { to: '/admin/attendance', label: 'Kehadiran' },
    ...(isChairman || isFinanceAuditor ? [{ to: '/admin/payroll', label: 'Payroll' }] : []),
    { to: '/admin/missions', label: 'Missions' },
    { to: '/admin/withdrawals', label: 'Withdrawals' },
    ...(isChairman || isFinanceAuditor ? [{ to: '/admin/treasury', label: 'Treasury' }] : []),
    { to: '/admin/chat', label: 'Diskusi' },
  ]

  return (
    <div className="finance-workbench flex min-h-screen flex-col bg-[#F6F6F5] text-[#0B0B0D]">
      {/* TOP CRM NAVIGATION BAR */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#0B0B0D]/10 bg-white px-4 md:px-6">
        <Link to="/admin" className="flex shrink-0 items-center gap-2.5">
          <img
            src="/assets/logo/RINZ.png"
            alt="Rinz Group"
            width={30}
            height={30}
            className="h-7 w-7 object-contain"
          />
          <span className="text-sm font-bold tracking-tight text-[#0B0B0D]">RINZ GROUP</span>
          <span className="rounded bg-[#F6F6F5] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4B4B52]">
            Admin
          </span>
        </Link>

        {/* Center Primary Tabs */}
        <nav aria-label="Navigasi Utama Admin" className="hidden items-center gap-1 rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-1 md:flex">
          {primaryTabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex min-h-[36px] items-center rounded-md px-4 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#0B0B0D] !text-white'
                    : 'text-[#4B4B52] hover:bg-white hover:text-[#0B0B0D]'
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: Exit to Member Portal + Profile */}
        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            className="hidden min-h-[36px] items-center rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:!text-white sm:inline-flex"
          >
            Member Portal
          </Link>
          <Link
            to="/profile"
            aria-label="Profil saya"
            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#0B0B0D]/15 bg-[#0B0B0D] text-xs font-bold text-white"
          >
            {profile.avatarUrl && !avatarFailed ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                width={36}
                height={36}
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              profile.name.charAt(0).toUpperCase()
            )}
          </Link>
          <button
            type="button"
            aria-label="Buka menu navigasi admin"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 text-[#0B0B0D] hover:bg-[#F6F6F5] md:hidden"
            onClick={() => setIsMobileMenuOpen(true)}
          >
            <List size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* BODY: COMPACT ICON RAIL + MAIN WORKSPACE */}
      <div className="flex flex-1 min-h-0">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-16 shrink-0 flex-col items-center justify-between border-r border-[#0B0B0D]/10 bg-white py-4 md:flex">
          <nav aria-label="Pintasan Admin" className="flex flex-col items-center gap-1.5">
            {allItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                aria-label={item.label}
                className={({ isActive }) =>
                  `flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    isActive
                      ? 'bg-[#0B0B0D] !text-white'
                      : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
                  }`
                }
              >
                {({ isActive }) => (
                  <item.Icon size={20} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                )}
              </NavLink>
            ))}
          </nav>

          <Link
            to="/"
            title="Kembali ke Member Portal"
            aria-label="Kembali ke Member Portal"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#4B4B52] transition-colors hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
          >
            <ArrowSquareOut size={20} weight="regular" aria-hidden="true" />
          </Link>
        </aside>

        {/* Mobile Fullscreen Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-50 flex flex-col bg-white md:hidden"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-5">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/logo/RINZ.png"
                    alt="Rinz Group"
                    width={28}
                    height={28}
                    className="h-7 w-7 object-contain"
                  />
                  <span className="text-sm font-bold text-[#0B0B0D]">RINZ GROUP Admin</span>
                </div>
                <button
                  type="button"
                  aria-label="Tutup menu navigasi"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 text-[#0B0B0D] hover:bg-[#F6F6F5]"
                  onClick={closeMenu}
                >
                  <X size={20} weight="bold" aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="Navigasi Admin Mobile" className="flex-1 space-y-1.5 overflow-y-auto p-4">
                {allItems.map((item) => {
                  const isActive = item.end
                    ? location.pathname === item.to
                    : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={closeMenu}
                      className={`flex min-h-[44px] items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-[#0B0B0D] !text-white'
                          : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
                      }`}
                    >
                      <item.Icon size={20} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </nav>
              <div className="border-t border-[#0B0B0D]/10 p-4">
                <Link
                  to="/"
                  className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#0B0B0D] px-4 py-3 text-sm font-bold !text-white"
                  onClick={closeMenu}
                >
                  Kembali ke Member Portal
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Canvas */}
        <main className="min-w-0 flex-1 overflow-x-clip p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8 lg:pb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (Icons Only) */}
      <nav
        aria-label="Navigasi Bawah Admin"
        style={{
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
        }}
        className="fixed bottom-0 left-0 right-0 z-40 w-full border-t border-[#0B0B0D]/12 bg-white px-3 pt-2 md:hidden"
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-around',
            width: '100%',
          }}
        >
          {primaryTabs.map((tab) => {
            const matched = allItems.find((i) => i.to === tab.to)
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                aria-label={tab.label}
                title={tab.label}
                style={{ flex: 1, display: 'flex', justifyContent: 'center' }}
                className="py-0.5"
              >
                {({ isActive }) => (
                  <span
                    className={`flex h-11 w-12 items-center justify-center rounded-xl transition-colors ${
                      isActive
                        ? 'bg-[#0B0B0D] text-white'
                        : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
                    }`}
                  >
                    {matched && (
                      <matched.Icon size={22} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                    )}
                  </span>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
