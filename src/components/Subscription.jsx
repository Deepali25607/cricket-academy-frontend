import { CalendarClock, Check, CreditCard, LockKeyhole, LogOut, Minus, Sparkles } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { useApi } from '../lib/useApi.js'
import { can } from '../lib/perm.js'
import { fmtDate } from '../lib/format.js'
import { Bar, ErrorBox, Spinner } from './ui.jsx'
import { BrandMark } from './Layout.jsx'
import { SUB_STATUS, limitText, money, period } from '../lib/plans.js'

export function StatusPill({ status }) {
  const [c, label] = SUB_STATUS[status] ?? ['', status]
  return <span className={`pill ${c}`}>{label}</span>
}

/** Used / limit bar. Turns amber near the limit and red over it. */
export function UsageBar({ label, used, max, unit = '' }) {
  const pct = max == null ? 0 : max === 0 ? (used > 0 ? 100 : 0) : (used / max) * 100
  const color = pct > 100 ? 'var(--red)' : pct >= 85 ? 'var(--amber)' : 'var(--lime)'
  return (
    <div>
      <div className="row between small" style={{ marginBottom: 4 }}>
        <span>{label}</span>
        <span className={pct > 100 ? '' : 'muted'} style={pct > 100 ? { color: 'var(--red)', fontWeight: 700 } : undefined}>
          {used}
          {unit} / {max == null ? '∞' : `${max}${unit}`}
        </span>
      </div>
      <Bar value={max == null ? 4 : Math.min(100, pct)} color={max == null ? 'var(--faint)' : color} />
    </div>
  )
}

/** Shown instead of the app when the academy's subscription has lapsed or been suspended. */
export function SubscriptionLock() {
  const { user, logout } = useAuth()
  const s = user.subscription ?? {}
  const owner = can(user, 'settings.manage')
  const suspended = s.status === 'suspended'
  return (
    <div className="center" style={{ minHeight: '100vh', padding: 20 }}>
      <div className="card stack" style={{ maxWidth: 480, textAlign: 'center', alignItems: 'center', gap: 14 }}>
        <BrandMark size={48} />
        <h2 className="row" style={{ margin: 0, gap: 8 }}>
          <LockKeyhole size={20} color="var(--red)" /> {user.org?.name ?? user.academyName}
        </h2>
        <StatusPill status={s.status} />
        <p className="muted" style={{ margin: 0 }}>
          {suspended
            ? 'This academy has been suspended by the platform owner, so nobody can use it for now. Your data is safe.'
            : `The ${s.plan?.name ?? ''} subscription ended on ${fmtDate(s.periodEnd, { day: 'numeric', month: 'long', year: 'numeric' })}. Your data is safe and everything comes back as soon as it is renewed.`}
        </p>
        <p className="small" style={{ margin: 0 }}>
          {owner ? 'To renew, contact' : 'Please let your academy know. The academy owner can renew by contacting'}{' '}
          {user.supportEmail ? <a href={`mailto:${user.supportEmail}?subject=${encodeURIComponent(`Renewal: ${user.org?.name ?? ''}`)}`}>{user.supportEmail}</a> : 'the platform support team'}.
        </p>
        <button className="btn" onClick={logout}>
          <LogOut size={15} /> Sign out
        </button>
      </div>
    </div>
  )
}

