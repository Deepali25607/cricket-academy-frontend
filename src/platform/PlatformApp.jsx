import { useState } from 'react'
import { Link, NavLink, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  History,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Layers,
  LogOut,
  Save,
  Settings,
  UserRound,
  Users,
} from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { api, setToken } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { ago, fmtDate } from '../lib/format.js'
import { EVENT_LABEL, money } from '../lib/plans.js'
import { Avatar, Empty, ErrorBox, PageHead, Spinner, Stat } from '../components/ui.jsx'
import { BrandMark } from '../components/Layout.jsx'
import { StatusPill } from '../components/Subscription.jsx'
import { AcademyDetail, AcademyList } from './Academies.jsx'
import Plans from './Plans.jsx'

/**
 * The software owner's console (Super Admin): every academy on the platform, their
 * subscriptions and the plans they can be on. Academy data itself stays inside each academy.
 */

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/academies', label: 'Academies', icon: Building2 },
  { to: '/plans', label: 'Plans', icon: Layers },
  { to: '/audit', label: 'Audit log', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]


function Shell() {
  const { user, logout } = useAuth()
  const link = (i, mobile) => (
    <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => `${mobile ? '' : 'nav-link'} ${isActive ? 'active' : ''}`}>
      <i.icon size={mobile ? 21 : 19} />
      <span>{i.label}</span>
    </NavLink>
  )
  return (
    <div className="app">
      <aside className="sidebar" aria-label="Platform navigation">
        <div className="brand">
          <BrandMark />
          <div>
            <div className="brand-name">{user.platformName ?? 'Cover Drive'}</div>
            <div className="brand-sub">Platform console</div>
          </div>
        </div>
        <nav className="stack" style={{ gap: 4 }}>
          {NAV.map((i) => link(i, false))}
        </nav>
        <div className="sidebar-foot" style={{ marginTop: 'auto' }}>
          <NavLink to="/settings" className="row grow account-link" style={{ minWidth: 0 }}>
            <Avatar name={user.name} size={36} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
              <div className="tiny muted">Super Admin</div>
            </div>
          </NavLink>
          <button className="btn ghost icon" onClick={logout} title="Sign out" aria-label="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <header className="mobile-top">
        <div className="row">
          <BrandMark size={30} />
          <div className="brand-name" style={{ fontSize: 18 }}>Console</div>
        </div>
        <button className="btn ghost icon" onClick={logout} aria-label="Sign out">
          <LogOut size={18} />
        </button>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <nav className="bottom-nav" aria-label="Platform navigation">
        {NAV.map((i) => link(i, true))}
      </nav>
    </div>
  )
}

/* ---------- Overview ---------- */

