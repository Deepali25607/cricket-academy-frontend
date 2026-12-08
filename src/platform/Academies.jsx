import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Archive,
  ArrowLeft,
  ArrowRightLeft,
  Ban,
  Building2,
  CalendarPlus,
  Check,
  Copy,
  KeyRound,
  Minus,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Undo2,
  XCircle,
} from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { ago, fmtDate } from '../lib/format.js'
import { EVENT_LABEL, limitText, money, period } from '../lib/plans.js'
import { Empty, ErrorBox, Modal, PageHead, Seg, Spinner } from '../components/ui.jsx'
import { StatusPill, UsageBar } from '../components/Subscription.jsx'

const LIMIT_LABEL = { players: 'Active players', staff: 'Staff accounts', branches: 'Branches', storageGb: 'Video storage' }
const longDate = (d) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' })

/** Run an API call with a toast for the outcome; returns the result or undefined on failure. */
function useAction() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const run = async (fn, ok) => {
    setBusy(true)
    try {
      const r = await fn()
      if (ok) toast(typeof ok === 'function' ? ok(r) : ok)
      return r ?? true
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }
  return [busy, run]
}

/** One-time credentials for a new academy's first Admin (or after a reset). */
function Credentials({ title, creds, slug, onClose }) {
  const toast = useToast()
  const text = `Sign-in: ${window.location.origin}\nEmail: ${creds.email}\nTemporary password: ${creds.password}`
  return (
    <Modal title={title} onClose={onClose} width={480}>
      <div className="stack">
        <div className="alert small">This password is shown once. Send it to the academy owner securely; they should change it after signing in.</div>
        <div className="card" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14, whiteSpace: 'pre-wrap' }}>{text}</div>
        {slug && <div className="tiny muted">Academy web address: {slug}. Only needed if this email also belongs to another academy.</div>}
        <button className="btn primary" onClick={() => navigator.clipboard?.writeText(text).then(() => toast('Copied'))}>
          <Copy size={15} /> Copy
        </button>
      </div>
    </Modal>
  )
}

/* ---------- List ---------- */

