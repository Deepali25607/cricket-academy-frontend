import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CalendarOff, ChevronLeft, Plus, ScanFace, Send, ShieldCheck } from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { hasFeature } from '../lib/perm.js'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { addDaysStr, cap, fmtDate, todayStr } from '../lib/format.js'
import { Avatar, Modal, PageHead } from '../components/ui.jsx'
import { ConsentModal, FaceStatusPill } from '../components/Face.jsx'
import { useT } from '../lib/i18n.jsx'
import PlayerProfile from './PlayerProfile.jsx'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function StudentHome() {
  const { user } = useAuth()
  const { t } = useT()
  return (
    <>
      <PageHead eyebrow={`${t(greeting())}, ${user.name.split(' ')[0]} 👋`} title={t('My Game')} />
      <PlayerProfile studentId={user.studentId} viewer={user} />
    </>
  )
}

export function ParentHome() {
  const { user, refresh } = useAuth()
  const { t } = useT()
  const toast = useToast()
  const children = user.children ?? []
  const [active, setActive] = useState(children[0]?.id)
  const [busy, setBusy] = useState(false)
  const child = children.find((c) => c.id === active)

  async function consent() {
    setBusy(true)
    try {
      await api(`/students/${child.id}/consent`, { method: 'POST' })
      toast('Consent recorded. Thank you!')
      await refresh()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  if (!children.length) {
    return (
      <>
        <PageHead eyebrow={t(greeting())} title={t('My Child')} />
        <div className="card">No player is linked to your account yet. Please contact the academy.</div>
      </>
    )
  }

  return (
    <>
      <PageHead eyebrow={`${t(greeting())}, ${user.name.split(' ')[0]}`} title={t(children.length > 1 ? 'My Children' : 'My Child')}>
        {children.length > 1 && (
          <div className="seg" role="tablist" aria-label="Choose child">
            {children.map((c) => (
              <button key={c.id} role="tab" aria-selected={c.id === active} className={c.id === active ? 'on' : ''} onClick={() => setActive(c.id)}>
                <span className="row" style={{ gap: 8 }}>
                  <Avatar name={c.name} size={22} />
                  {c.name.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        )}
      </PageHead>

      {child && !child.consent_at && (
        <div className="alert mb">
          <ShieldCheck size={20} color="var(--amber)" style={{ flex: 'none' }} />
          <div className="grow">
            <b>{t('Parental consent needed')}</b>
            <div className="small muted">
              {child.name.split(' ')[0]} is under 18. We need your consent to record practice data, videos and coach assessments, used only for
              coaching and progress tracking.
            </div>
          </div>
          <button className="btn primary sm" disabled={busy} onClick={consent}>
            {t('I consent')}
          </button>
        </div>
      )}

      <div className="grid g-2 mb">
        {hasFeature(user, 'face') && <FaceConsentCard key={`f${active}`} child={child} />}
        <LeaveCard key={`l${active}`} child={child} />
      </div>

      <PlayerProfile key={active} studentId={active} viewer={user} />
    </>
  )
}

/** FR-L02 / FR-L06: optional biometric consent, separate from general consent. */
function FaceConsentCard({ child }) {
  const { t } = useT()
  const { data, reload } = useApi(`/face/status?studentIds=${child.id}`)
  const [open, setOpen] = useState(false)
  const st = data?.statuses?.[child.id]
  const first = child.name.split(' ')[0]
  const copy = {
    consent_pending: `Let ${first} check in with a quick face scan instead of waiting for roll call. Optional — you can withdraw anytime.`,
    consent_withdrawn: `You withdrew consent. ${first}'s attendance is marked manually.`,
    not_enrolled: `Consent given. The coach will enroll ${first} at the next session.`,
    enrolled: `${first} checks in with a face scan. You get a notification on arrival.`,
  }
  return (
    <div className="card fade-in" style={{ padding: 16 }}>
      <div className="row wrap" style={{ gap: 12 }}>
        <div className="stat-icon inline" style={{ '--accent': 'var(--lime)', '--accent-soft': 'rgba(200,255,46,0.12)'}}>
          <ScanFace size={19} />
        </div>
        <div className="grow" style={{ minWidth: 180 }}>
          <div className="row wrap" style={{ gap: 8 }}>
            <b>{t('Face check-in')}</b>
            {st && <FaceStatusPill status={st.status} />}
          </div>
          <div className="tiny muted" style={{ marginTop: 2 }}>{st ? copy[st.status] : 'Loading…'}</div>
        </div>
        {st && (
          <button className={`btn sm ${['consent_pending', 'consent_withdrawn'].includes(st.status) ? 'primary' : ''}`} onClick={() => setOpen(true)}>
            {['consent_pending', 'consent_withdrawn'].includes(st.status) ? 'Review & consent' : 'Manage'}
          </button>
        )}
      </div>
      {open && <ConsentModal child={child} status={st} onClose={() => setOpen(false)} onChanged={() => reload(true)} />}
    </div>
  )
}

const LEAVE_PILL = { pending: 'amber', approved: 'lime', rejected: 'red', cancelled: '' }

/** FR-L23: parents request leave; the batch coach approves; sessions are pre-marked as Leave. */
function LeaveCard({ child }) {
  const toast = useToast()
  const { t } = useT()
  const { data, reload } = useApi('/leave')
  const [open, setOpen] = useState(false)
  const list = (data?.requests ?? []).filter((r) => r.student_id === child.id && (r.status === 'pending' || r.to_date >= todayStr())).slice(0, 3)

  async function cancel(id) {
    try {
      await api(`/leave/${id}/cancel`, { method: 'POST' })
      toast('Request cancelled')
      reload(true)
    } catch (e) {
      toast(e.message, 'err')
    }
  }

  return (
    <div className="card fade-in" style={{ padding: 16 }}>
      <div className="row wrap" style={{ gap: 12 }}>
        <div className="stat-icon inline" style={{ '--accent': 'var(--cyan)', '--accent-soft': 'rgba(34,211,238,0.12)'}}>
          <CalendarOff size={19} />
        </div>
        <div className="grow" style={{ minWidth: 160 }}>
          <b>{t('Leave')}</b>
          <div className="tiny muted">{list.length ? 'Upcoming and pending requests' : `Away for a few days? Let ${child.name.split(' ')[0]}'s coach know.`}</div>
        </div>
        <button className="btn sm" onClick={() => setOpen(true)}>
          <Plus size={15} /> {t('Request leave')}
        </button>
      </div>
      {list.length > 0 && (
        <div className="stack" style={{ gap: 6, marginTop: 12 }}>
          {list.map((r) => (
            <div key={r.id} className="row between wrap small" style={{ gap: 8, padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
              <span>
                <b>{fmtDate(r.from_date)}{r.to_date !== r.from_date ? ` – ${fmtDate(r.to_date)}` : ''}</b> <span className="muted">· {r.reason}</span>
              </span>
              <span className="row" style={{ gap: 6 }}>
                <span className={`pill ${LEAVE_PILL[r.status]}`}>{cap(r.status)}</span>
                {r.status === 'pending' && (
                  <button className="btn ghost sm" onClick={() => cancel(r.id)}>Cancel</button>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
      {open && <LeaveModal child={child} onClose={() => setOpen(false)} onDone={() => reload(true)} />}
    </div>
  )
}

function LeaveModal({ child, onClose, onDone }) {
  const toast = useToast()
  const [form, setForm] = useState({ from_date: addDaysStr(todayStr(), 1), to_date: addDaysStr(todayStr(), 1), reason: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value, ...(k === 'from_date' && e.target.value > f.to_date ? { to_date: e.target.value } : {}) }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/leave', { method: 'POST', body: { studentId: child.id, ...form } })
      toast('Leave request sent to the coach')
      onDone()
      onClose()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Leave for ${child.name.split(' ')[0]}`} onClose={onClose} width={480}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="grid g-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="lv-from">From</label>
            <input id="lv-from" type="date" className="input" min={todayStr()} value={form.from_date} onChange={set('from_date')} required />
          </div>
          <div className="field">
            <label htmlFor="lv-to">To</label>
            <input id="lv-to" type="date" className="input" min={form.from_date} value={form.to_date} onChange={set('to_date')} required />
          </div>
        </div>
        <div className="field">
          <label htmlFor="lv-reason">Reason</label>
          <input id="lv-reason" className="input" placeholder="e.g. School exams, family function" value={form.reason} onChange={set('reason')} maxLength={500} required />
        </div>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>
            <Send size={15} /> {busy ? 'Sending…' : 'Send request'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function PlayerPage() {
  const { id } = useParams()
  const { user } = useAuth()
  return (
    <>
      <Link to="/players" className="btn ghost sm mb" style={{ marginLeft: -10 }}>
        <ChevronLeft size={16} /> All players
      </Link>
      <PlayerProfile key={id} studentId={id} viewer={user} />
    </>
  )
}
