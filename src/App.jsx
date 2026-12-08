import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth.jsx'
import { ToastProvider } from './lib/toast.jsx'
import { I18nProvider } from './lib/i18n.jsx'
import { Spinner } from './components/ui.jsx'
import { MANAGE_PERMS, SETTINGS_PERMS, can, hasFeature } from './lib/perm.js'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import { SubscriptionLock } from './components/Subscription.jsx'

// Route-level code splitting keeps the first load small on mobile data.
const StudentHome = lazy(() => import('./pages/Homes.jsx').then((m) => ({ default: m.StudentHome })))
const ParentHome = lazy(() => import('./pages/Homes.jsx').then((m) => ({ default: m.ParentHome })))
const PlayerPage = lazy(() => import('./pages/Homes.jsx').then((m) => ({ default: m.PlayerPage })))
const CoachHome = lazy(() => import('./pages/CoachHome.jsx'))
const AcademyDashboard = lazy(() => import('./pages/AcademyDashboard.jsx'))
const SessionScreen = lazy(() => import('./pages/SessionScreen.jsx'))
const Schedule = lazy(() => import('./pages/Schedule.jsx'))
const Players = lazy(() => import('./pages/Players.jsx'))
const Leaderboard = lazy(() => import('./pages/Leaderboard.jsx'))
const Manage = lazy(() => import('./pages/Manage.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const Reports = lazy(() => import('./pages/Reports.jsx'))
const Notifications = lazy(() => import('./pages/Inbox.jsx').then((m) => ({ default: m.Notifications })))
const Kiosk = lazy(() => import('./pages/Kiosk.jsx'))
const AuditLog = lazy(() => import('./pages/Inbox.jsx').then((m) => ({ default: m.AuditLog })))
const Account = lazy(() => import('./pages/Account.jsx'))
const MfaRequiredScreen = lazy(() => import('./pages/Account.jsx').then((m) => ({ default: m.MfaRequiredScreen })))
const Messages = lazy(() => import('./pages/Messages.jsx'))
const Moderation = lazy(() => import('./pages/Moderation.jsx'))
const PlatformApp = lazy(() => import('./platform/PlatformApp.jsx'))

function Lazy() {
  return (
    <Suspense fallback={<Spinner />}>
      <Outlet />
    </Suspense>
  )
}

const HOME = {
  student: StudentHome,
  parent: ParentHome,
  coach: CoachHome,
  admin: AcademyDashboard,
  manager: AcademyDashboard,
}

const STAFF = ['coach', 'admin', 'manager']
const ADMINS = ['admin']

/** Client-side route guard. The API enforces the same rules server-side. */
function Only({ roles, children }) {
  const { user } = useAuth()
  return roles.includes(user.role) ? children : <Navigate to="/" replace />
}

/** Route guard by permission (FR-A06). */
function Perm({ keys, children }) {
  const { user } = useAuth()
  return can(user, ...keys) ? children : <Navigate to="/" replace />
}

function AppRoutes() {
  const { user, ready } = useAuth()
  const location = useLocation()
  // The gate tablet runs without a user account; it authenticates with its own pairing code (FR-L10).
  if (location.pathname.startsWith('/kiosk')) {
    return (
      <Suspense fallback={<Spinner />}>
        <Kiosk />
      </Suspense>
    )
  }
  if (!ready) return <Spinner />
  if (!user) return <Login />
  // The software owner (Super Admin) gets the platform console: academies, plans, subscriptions.
  if (user.platform)
    return (
      <Suspense fallback={<Spinner />}>
        <PlatformApp />
      </Suspense>
    )
  // The academy's subscription has lapsed or been suspended.
  if (user.subscription && !user.subscription.usable) return <SubscriptionLock />
  // The academy requires two-step sign-in for admins and this one hasn't set it up yet.
  if (user.mfaSetupRequired)
    return (
      <Suspense fallback={<Spinner />}>
        <MfaRequiredScreen />
      </Suspense>
    )
  // An admin or manager role without the academy dashboard starts on the player list.
  const Home = ['admin', 'manager'].includes(user.role) && !can(user, 'dashboard.academy') ? Players : HOME[user.role]
  const canModerate = hasFeature(user, 'moderation') && ((ADMINS.includes(user.role) && can(user, 'ratings.moderate')) || user.isHeadCoach)

  return (
    <Routes>
      <Route element={<Layout />}>
       <Route element={<Lazy />}>
        <Route index element={<Home />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="sessions/:id" element={<Only roles={STAFF}><SessionScreen /></Only>} />
        <Route path="players" element={<Only roles={STAFF}><Players /></Only>} />
        <Route path="players/:id" element={<Only roles={STAFF}><PlayerPage /></Only>} />
        <Route path="reports" element={<Only roles={STAFF}><Perm keys={['reports.view']}><Reports /></Perm></Only>} />
        <Route path="manage" element={<Only roles={[...ADMINS, 'manager']}><Perm keys={MANAGE_PERMS}><Manage /></Perm></Only>} />
        <Route path="audit" element={<Only roles={[...ADMINS, 'manager']}><Perm keys={['audit.view']}><AuditLog /></Perm></Only>} />
        <Route path="settings" element={<Only roles={[...ADMINS, 'manager']}><Perm keys={SETTINGS_PERMS}><Settings /></Perm></Only>} />
        <Route path="account" element={<Account />} />
        <Route path="messages" element={<Only roles={['parent', 'coach', ...ADMINS]}><Perm keys={['messages.use']}><Messages /></Perm></Only>} />
        <Route path="review" element={canModerate ? <Moderation /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
       </Route>
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </BrowserRouter>
  )
}
