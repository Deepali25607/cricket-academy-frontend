import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Bell,
  CalendarDays,
  ClipboardCheck,
  FileSpreadsheet,
  Gavel,
  History,
  MessagesSquare,
  House,
  LayoutDashboard,
  LogOut,
  Settings,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { api } from '../lib/api.js'
import { ROLE_LABEL } from '../lib/format.js'
import { MANAGE_PERMS, can } from '../lib/perm.js'
import { useT, LanguageSwitch } from '../lib/i18n.jsx'
import { Avatar } from './ui.jsx'
import OfflineBar from './Offline.jsx'

// `perm`: shown only to people whose role holds one of these permissions (FR-A06).
const P = {
  '/reports': ['reports.view'],
  '/manage': MANAGE_PERMS,
  '/review': ['ratings.moderate'],
  '/messages': ['messages.use'],
  '/audit': ['audit.view'],
}

const NAV = {
  student: [
    { to: '/', label: 'My Game', icon: House },
    { to: '/schedule', label: 'Schedule', icon: CalendarDays },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    { to: '/notifications', label: 'Inbox', icon: Bell },
  ],
  parent: [
    { to: '/', label: 'My Child', icon: House },
    { to: '/schedule', label: 'Schedule', icon: CalendarDays },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    { to: '/messages', label: 'Messages', icon: MessagesSquare },
    { to: '/notifications', label: 'Inbox', icon: Bell },
  ],
  coach: [
    { to: '/', label: 'Today', icon: ClipboardCheck },
    { to: '/schedule', label: 'Sessions', icon: CalendarDays },
    { to: '/players', label: 'Players', icon: Users },
    { to: '/leaderboard', label: 'Rankings', icon: Trophy },
    { to: '/reports', label: 'Reports', icon: FileSpreadsheet, mobile: false },
    { to: '/review', label: 'Review', icon: Gavel, headCoach: true, mobile: false },
    { to: '/messages', label: 'Messages', icon: MessagesSquare },
    { to: '/notifications', label: 'Inbox', icon: Bell },
  ],
  admin: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/players', label: 'Players', icon: Users },
    { to: '/schedule', label: 'Sessions', icon: CalendarDays },
    { to: '/leaderboard', label: 'Rankings', icon: Trophy },
    { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
    { to: '/manage', label: 'Manage', icon: UserPlus },
    { to: '/review', label: 'Review', icon: Gavel },
    { to: '/messages', label: 'Messages', icon: MessagesSquare },
    { to: '/audit', label: 'Audit Log', icon: History },
    { to: '/notifications', label: 'Inbox', icon: Bell },
  ],
  manager: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/players', label: 'Players', icon: Users },
    { to: '/leaderboard', label: 'Rankings', icon: Trophy },
    { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
    { to: '/manage', label: 'Manage', icon: UserPlus },
    { to: '/audit', label: 'Audit Log', icon: History },
    { to: '/notifications', label: 'Inbox', icon: Bell },
  ],
  super_admin: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/players', label: 'Players', icon: Users },
    { to: '/schedule', label: 'Sessions', icon: CalendarDays },
    { to: '/leaderboard', label: 'Rankings', icon: Trophy },
    { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
    { to: '/manage', label: 'Manage', icon: UserPlus },
    { to: '/review', label: 'Review', icon: Gavel },
    { to: '/messages', label: 'Messages', icon: MessagesSquare },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/audit', label: 'Audit Log', icon: History },
    { to: '/notifications', label: 'Inbox', icon: Bell },
  ],
}

export function BrandMark({ size = 38 }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <radialGradient id="bm" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#e4ff7a" />
          <stop offset="1" stopColor="#9fd400" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="28" fill="url(#bm)" />
      <path d="M14 14c10 9 10 27 0 36M50 14c-10 9-10 27 0 36" fill="none" stroke="#0a0f00" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Brand({ name }) {
  const { t } = useT()
  const [first, ...rest] = (name || 'Cover Drive').split(' ')
  return (
    <div className="brand">
      <BrandMark />
      <div>
        <div className="brand-name">
          {first} <span>{rest.slice(0, 1).join(' ')}</span>
        </div>
        <div className="brand-sub">{t('Cricket Academy')}</div>
      </div>
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const { t } = useT()
  const location = useLocation()
  const [unread, setUnread] = useState(0)
  const [msgs, setMsgs] = useState(0)
  const items = (NAV[user.role] ?? []).filter((i) => (i.headCoach ? user.isHeadCoach : !P[i.to] || can(user, ...P[i.to])))
  const hasMessages = items.some((i) => i.to === '/messages')

  useEffect(() => {
    let alive = true
    const poll = () => {
      api('/notifications')
        .then((d) => alive && setUnread(d.unread))
        .catch(() => {})
      if (hasMessages)
        api('/messages/unread')
          .then((d) => alive && setMsgs(d.unread + (d.held ?? 0)))
          .catch(() => {})
    }
    poll()
    const t = setInterval(poll, 60000)
    window.addEventListener('messages:changed', poll)
    return () => {
      alive = false
      clearInterval(t)
      window.removeEventListener('messages:changed', poll)
    }
  }, [location.pathname, hasMessages])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  const link = (item, mobile) => (
    <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `${mobile ? '' : 'nav-link'} ${isActive ? 'active' : ''}`}>
      <item.icon size={mobile ? 21 : 19} />
      <span>{t(item.label)}</span>
      {!mobile && item.to === '/notifications' && unread > 0 && <span className="count">{unread}</span>}
      {item.to === '/messages' && msgs > 0 && <span className={mobile ? 'dot' : 'count'}>{mobile ? '' : msgs}</span>}
    </NavLink>
  )

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Main navigation">
        <Brand name={user.academyName?.replace(/ Cricket Academy$/, '')} />
        <nav className="stack" style={{ gap: 4 }}>
          {items.map((i) => link(i, false))}
        </nav>
        <div style={{ marginTop: 'auto', marginBottom: 10 }}>
          <LanguageSwitch />
        </div>
        <div className="sidebar-foot">
          <NavLink to="/account" className="row grow account-link" title={t('Account & security')} style={{ minWidth: 0 }}>
            <Avatar name={user.name} size={36} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
              <div className="tiny muted">
                {user.customRoleName ?? (user.isHeadCoach ? t('Head Coach') : ROLE_LABEL[user.role])}
                {user.branchName && ` · ${user.branchName}`}
              </div>
            </div>
          </NavLink>
          <button className="btn ghost icon" onClick={logout} title={t('Sign out')} aria-label={t('Sign out')}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <header className="mobile-top">
        <div className="row">
          <BrandMark size={30} />
          <div className="brand-name" style={{ fontSize: 20 }}>
            Cover <span>Drive</span>
          </div>
        </div>
        <div className="row">
          <NavLink to="/notifications" className="btn ghost icon" aria-label={`Notifications, ${unread} unread`} style={{ position: 'relative' }}>
            <Bell size={19} />
            {unread > 0 && <span style={{ position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 9, background: 'var(--red)' }} />}
          </NavLink>
          <LanguageSwitch compact />
          <NavLink to="/account" className="btn ghost icon" aria-label={t('Account & security')}>
            <Avatar name={user.name} size={26} />
          </NavLink>
          <button className="btn ghost icon" onClick={logout} aria-label={t('Sign out')}>
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="main">
        <OfflineBar />
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {items.filter((i) => i.to !== '/notifications' && i.mobile !== false).slice(0, 5).map((i) => link(i, true))}
      </nav>
    </div>
  )
}
