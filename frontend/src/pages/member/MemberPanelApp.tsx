// @ts-nocheck - Workaround for IDE caching issue on newly created files
import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MainHubSkeleton } from '../../components/Skeleton'
import { MemberLayout } from './MemberLayout'
import { MemberProvider } from '../../context/MemberContext'

const LoginPage = lazy(() => import('./LoginPage').then((m) => ({ default: m.LoginPage })))
const DashboardPage = lazy(() => import('./DashboardPage').then((m) => ({ default: m.DashboardPage })))

const GuidesPage = lazy(() => import('./GuidesPage').then((m) => ({ default: m.GuidesPage })))
const CalendarPage = lazy(() => import('./CalendarPage').then((m) => ({ default: m.CalendarPage })))
const MissionsPage = lazy(() => import('./MissionsPage').then((m) => ({ default: m.MissionsPage })))
const MissionForumPage = lazy(() => import('./MissionForumPage').then((m) => ({ default: m.MissionForumPage })))
const ProfilePage = lazy(() => import('./ProfilePage').then((m) => ({ default: m.ProfilePage })))

const AdminLayout = lazy(() => import('../admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const AdminDashboardPage = lazy(() => import('../admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })))
const AdminAttendancePage = lazy(() => import('../admin/AdminAttendancePage').then((m) => ({ default: m.AdminAttendancePage })))
const AdminGuidesPage = lazy(() => import('../admin/AdminGuidesPage').then((m) => ({ default: m.AdminGuidesPage })))
const AdminPositionsPage = lazy(() => import('../admin/AdminPositionsPage').then((m) => ({ default: m.AdminPositionsPage })))
const AdminPayrollPage = lazy(() => import('../admin/AdminPayrollPage').then((m) => ({ default: m.AdminPayrollPage })))
const AdminBonusPage = lazy(() => import('../admin/AdminBonusPage').then((m) => ({ default: m.AdminBonusPage })))
const AdminMissionsPage = lazy(() => import('../admin/AdminMissionsPage').then((m) => ({ default: m.AdminMissionsPage })))
const AdminWithdrawalsPage = lazy(() => import('../admin/AdminWithdrawalsPage').then((m) => ({ default: m.AdminWithdrawalsPage })))
const AdminTreasuryPage = lazy(() => import('../admin/AdminTreasuryPage').then((m) => ({ default: m.AdminTreasuryPage })))
const AdminKitaAturDocsPage = lazy(() => import('../admin/AdminKitaAturDocsPage').then((m) => ({ default: m.AdminKitaAturDocsPage })))
const ChatPage = lazy(() => import('./ChatPage').then((m) => ({ default: m.ChatPage })))
const FinancePage = lazy(() => import('./FinancePage').then((m) => ({ default: m.FinancePage })))
const CrmPage = lazy(() => import('./CrmPage').then((m) => ({ default: m.CrmPage })))
const TicketsPage = lazy(() => import('./TicketsPage').then((m) => ({ default: m.TicketsPage })))
const TicketDetailPage = lazy(() => import('./TicketDetailPage').then((m) => ({ default: m.TicketDetailPage })))
const ErpBillingPage = lazy(() => import('./ErpBillingPage').then((m) => ({ default: m.ErpBillingPage })))
const BoardRoomPage = lazy(() => import('./BoardRoomPage').then((m) => ({ default: m.BoardRoomPage })))
const DbBackupPage = lazy(() => import('./DbBackupPage').then((m) => ({ default: m.DbBackupPage })))
const ExecutiveAgentPage = lazy(() => import('./ExecutiveAgentPage').then((m) => ({ default: m.ExecutiveAgentPage })))
const ClientPortalPage = lazy(() => import('../portal/ClientPortalPage').then((m) => ({ default: m.ClientPortalPage })))
const DownloadAppPage = lazy(() => import('../DownloadAppPage').then((m) => ({ default: m.DownloadAppPage })))

export function MemberPanelApp() {
  return (
    <MemberProvider>
      <BrowserRouter>
        <Suspense fallback={<MainHubSkeleton />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/download" element={<DownloadAppPage />} />
            <Route path="/portal/login" element={<LoginPage />} />
            <Route path="/portal" element={<ClientPortalPage />} />
            <Route path="/executive-ai" element={<ExecutiveAgentPage />} />
            <Route element={<MemberLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/crm" element={<CrmPage />} />
              <Route path="/tickets" element={<TicketsPage />} />
              <Route path="/tickets/:id" element={<TicketDetailPage />} />
              <Route path="/billing" element={<ErpBillingPage />} />
              <Route path="/board" element={<BoardRoomPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/guides" element={<GuidesPage />} />
              <Route path="/missions" element={<MissionsPage />} />
              <Route path="/missions/:id" element={<MissionForumPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/finance" element={<FinancePage />} />
              <Route path="/db-backup" element={<DbBackupPage />} />
              <Route path="/chat" element={<ChatPage />} />
              {/* Future routes: /settings */}
            </Route>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="attendance" element={<AdminAttendancePage />} />
              <Route path="guides" element={<AdminGuidesPage />} />
              <Route path="positions" element={<AdminPositionsPage />} />
              <Route path="payroll" element={<AdminPayrollPage />} />
              <Route path="bonus" element={<AdminBonusPage />} />
              <Route path="missions" element={<AdminMissionsPage />} />
              <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
              <Route path="treasury" element={<AdminTreasuryPage />} />
              <Route path="app-docs" element={<AdminKitaAturDocsPage />} />
              <Route path="chat" element={<ChatPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MemberProvider>
  )
}
