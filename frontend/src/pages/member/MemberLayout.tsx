import { Outlet, Link, NavLink, useLocation, Navigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useEffect, useState } from 'react'
import {
  BookOpenText,
  Briefcase,
  CalendarBlank,
  ChartBar,
  ChatsCircle,
  CheckSquareOffset,
  Database,
  Gavel,
  List,
  Receipt,
  SignOut,
  Sparkle,
  SquaresFour,
  Ticket as TicketIcon,
  UserCircle,
  X,
  type Icon,
} from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { NdaGateway } from '../../components/NdaGateway'
import { AttendanceGateway } from '../../components/AttendanceGateway'
import { fetchIsMajorityDirector } from '../../services/psa'

type NavIconItem = {
  to: string
  label: string
  end?: boolean
  Icon: Icon
}

const primaryTabs = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/crm', label: 'CRM' },
  { to: '/tickets', label: 'Tickets' },
  { to: '/missions', label: 'Work' },
  { to: '/billing', label: 'Billing' },
  { to: '/board', label: 'Board' },
  { to: '/executive-ai', label: 'Asisten AI' },
  { to: '/chat', label: 'Diskusi' },
]

const railItems: NavIconItem[] = [
  { to: '/', label: 'Dashboard', end: true, Icon: SquaresFour },
  { to: '/crm', label: 'CRM & Kontrak', Icon: Briefcase },
  { to: '/tickets', label: 'Service Tickets', Icon: TicketIcon },
  { to: '/missions', label: 'Work & Missions', Icon: CheckSquareOffset },
  { to: '/billing', label: 'ERP Billing', Icon: Receipt },
  { to: '/board', label: 'Board of Executive', Icon: Gavel },
  { to: '/executive-ai', label: 'Asisten AI Dirut', Icon: Sparkle },
  { to: '/chat', label: 'Diskusi Tim', Icon: ChatsCircle },
  { to: '/calendar', label: 'Calendar', Icon: CalendarBlank },
  { to: '/guides', label: 'Panduan Jabatan', Icon: BookOpenText },
  { to: '/finance', label: 'Finance Report', Icon: ChartBar },
  { to: '/db-backup', label: 'DB Backup & Migrasi', Icon: Database },
  { to: '/profile', label: 'My Profile', Icon: UserCircle },
]