function NewAcademy({ plans, onClose, onCreated }) {
  const [busy, run] = useAction()
  const offered = plans.filter((p) => p.is_active)
  const [f, setF] = useState({ name: '', slug: '', city: '', admin: { name: '', email: '', mobile: '' }, planId: offered[0]?.id ?? '', trial: true, amount: '', reference: '' })
  const plan = offered.find((p) => p.id === Number(f.planId))

  async function submit(e) {
    e.preventDefault()
    const r = await run(() =>
      api('/platform/orgs', { method: 'POST', body: { ...f, planId: Number(f.planId), amount: f.trial || f.amount === '' ? undefined : Number(f.amount) } })
    )
    if (r) onCreated(r)
  }

  return (
    <Modal title="New academy" onClose={onClose} width={560}>
      <form className="stack" onSubmit={submit}>
        <div className="grid g-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="na-name">Academy name</label>
            <input id="na-name" className="input" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="na-city">City</label>
            <input id="na-city" className="input" maxLength={60} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="na-slug">Web address (optional)</label>
          <input id="na-slug" className="input" maxLength={40} placeholder={f.name ? f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'made from the name'} value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} />
        </div>
        <div className="label">First Admin (the academy owner)</div>
        <div className="grid g-3" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="na-an">Name</label>
            <input id="na-an" className="input" value={f.admin.name} onChange={(e) => setF({ ...f, admin: { ...f.admin, name: e.target.value } })} required />
          </div>
          <div className="field">
            <label htmlFor="na-ae">Email</label>
            <input id="na-ae" type="email" className="input" value={f.admin.email} onChange={(e) => setF({ ...f, admin: { ...f.admin, email: e.target.value } })} required />
          </div>
          <div className="field">
            <label htmlFor="na-am">Mobile</label>
            <input id="na-am" className="input" inputMode="tel" value={f.admin.mobile} onChange={(e) => setF({ ...f, admin: { ...f.admin, mobile: e.target.value } })} />
          </div>
        </div>
        <div className="label">Subscription</div>
        <div className="grid g-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="na-plan">Plan</label>
            <select id="na-plan" className="input" value={f.planId} onChange={(e) => setF({ ...f, planId: e.target.value })} required>
              {offered.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {money(p.price, p.currency)} / {period(p.billing_months)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="na-start">Start with</label>
            <select id="na-start" className="input" value={f.trial ? 'trial' : 'paid'} onChange={(e) => setF({ ...f, trial: e.target.value === 'trial' })}>
              <option value="trial" disabled={!plan?.trial_days}>
                Free trial{plan?.trial_days ? ` (${plan.trial_days} days)` : ' (none on this plan)'}
              </option>
              <option value="paid">Paid from today</option>
            </select>
          </div>
        </div>
        {!f.trial && (
          <div className="grid g-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="na-amt">Amount received (₹)</label>
              <input id="na-amt" type="number" min={0} className="input" placeholder={plan ? String(plan.price) : ''} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="na-ref">Payment reference</label>
              <input id="na-ref" className="input" maxLength={60} placeholder="Invoice / UTR no." value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
            </div>
          </div>
        )}
        <div className="tiny muted">The academy gets its own separate database with the standard drill library, a “Main ground” branch and the Admin account.</div>
        <button className="btn primary" disabled={busy}>
          <Plus size={15} /> {busy ? 'Creating…' : 'Create academy'}
        </button>
      </form>
    </Modal>
  )
}

export function AcademyList() {
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState('live')
  const [q, setQ] = useState('')
  const { data, error, reload } = useApi(view === 'live' ? '/platform/orgs' : '/platform/orgs?archived=1')
  const plans = useApi('/platform/plans')
  const [creds, setCreds] = useState(null)
  const navigate = useNavigate()
  const creating = params.get('new') === '1'

  const rows = (data?.orgs ?? []).filter((o) => !q || `${o.name} ${o.slug} ${o.city ?? ''} ${o.contact.email ?? ''}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <PageHead eyebrow="Super Admin" title="Academies">
        <button className="btn primary" onClick={() => setParams({ new: '1' })} disabled={!plans.data}>
          <Plus size={16} /> New academy
        </button>
      </PageHead>
      <div className="row wrap mb" style={{ gap: 10 }}>
        <Seg label="Show" value={view} onChange={setView} options={[{ value: 'live', label: 'Live' }, { value: 'archived', label: 'Archived' }]} />
        <div className="row grow" style={{ position: 'relative', maxWidth: 360 }}>
          <Search size={15} className="faint" style={{ position: 'absolute', left: 12 }} />
          <input className="input" style={{ paddingLeft: 34 }} placeholder="Search name, city, email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search academies" />
        </div>
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Spinner />
      ) : !rows.length ? (
        <Empty icon={Building2} title={view === 'live' ? 'No academies yet' : 'No archived academies'}>
          {view === 'live' && !q ? 'Create the first one with New academy.' : null}
        </Empty>
      ) : (
        <div className="card pad-0">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Academy</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Ends</th>
                  <th>Players</th>
                  <th>Staff</th>
                  <th>Last activity</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const s = o.subscription
                  return (
                    <tr key={o.id} className="click" onClick={() => navigate(`/academies/${o.id}`)}>
                      <td>
                        <Link to={`/academies/${o.id}`} onClick={(e) => e.stopPropagation()}>
                          <b>{o.name}</b>
                        </Link>
                        <div className="tiny muted">
                          {o.slug}
                          {o.city && ` · ${o.city}`}
                        </div>
                      </td>
                      <td className="small">{s.plan?.name ?? '—'}</td>
                      <td>
                        <StatusPill status={s.status} />
                        {o.overLimit?.length > 0 && <div className="tiny" style={{ color: 'var(--red)', marginTop: 4 }}>Over limit</div>}
                      </td>
                      <td className="small">
                        {longDate(s.periodEnd)}
                        {s.usable && s.daysLeft != null && <div className="tiny muted">{s.daysLeft}d left</div>}
                      </td>
                      <td className="small">
                        {o.usage?.players ?? '—'}
                        <span className="faint"> / {limitText(s.limits.players)}</span>
                      </td>
                      <td className="small">
                        {o.usage?.staff ?? '—'}
                        <span className="faint"> / {limitText(s.limits.staff)}</span>
                      </td>
                      <td className="small muted">{o.lastActivity ? ago(o.lastActivity) : 'Never'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {creating && plans.data && (
        <NewAcademy
          plans={plans.data.plans}
          onClose={() => setParams({})}
          onCreated={(r) => {
            setParams({})
            setCreds(r)
            reload(true)
          }}
        />
      )}
      {creds && (
        <Credentials
          title="Academy created"
          creds={creds.credentials}
          slug={creds.slug}
          onClose={() => {
            navigate(`/academies/${creds.id}`)
            setCreds(null)
          }}
        />
      )}
    </>
  )
}

/* ---------- Detail ---------- */

/** What changes for the academy when it moves from one plan to another. */
function PlanDiff({ from, to, features }) {
  if (!from || !to || from.id === to.id) return null
  const gained = features.filter((f) => to.features.includes(f.key) && !from.features.includes(f.key))
  const lost = features.filter((f) => !to.features.includes(f.key) && from.features.includes(f.key))
  const limits = Object.keys(LIMIT_LABEL).filter((k) => from.limits[k] !== to.limits[k])
  if (!gained.length && !lost.length && !limits.length) return <div className="tiny muted">Same features and limits.</div>
  return (
    <div className="stack small" style={{ gap: 4 }}>
      {gained.map((f) => (
        <div key={f.key} className="row" style={{ gap: 6 }}>
          <Check size={14} color="var(--lime)" /> Gains {f.label}
        </div>
      ))}
      {lost.map((f) => (
        <div key={f.key} className="row" style={{ gap: 6, color: 'var(--red)' }}>
          <Minus size={14} /> Loses {f.label}
        </div>
      ))}
      {limits.map((k) => (
        <div key={k} className="row muted" style={{ gap: 6 }}>
          <ArrowRightLeft size={13} /> {LIMIT_LABEL[k]}: {limitText(from.limits[k], k)} → {limitText(to.limits[k], k)}
        </div>
      ))}
    </div>
  )
}

function ChangePlan({ org, plans, features, onClose, onDone }) {
  const [busy, run] = useAction()
  const s = org.subscription
  const current = plans.find((p) => p.id === s.plan?.id)
  const offered = plans.filter((p) => p.is_active)
  const [f, setF] = useState({ planId: offered.find((p) => p.id !== current?.id)?.id ?? '', restartPeriod: !s.usable, amount: '', reference: '', note: '' })
  const to = offered.find((p) => p.id === Number(f.planId))
  const restarts = f.restartPeriod || s.status === 'trial'

  async function submit(e) {
    e.preventDefault()
    const r = await run(
      () => api(`/platform/orgs/${org.id}/plan`, { method: 'POST', body: { ...f, planId: Number(f.planId), amount: f.amount === '' ? null : Number(f.amount) } }),
      (r) => `${org.name}: ${r.from} → ${r.to}${r.periodEnd ? ` · ends ${longDate(r.periodEnd)}` : ''}`
    )
    if (r) onDone()
  }

  return (
    <Modal title={`Change plan · ${org.name}`} onClose={onClose} width={520}>
      <form className="stack" onSubmit={submit}>
        <div className="small muted">
          Now on <b>{current?.name ?? 'no plan'}</b>, {s.status === 'trial' ? 'trial' : 'paid'} until {longDate(s.periodEnd)}.
        </div>
        <div className="field">
          <label htmlFor="cp-plan">New plan</label>
          <select id="cp-plan" className="input" value={f.planId} onChange={(e) => setF({ ...f, planId: e.target.value })} required>
            {offered.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {money(p.price, p.currency)} / {period(p.billing_months)}
                {p.id === current?.id ? ' (current)' : ''}
              </option>
            ))}
          </select>
        </div>
        <PlanDiff from={current} to={to} features={features} />
        <label className="row small" style={{ cursor: 'pointer', gap: 8 }}>
          <input type="checkbox" checked={restarts} disabled={s.status === 'trial'} onChange={(e) => setF({ ...f, restartPeriod: e.target.checked })} style={{ accentColor: '#c8ff2e' }} />
          Start a new paid period today{s.status === 'trial' ? ' (always, when converting a trial)' : ''}
        </label>
        <div className="tiny muted">
          {restarts
            ? `A new ${to ? period(to.billing_months) : ''} period starts today.`
            : `Keeps the current end date (${longDate(s.periodEnd)}); the new price applies from the next renewal.`}
        </div>
        <div className="grid g-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="cp-amt">Amount received (₹, optional)</label>
            <input id="cp-amt" type="number" min={0} className="input" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="cp-ref">Reference</label>
            <input id="cp-ref" className="input" maxLength={60} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="cp-note">Note</label>
          <input id="cp-note" className="input" maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </div>
        <button className="btn primary" disabled={busy || !to || (to.id === current?.id && !restarts)}>
          <ArrowRightLeft size={15} /> {to && current && to.price > current.price ? 'Upgrade' : to && current && to.price < current.price ? 'Downgrade' : 'Change plan'}
        </button>
      </form>
    </Modal>
  )
}

function Renew({ org, plans, onClose, onDone }) {
  const [busy, run] = useAction()
  const s = org.subscription
  const plan = plans.find((p) => p.id === s.plan?.id)
  const [f, setF] = useState({ periods: 1, amount: '', reference: '', note: '' })
  const due = (plan?.price ?? 0) * f.periods
  const fromToday = s.status === 'trial' || !s.usable || s.status === 'grace'

  async function submit(e) {
    e.preventDefault()
    const r = await run(
      () => api(`/platform/orgs/${org.id}/renew`, { method: 'POST', body: { ...f, amount: f.amount === '' ? due : Number(f.amount) } }),
      (r) => `${org.name} renewed until ${longDate(r.periodEnd)}`
    )
    if (r) onDone()
  }

  return (
    <Modal title={`Renew · ${org.name}`} onClose={onClose} width={460}>
      <form className="stack" onSubmit={submit}>
        <div className="small muted">
          {plan?.name}: {money(plan?.price, plan?.currency)} / {period(plan?.billing_months ?? 1)}. {fromToday ? 'The new period starts today.' : `Extends from ${longDate(s.periodEnd)}.`}
        </div>
        <div className="field">
          <label htmlFor="rn-p">Billing periods</label>
          <select id="rn-p" className="input" value={f.periods} onChange={(e) => setF({ ...f, periods: Number(e.target.value) })}>
            {[1, 2, 3, 6, 12].map((n) => (
              <option key={n} value={n}>
                {n} × {period(plan?.billing_months ?? 1)} · {money((plan?.price ?? 0) * n)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid g-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="rn-amt">Amount received (₹)</label>
            <input id="rn-amt" type="number" min={0} className="input" placeholder={String(due)} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="rn-ref">Payment reference</label>
            <input id="rn-ref" className="input" maxLength={60} placeholder="Invoice / UTR no." value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="rn-note">Note</label>
          <input id="rn-note" className="input" maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </div>
        <button className="btn primary" disabled={busy}>
          <CalendarPlus size={15} /> Record payment & renew
        </button>
      </form>
    </Modal>
  )
}

const STATUS_ACTIONS = {
  suspend: { title: 'Suspend', icon: Ban, needsNote: true, danger: true, help: 'Everyone in the academy is locked out at once. Data is kept. Reactivate any time.' },
  reactivate: { title: 'Reactivate', icon: PlayCircle, help: 'The academy can sign in again straight away.' },
  cancel: { title: 'Cancel subscription', icon: XCircle, needsNote: true, danger: true, help: 'The academy keeps working until the end date, then locks with no grace period. It will not renew.' },
  resume: { title: 'Undo cancellation', icon: Undo2, help: 'The subscription carries on and renews as normal.' },
}

function StatusAction({ org, action, onClose, onDone }) {
  const [busy, run] = useAction()
  const [note, setNote] = useState('')
  const a = STATUS_ACTIONS[action]
  async function submit(e) {
    e.preventDefault()
    if (await run(() => api(`/platform/orgs/${org.id}/subscription/${action}`, { method: 'POST', body: { note } }), `${org.name}: ${a.title.toLowerCase()} done`)) onDone()
  }
  return (
    <Modal title={`${a.title} · ${org.name}`} onClose={onClose} width={440}>
      <form className="stack" onSubmit={submit}>
        <div className={`alert small ${a.danger ? 'err' : ''}`}>{a.help}</div>
        <div className="field">
          <label htmlFor="sa-note">{a.needsNote ? 'Reason (required, kept in the history)' : 'Note (optional)'}</label>
          <input id="sa-note" className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} required={a.needsNote} minLength={a.needsNote ? 3 : undefined} />
        </div>
        <button className={`btn ${a.danger ? 'danger' : 'primary'}`} disabled={busy}>
          <a.icon size={15} /> {a.title}
        </button>
      </form>
    </Modal>
  )
}

function EditAcademy({ org, onClose, onDone }) {
  const [busy, run] = useAction()
  const [f, setF] = useState({ name: org.name, city: org.city ?? '', contact: { ...org.contact }, notes: org.notes ?? '' })
  async function submit(e) {
    e.preventDefault()
    if (await run(() => api(`/platform/orgs/${org.id}`, { method: 'PUT', body: f }), 'Saved')) onDone()
  }
  const c = (k) => ({ value: f.contact[k] ?? '', onChange: (e) => setF({ ...f, contact: { ...f.contact, [k]: e.target.value } }) })
  return (
    <Modal title="Edit academy" onClose={onClose} width={520}>
      <form className="stack" onSubmit={submit}>
        <div className="grid g-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="ea-name">Name</label>
            <input id="ea-name" className="input" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="ea-city">City</label>
            <input id="ea-city" className="input" maxLength={60} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
          </div>
        </div>
        <div className="label">Billing contact</div>
        <div className="grid g-3" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="ea-cn">Name</label>
            <input id="ea-cn" className="input" {...c('name')} />
          </div>
          <div className="field">
            <label htmlFor="ea-ce">Email</label>
            <input id="ea-ce" type="email" className="input" {...c('email')} />
          </div>
          <div className="field">
            <label htmlFor="ea-cp">Phone</label>
            <input id="ea-cp" className="input" {...c('phone')} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="ea-notes">Internal notes</label>
          <textarea id="ea-notes" className="input" rows={3} maxLength={500} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </div>
        <button className="btn primary" disabled={busy}>Save</button>
      </form>
    </Modal>
  )
}

function ArchiveAcademy({ org, onClose, onDone }) {
  const [busy, run] = useAction()
  const [confirm, setConfirm] = useState('')
  const [note, setNote] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (await run(() => api(`/platform/orgs/${org.id}/archive`, { method: 'POST', body: { confirm, note } }), `${org.name} archived`)) onDone()
  }
  return (
    <Modal title={`Archive ${org.name}?`} onClose={onClose} width={460}>
      <form className="stack" onSubmit={submit}>
        <div className="alert err small">Nobody in this academy can sign in while it is archived. Its data is kept and it can be restored later.</div>
        <div className="field">
          <label htmlFor="ar-note">Reason</label>
          <input id="ar-note" className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ar-confirm">
            Type <b>{org.slug}</b> to confirm
          </label>
          <input id="ar-confirm" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        </div>
        <button className="btn danger" disabled={busy || confirm.trim().toLowerCase() !== org.slug}>
          <Archive size={15} /> Archive academy
        </button>
      </form>
    </Modal>
  )
}

export function AcademyDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { data, error, reload } = useApi(`/platform/orgs/${id}`)
  const plans = useApi('/platform/plans')
  const [modal, setModal] = useState(null)
  const [creds, setCreds] = useState(null)
  const [busy, run] = useAction()

  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data || !plans.data) return <Spinner />
  const { org, admins, history } = data
  const s = org.subscription
  const archived = org.status === 'archived'
  const done = () => {
    setModal(null)
    reload(true)
  }

  async function resetPassword(a) {
    if (!window.confirm(`Give ${a.name} a new temporary password? Their current password stops working.`)) return
    const r = await run(() => api(`/platform/orgs/${org.id}/admins/${a.id}/reset-password`, { method: 'POST' }))
    if (r?.credentials) setCreds(r.credentials)
  }

  async function restore() {
    if (await run(() => api(`/platform/orgs/${org.id}/restore`, { method: 'POST' }), `${org.name} restored`)) reload(true)
  }

  return (
    <>
      <Link to="/academies" className="btn ghost sm mb">
        <ArrowLeft size={14} /> Academies
      </Link>
      <PageHead eyebrow={`${org.slug}${org.city ? ` · ${org.city}` : ''}`} title={org.name}>
        {archived ? (
          <span className="pill red">Archived</span>
        ) : (
          <button className="btn" onClick={() => setModal('edit')}>
            <Pencil size={15} /> Edit
          </button>
        )}
      </PageHead>

      {archived && (
        <div className="alert err mb" style={{ alignItems: 'center' }}>
          <div className="grow small">This academy is archived. Nobody in it can sign in.</div>
          <button className="btn sm" disabled={busy} onClick={restore}>
            <RotateCcw size={14} /> Restore
          </button>
        </div>
      )}

      <div className="grid g-2 mb">
        <div className="card stack">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <h3>Subscription</h3>
            <StatusPill status={s.status} />
          </div>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800 }}>{s.plan?.name ?? 'No plan'}</div>
            {s.plan && (
              <div className="small muted">
                {money(s.plan.price, s.plan.currency)} / {period(s.plan.billingMonths)}
              </div>
            )}
          </div>
          <div className="small">
            Period {longDate(s.periodStart)} → <b>{longDate(s.periodEnd)}</b>
            {s.daysLeft != null && s.daysLeft >= 0 && <span className="muted"> · {s.daysLeft} days left</span>}
            {s.status === 'grace' && <div style={{ color: 'var(--amber)' }}>In grace until {longDate(s.graceEndsOn)}, then it locks.</div>}
            {!s.usable && <div style={{ color: 'var(--red)' }}>Locked: nobody in the academy can use it until this is fixed.</div>}
          </div>
          {!archived && (
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn primary sm" onClick={() => setModal('renew')}>
                <CalendarPlus size={14} /> Renew
              </button>
              <button className="btn sm" onClick={() => setModal('plan')}>
                <ArrowRightLeft size={14} /> Upgrade / downgrade
              </button>
              {s.stored === 'suspended' ? (
                <button className="btn sm" onClick={() => setModal('reactivate')}>
                  <PlayCircle size={14} /> Reactivate
                </button>
              ) : (
                <button className="btn ghost sm" onClick={() => setModal('suspend')}>
                  <Ban size={14} /> Suspend
                </button>
              )}
              {s.stored === 'cancelled' ? (
                <button className="btn sm" onClick={() => setModal('resume')}>
                  <Undo2 size={14} /> Undo cancellation
                </button>
              ) : s.stored !== 'suspended' ? (
                <button className="btn ghost sm" onClick={() => setModal('cancel')}>
                  <XCircle size={14} /> Cancel
                </button>
              ) : null}
            </div>
          )}
        </div>

        <div className="card stack">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <h3>Usage against plan limits</h3>
            {org.overLimit?.length > 0 && <span className="pill red">Over limit</span>}
          </div>
          {org.usage ? (
            <>
              {Object.keys(LIMIT_LABEL).map((k) => (
                <UsageBar key={k} label={LIMIT_LABEL[k]} used={org.usage[k]} max={s.limits[k]} unit={k === 'storageGb' ? ' GB' : ''} />
              ))}
              <div className="row wrap small muted" style={{ gap: 14 }}>
                <span>{org.sessions30} sessions · 30 days</span>
                <span>{org.evaluations30} ratings · 30 days</span>
                <span>{org.parents} parents</span>
                <span>Last activity {org.lastActivity ? ago(org.lastActivity) : 'never'}</span>
              </div>
              {org.overLimit?.length > 0 && <div className="tiny muted">Over the limit after a downgrade: nothing new can be added until they upgrade or deactivate some.</div>}
            </>
          ) : (
            <div className="small muted">Usage couldn’t be read.</div>
          )}
        </div>
      </div>

      <div className="grid g-2 mb">
        <div className="card stack">
          <h3>Features in this plan</h3>
          <div className="grid g-2" style={{ gap: 6 }}>
            {plans.data.features.map((f) => {
              const on = s.features.includes(f.key)
              return (
                <div key={f.key} className="row small" style={{ gap: 6, opacity: on ? 1 : 0.5 }}>
                  {on ? <Check size={14} color="var(--lime)" /> : <Minus size={14} />} {f.label}
                </div>
              )
            })}
          </div>
        </div>
        <div className="card stack">
          <h3>Academy Admins</h3>
          {admins.length ? (
            admins.map((a) => (
              <div key={a.id} className="row between" style={{ gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <b className="small">{a.name}</b> {!a.full && <span className="pill">custom role</span>} {a.status !== 'active' && <span className="pill red">inactive</span>}
                  <div className="tiny muted">
                    {a.email} · {a.last_login ? `signed in ${ago(a.last_login)}` : 'never signed in'}
                  </div>
                </div>
                {!archived && (
                  <button className="btn ghost sm" disabled={busy} onClick={() => resetPassword(a)} title="Reset password">
                    <KeyRound size={13} /> Reset password
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="small muted">No Admin accounts.</div>
          )}
          <div className="divider" style={{ margin: '2px 0' }} />
          <div className="tiny muted">
            Billing contact: {org.contact.name ?? '—'} · {org.contact.email ?? '—'}
            {org.contact.phone && ` · ${org.contact.phone}`}
            {org.notes && <div style={{ marginTop: 4 }}>Notes: {org.notes}</div>}
            <div>Created {longDate(org.createdAt)}</div>
          </div>
        </div>
      </div>

      <div className="card pad-0 mb">
        <div className="card-head" style={{ padding: '18px 20px 0' }}>
          <h3>Subscription history</h3>
        </div>
        {history.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>When</th><th>What</th><th>Plan</th><th>Amount</th><th>Ends</th><th>By</th></tr>
              </thead>
              <tbody>
                {history.map((e) => (
                  <tr key={e.id}>
                    <td className="small" style={{ whiteSpace: 'nowrap' }}>{longDate(e.created_at)}</td>
                    <td className="small">
                      <b>{EVENT_LABEL[e.type] ?? e.type}</b>
                      {e.note && <div className="tiny muted">{e.note}</div>}
                    </td>
                    <td className="small">{e.from_plan && e.to_plan && e.from_plan !== e.to_plan ? `${e.from_plan} → ${e.to_plan}` : e.to_plan ?? '—'}</td>
                    <td className="small">
                      {e.amount != null ? money(e.amount) : '—'}
                      {e.reference && <div className="tiny muted">{e.reference}</div>}
                    </td>
                    <td className="small">{e.period_end ? longDate(e.period_end) : '—'}</td>
                    <td className="tiny muted">{e.admin_name ?? 'System'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No history yet" />
        )}
      </div>

      {!archived && (
        <div className="card row between wrap" style={{ gap: 10 }}>
          <div>
            <b>Archive this academy</b>
            <div className="tiny muted">Locks everyone out and hides it from the list. Data is kept; restore any time from Archived.</div>
          </div>
          <button className="btn danger sm" onClick={() => setModal('archive')}>
            <Archive size={14} /> Archive
          </button>
        </div>
      )}

      {modal === 'plan' && <ChangePlan org={org} plans={plans.data.plans} features={plans.data.features} onClose={() => setModal(null)} onDone={done} />}
      {modal === 'renew' && <Renew org={org} plans={plans.data.plans} onClose={() => setModal(null)} onDone={done} />}
      {STATUS_ACTIONS[modal] && <StatusAction org={org} action={modal} onClose={() => setModal(null)} onDone={done} />}
      {modal === 'edit' && <EditAcademy org={org} onClose={() => setModal(null)} onDone={done} />}
      {modal === 'archive' && (
        <ArchiveAcademy
          org={org}
          onClose={() => setModal(null)}
          onDone={() => {
            toast('Archived. Find it under Academies → Archived.')
            navigate('/academies')
          }}
        />
      )}
      {creds && <Credentials title="New temporary password" creds={creds} onClose={() => setCreds(null)} />}
    </>
  )
}