function Overview() {
  const { data, error, reload } = useApi('/platform/overview')
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Spinner />
  const { totals, byStatus, plans, expiringSoon, attention, events } = data
  const maxPlan = Math.max(1, ...plans.map((p) => p.academies))
  return (
    <>
      <PageHead eyebrow="Super Admin" title="Platform overview">
        <Link to="/academies?new=1" className="btn primary">
          <Building2 size={16} /> New academy
        </Link>
      </PageHead>

      <div className="grid g-4 mb">
        <Stat label="Academies" value={totals.academies} icon={Building2} foot={totals.archived ? `${totals.archived} archived` : 'All live'} />
        <Stat label="Monthly recurring revenue" value={money(totals.mrr, totals.currency)} icon={IndianRupee} accent="var(--cyan)" soft="rgba(46,220,255,.12)" foot="Paying academies, per month" />
        <Stat label="Collected, last 30 days" value={money(totals.revenue30, totals.currency)} icon={CalendarClock} accent="var(--amber)" soft="rgba(255,190,60,.12)" foot="Recorded payments" />
        <Stat label="Players on the platform" value={totals.players} icon={Users} accent="var(--violet)" soft="rgba(170,130,255,.12)" foot={`${totals.staff} staff · ${totals.sessions30} sessions in 30 days`} />
      </div>

      <div className="grid g-3 mb">
        <div className="card stack">
          <h3>Subscriptions</h3>
          {Object.keys(byStatus).length ? (
            Object.entries(byStatus).map(([s, n]) => (
              <div key={s} className="row between">
                <StatusPill status={s} />
                <b>{n}</b>
              </div>
            ))
          ) : (
            <div className="small muted">No academies yet.</div>
          )}
        </div>
        <div className="card stack">
          <h3>Academies per plan</h3>
          {plans.map((p) => (
            <div key={p.id}>
              <div className="row between small" style={{ marginBottom: 4 }}>
                <span>{p.name}</span>
                <b>{p.academies}</b>
              </div>
              <div className="bar">
                <i style={{ width: `${(p.academies / maxPlan) * 100}%`, '--c': 'var(--lime)' }} />
              </div>
            </div>
          ))}
        </div>
        <div className="card stack">
          <h3>
            <AlertTriangle size={17} color="var(--amber)" /> Needs attention
          </h3>
          {attention.length ? (
            attention.map((a) => (
              <Link key={a.id} to={`/academies/${a.id}`} className="list-item">
                <div className="grow">
                  <b>{a.name}</b>
                  <div className="tiny muted">{a.overLimit.length ? `Over the plan limit: ${a.overLimit.join(', ')}` : 'Locked: subscription not active'}</div>
                </div>
                <StatusPill status={a.status} />
              </Link>
            ))
          ) : (
            <div className="small muted">Nothing needs you right now.</div>
          )}
        </div>
      </div>

      <div className="grid g-2 mb">
        <div className="card pad-0">
          <div className="card-head" style={{ padding: '18px 20px 0' }}>
            <h3>
              <CalendarClock size={17} color="var(--cyan)" /> Renewals in the next 14 days
            </h3>
          </div>
          {expiringSoon.length ? (
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  {expiringSoon.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link to={`/academies/${o.id}`}>
                          <b>{o.name}</b>
                        </Link>
                        <div className="tiny muted">{o.plan}</div>
                      </td>
                      <td><StatusPill status={o.status} /></td>
                      <td className="small">
                        {fmtDate(o.periodEnd)} <span className="muted">· {o.daysLeft <= 0 ? 'today' : `${o.daysLeft}d`}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={CalendarClock} title="No renewals due" />
          )}
        </div>
        <div className="card pad-0">
          <div className="card-head" style={{ padding: '18px 20px 0' }}>
            <h3>
              <History size={17} color="var(--violet)" /> Recent subscription activity
            </h3>
          </div>
          {events.length ? (
            <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
              <table className="table">
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <Link to={`/academies/${e.org_id}`}>
                          <b className="small">{e.org_name}</b>
                        </Link>
                        <div className="tiny muted">
                          {EVENT_LABEL[e.type] ?? e.type}
                          {e.to_plan && e.from_plan && e.to_plan !== e.from_plan ? ` · ${e.from_plan} → ${e.to_plan}` : e.to_plan ? ` · ${e.to_plan}` : ''}
                        </div>
                      </td>
                      <td className="small">{e.amount != null ? money(e.amount) : ''}</td>
                      <td className="tiny faint" style={{ textAlign: 'right' }}>{ago(e.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={History} title="No activity yet" />
          )}
        </div>
      </div>
    </>
  )
}

/* ---------- Audit ---------- */

const short = (v) => {
  if (!v) return ''
  try {
    const o = JSON.parse(v)
    return Object.entries(o)
      .filter(([, x]) => x != null && typeof x !== 'object')
      .map(([k, x]) => `${k}: ${x}`)
      .join(' · ')
  } catch {
    return v
  }
}

function Audit() {
  const { data, error, reload } = useApi('/platform/audit')
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Spinner />
  return (
    <>
      <PageHead eyebrow="Super Admin" title="Audit log" />
      <div className="card pad-0">
        {data.entries.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="small" style={{ whiteSpace: 'nowrap' }}>
                      {new Date(e.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="small">{e.admin_name ?? 'System'}</td>
                    <td className="small">
                      <b>{e.entity}</b> · {e.action.replace(/_/g, ' ')}
                      {e.org_name && (
                        <div className="tiny">
                          <Link to={`/academies/${e.entity_id}`}>{e.org_name}</Link>
                        </div>
                      )}
                    </td>
                    <td className="tiny muted" style={{ maxWidth: 420 }}>{short(e.new_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={History} title="Nothing recorded yet" />
        )}
      </div>
    </>
  )
}

/* ---------- Settings ---------- */

function PlatformSettings() {
  const toast = useToast()
  const { user, refresh } = useAuth()
  const { data, error, reload } = useApi('/platform/settings')
  const [f, setF] = useState(null)
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' })
  const [busy, setBusy] = useState(false)
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Spinner />
  const v = f ?? data.settings

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/platform/settings', { method: 'PUT', body: { ...v, graceDays: Number(v.graceDays) } })
      toast('Settings saved')
      setF(null)
      reload(true)
      refresh()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  async function changePassword(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api('/auth/change-password', { method: 'POST', body: pw })
      if (r.token) setToken(r.token)
      toast('Password changed')
      setPw({ currentPassword: '', newPassword: '' })
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHead eyebrow="Super Admin" title="Platform settings" />
      <div className="grid g-2">
        <form className="card stack" onSubmit={save}>
          <h3>
            <Settings size={17} color="var(--lime)" /> Platform
          </h3>
          <div className="field">
            <label htmlFor="ps-name">Platform name</label>
            <input id="ps-name" className="input" maxLength={60} value={v.platformName} onChange={(e) => setF({ ...v, platformName: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ps-email">Support email (shown to academies when renewing)</label>
            <input id="ps-email" type="email" className="input" value={v.supportEmail} onChange={(e) => setF({ ...v, supportEmail: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ps-grace">Grace period after a subscription ends (days)</label>
            <input id="ps-grace" type="number" min={0} max={60} className="input" value={v.graceDays} onChange={(e) => setF({ ...v, graceDays: e.target.value })} />
            <div className="tiny muted" style={{ marginTop: 4 }}>The academy keeps working this long after its end date, then locks until it is renewed. Cancelled subscriptions get no grace.</div>
          </div>
          <button className="btn primary" disabled={busy || !f}>
            <Save size={15} /> Save
          </button>
        </form>
        <form className="card stack" onSubmit={changePassword}>
          <h3>
            <UserRound size={17} color="var(--cyan)" /> Your account
          </h3>
          <div className="small">
            <b>{user.name}</b> · {user.email}
            {user.last_login && <div className="tiny muted">Last sign-in {ago(user.last_login)}</div>}
          </div>
          <div className="field">
            <label htmlFor="pw-cur">Current password</label>
            <input id="pw-cur" type="password" className="input" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="pw-new">New password (10+ characters)</label>
            <input id="pw-new" type="password" className="input" autoComplete="new-password" minLength={10} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required />
          </div>
          <button className="btn" disabled={busy}>
            <KeyRound size={15} /> Change password
          </button>
        </form>
      </div>
    </>
  )
}

export default function PlatformApp() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Overview />} />
        <Route path="academies" element={<AcademyList />} />
        <Route path="academies/:id" element={<AcademyDetail />} />
        <Route path="plans" element={<Plans />} />
        <Route path="audit" element={<Audit />} />
        <Route path="settings" element={<PlatformSettings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