export function MemberLayout() {
  const location = useLocation()
  const { isLoading, profile } = useMember()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [isMajorityDirector, setIsMajorityDirector] = useState(false)

  useEffect(() => {
    if (!profile?.id) return
    let active = true
    void fetchIsMajorityDirector().then((ok) => {
      if (active) setIsMajorityDirector(ok)
    })
    return () => {
      active = false
    }
  }, [profile?.id])

  const closeMenu = () => setIsMobileMenuOpen(false)

  if (isLoading) {
    return (
      <div className="finance-workbench flex min-h-screen items-center justify-center bg-[#F6F6F5] text-[#0B0B0D]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B0B0D]/15 border-t-[#0B0B0D]" />
      </div>
    )
  }

  if (!profile) {
    return <Navigate to="/login" replace />
  }

  // Isolasi eksternal: role client langsung diarahkan ke Client Portal
  if (profile.appRole === 'client') {
    return <Navigate to="/portal" replace />
  }

  const canViewBilling =
    profile.appRole === 'holding_admin' ||
    profile.appRole === 'finance' ||
    profile.appRole === 'unit_lead' ||
    (profile.sharePct ?? 0) > 51

  const canViewBoard =
    profile.appRole === 'holding_admin' ||
    profile.position?.category === 'C-Suite' ||
    (profile.sharePct ?? 0) > 0

  const visiblePrimaryTabs = primaryTabs.filter(
    (t) =>
      (t.to !== '/billing' || canViewBilling) &&
      (t.to !== '/board' || canViewBoard) &&
      (t.to !== '/executive-ai' || isMajorityDirector)
  )
  const visibleRailItems = railItems.filter(
    (i) =>
      (i.to !== '/billing' || canViewBilling) &&
      (i.to !== '/board' || canViewBoard) &&
      (i.to !== '/executive-ai' || isMajorityDirector) &&
      (i.to !== '/db-backup' || profile.appRole === 'holding_admin')
  )

  const isAdminEligible =
    profile.appRole === 'holding_admin' ||
    profile.appRole === 'finance' ||
    profile.appRole === 'unit_lead' ||
    profile.position?.can_assign_missions === true ||
    profile.position?.title?.toLowerCase().includes('cfo') ||
    profile.position?.title?.toLowerCase().includes('finance') ||
    profile.position?.title?.toLowerCase().includes('auditor')

  const handleSignOut = () => {
    closeMenu()
    import('../../services/supabase').then((s) => s.supabase.auth.signOut())
  }

  return (
    <div className="finance-workbench flex min-h-screen flex-col bg-[#F6F6F5] text-[#0B0B0D]">
      {/* TOP CRM NAVIGATION BAR */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#0B0B0D]/10 bg-white px-4 md:px-6">
        {/* Left: RINZ GROUP Admin Logo */}
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <img
            src="/assets/logo/RINZ.png"
            alt="Rinz Group"
            width={30}
            height={30}
            className="h-7 w-7 object-contain"
          />
          <span className="text-sm font-bold tracking-tight text-[#0B0B0D]">RINZ GROUP</span>
        </Link>

        {/* Center: Horizontal Primary Tabs (Desktop) */}
        <nav aria-label="Navigasi Utama" className="hidden items-center gap-1 rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-1 md:flex">
          {visiblePrimaryTabs.map((tab) => (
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

        {/* Right: Admin Switch + Profile Chip + Mobile Hamburger */}
        <div className="flex items-center gap-2.5">
          {isAdminEligible && (
            <Link
              to="/admin"
              className="hidden min-h-[36px] items-center rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:!text-white sm:inline-flex"
            >
              Admin Panel
            </Link>
          )}
          <Link
            to="/profile"
            aria-label="Buka profil saya"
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
            aria-label="Buka menu navigasi"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 text-[#0B0B0D] hover:bg-[#F6F6F5] md:hidden"
            onClick={() => setIsMobileMenuOpen(true)}
          >
            <List size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* BODY: COMPACT ICON RAIL + MAIN WORKSPACE */}
      <div className="flex flex-1 min-h-0">
        {/* Left Vertical Icon Rail (Desktop) */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-16 shrink-0 flex-col items-center justify-between border-r border-[#0B0B0D]/10 bg-white py-4 md:flex">
          <nav aria-label="Pintasan Menu" className="flex flex-col items-center gap-1.5">
            {visibleRailItems.map((item) => (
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
            to="/login"
            title="Sign Out"
            aria-label="Sign Out"
            onClick={handleSignOut}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#4B4B52] transition-colors hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
          >
            <SignOut size={20} weight="regular" aria-hidden="true" />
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
                  <span className="text-sm font-bold text-[#0B0B0D]">RINZ GROUP</span>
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
              <nav aria-label="Navigasi Member Mobile" className="flex-1 space-y-1.5 overflow-y-auto p-4">
                {visibleRailItems.map((item) => {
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
                {isAdminEligible && (
                  <Link
                    to="/admin"
                    onClick={closeMenu}
                    className="mt-3 flex min-h-[44px] items-center justify-center rounded-lg border border-[#0B0B0D]/20 bg-[#F6F6F5] px-4 py-3 text-sm font-bold text-[#0B0B0D]"
                  >
                    Admin Panel
                  </Link>
                )}
              </nav>
              <div className="border-t border-[#0B0B0D]/10 p-4">
                <Link
                  to="/login"
                  className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#0B0B0D] px-4 py-3 text-sm font-bold !text-white"
                  onClick={handleSignOut}
                >
                  Sign Out
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Canvas */}
        <main className="min-w-0 flex-1 overflow-x-clip p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8 lg:pb-8">
          <NdaGateway>
            <AttendanceGateway />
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
          </NdaGateway>
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (Icons Only) */}
      <nav
        aria-label="Navigasi Bawah Member"
        style={{
          display: undefined,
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
          {visibleRailItems.slice(0, 5).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-label={item.label}
              title={item.label}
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
                  <item.Icon size={22} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