/** Thin banner over the app: trial ending, grace period, or cancelled. Only for people who run the academy. */
export function SubscriptionBanner() {
  const { user } = useAuth()
  const s = user.subscription
  if (!s || !can(user, 'settings.manage')) return null
  let text = null
  if (s.status === 'grace') text = `The subscription ended on ${fmtDate(s.periodEnd)}. The academy keeps working until ${fmtDate(s.graceEndsOn)}; renew before then to avoid interruption.`
  else if (s.status === 'cancelled') text = `The subscription is cancelled and stops on ${fmtDate(s.periodEnd)}.`
  else if (s.status === 'trial' && s.daysLeft <= 7) text = `The ${s.plan?.name} trial ends ${s.daysLeft <= 0 ? 'today' : `in ${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'}`} (${fmtDate(s.periodEnd)}).`
  else if (s.status === 'active' && s.daysLeft <= 7) text = `The subscription renews on ${fmtDate(s.periodEnd)} (${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'} left).`
  if (!text) return null
  return (
    <div className={`alert ${s.status === 'grace' || s.status === 'cancelled' ? 'err' : ''} small mb`} style={{ alignItems: 'center' }}>
      <CalendarClock size={16} />
      <div className="grow">{text}</div>
      <NavLink to="/settings" className="btn sm">
        View plan
      </NavLink>
    </div>
  )
}

/** Settings → the academy's plan, renewal date, usage against limits and what each plan includes. */
export function SubscriptionCard() {
  const { data, error, reload } = useApi('/subscription')
  if (error) return error.status === 404 ? null : <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Spinner />
  const { subscription: s, usage, features, limits, plans } = data
  return (
    <div className="card mb stack">
      <div className="card-head" style={{ marginBottom: 0, flexWrap: 'wrap', gap: 10 }}>
        <h3>
          <CreditCard size={18} color="var(--lime)" /> Subscription
        </h3>
        <StatusPill status={s.status} />
      </div>
      <div className="grid g-2" style={{ gap: 20 }}>
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{s.plan?.name ?? 'No plan'}</div>
            {s.plan && (
              <div className="small muted">
                {money(s.plan.price, s.plan.currency)} / {period(s.plan.billingMonths)}
              </div>
            )}
          </div>
          <div className="small">
            {s.status === 'trial' ? 'Trial ends' : s.status === 'cancelled' ? 'Stops on' : s.status === 'grace' ? 'Ended' : 'Renews'} on <b>{fmtDate(s.periodEnd, { day: 'numeric', month: 'long', year: 'numeric' })}</b>
            {s.daysLeft != null && s.daysLeft >= 0 && <span className="muted"> · {s.daysLeft} days left</span>}
            {s.status === 'grace' && <div className="muted">Still working until {fmtDate(s.graceEndsOn)}.</div>}
          </div>
          <div className="stack" style={{ gap: 10 }}>
            {limits.map((l) => (
              <UsageBar key={l.key} label={l.label} used={usage[l.key]} max={s.limits[l.key]} unit={l.key === 'storageGb' ? ' GB' : ''} />
            ))}
          </div>
          <div className="tiny muted">
            Plan changes and renewals are handled by the platform owner{data.supportEmail ? <> (<a href={`mailto:${data.supportEmail}`}>{data.supportEmail}</a>)</> : null}.
          </div>
        </div>
        <div>
          <div className="label mb">Included in your plan</div>
          <div className="stack" style={{ gap: 6 }}>
            {features.map((f) => {
              const on = s.features.includes(f.key)
              return (
                <div key={f.key} className="row small" style={{ gap: 8, opacity: on ? 1 : 0.55 }}>
                  {on ? <Check size={15} color="var(--lime)" /> : <Minus size={15} />}
                  <span>
                    <b>{f.label}</b> <span className="tiny muted">{f.description}</span>
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      {plans.length > 1 && (
        <>
          <div className="divider" style={{ margin: '4px 0' }} />
          <div className="label">
            <Sparkles size={13} /> Compare plans
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th />
                  {plans.map((p) => (
                    <th key={p.id} style={p.id === s.plan?.id ? { color: 'var(--lime)' } : undefined}>
                      {p.name}
                      {p.id === s.plan?.id && ' (yours)'}
                      <div className="tiny faint" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>
                        {money(p.price, p.currency)} / {period(p.billingMonths)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {limits.map((l) => (
                  <tr key={l.key}>
                    <td className="small">{l.label}</td>
                    {plans.map((p) => (
                      <td key={p.id} className="small">{limitText(p.limits[l.key], l.key)}</td>
                    ))}
                  </tr>
                ))}
                {features.map((f) => (
                  <tr key={f.key}>
                    <td className="small">{f.label}</td>
                    {plans.map((p) => (
                      <td key={p.id}>{p.features.includes(f.key) ? <Check size={15} color="var(--lime)" aria-label="Included" /> : <Minus size={15} className="faint" aria-label="Not included" />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
