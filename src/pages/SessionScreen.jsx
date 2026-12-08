import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCheck, ChevronDown, ChevronLeft, ChevronUp, Clock, CloudOff, ListChecks, Lock, LogOut, MapPin, Save, ScanFace, Send, UserCheck } from 'lucide-react'
import { ScanPanel, fmtMinutes } from '../components/Face.jsx'
import { overlaySession, queued } from '../lib/offline.js'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { hasFeature } from '../lib/perm.js'
import { useToast } from '../lib/toast.jsx'
import { CATS, PLAYING_ROLE, cap, fmtDay, fmtTime, todayStr } from '../lib/format.js'
import { Avatar, Delta, Empty, ErrorBox, Modal, Spinner } from '../components/ui.jsx'
import { VoiceTextarea } from '../components/Voice.jsx'

const STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'absent', label: 'Absent' },
  { value: 'excused', label: 'Excused' },
  { value: 'leave', label: 'Leave' },
]
const RATE_COLORS = { 1: '#ff4d6d', 2: '#ff8a4c', 3: '#ffb020', 4: '#9be22d', 5: '#c8ff2e' }
const ADMIN_ROLES = ['admin']
const FACE_METHODS = { face: 'Face check-in', face_guest: 'Face check-in · guest', group_face: 'Group scan', kiosk: 'Kiosk' }
const isFace = (m) => m in FACE_METHODS
const clock = (iso) => (iso ? fmtTime(new Date(iso).toTimeString().slice(0, 5)) : '')

function liveScore(ratings, params) {
  let sum = 0
  let w = 0
  for (const p of params) {
    const r = ratings[p.id]
    if (!r) continue
    sum += (r / 5) * 100 * p.weight
    w += p.weight
  }
  return w ? sum / w : null
}

function Rate({ value, onChange, disabled, label }) {
  return (
    <div className="rate" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          disabled={disabled}
          className={value === n ? 'on' : ''}
          style={{ '--rc': RATE_COLORS[n] }}
          onClick={() => onChange(value === n ? null : n)}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

/** What the roster shows for a player: the coach's unsaved edit, else the saved record, else an approved leave. */
function shown(s, edit) {
  if (edit) return edit
  if (s.attendance) return { status: s.attendance.status, reason: s.attendance.reason ?? '' }
  if (s.onLeave) return { status: 'leave', reason: s.onLeave.reason ?? '', fromLeave: true }
  return { status: null, reason: '' }
}

function Attendance({ data, onSaved, onLive }) {
  const toast = useToast()
  const { user } = useAuth()
  const [edits, setEdits] = useState({})
  const [mode, setMode] = useState('manual')
  const [saving, setSaving] = useState(false)
  const readOnly = !data.canEdit
  const locked = readOnly || (data.attendanceLocked && !ADMIN_ROLES.includes(user.role))
  const future = data.session.date > todayStr()
  const isToday = data.session.date === todayStr()
  const rows = data.students.map((s) => ({ s, v: shown(s, edits[s.id]) }))
  const marked = rows.filter((r) => r.v.status).length
  const enrolled = data.students.filter((s) => s.face_enrolled).length
  const set = (s, patch) => setEdits((e) => ({ ...e, [s.id]: { ...shown(s, e[s.id]), ...patch, fromLeave: false } }))
  // Face check-ins changed by hand need a reason (FR-L21).
  const needsReason = (s, v) => isFace(s.attendance?.method) && v.status !== s.attendance.status

  async function save() {
    // Send only what changed: coach edits plus approved leave not yet recorded.
    const records = rows
      .filter(({ s, v }) => v.status && (edits[s.id] || (v.fromLeave && !s.attendance)))
      .filter(({ s, v }) => !(s.attendance && s.attendance.status === v.status && (s.attendance.reason ?? '') === (v.reason ?? '')))
      .map(({ s, v }) => ({ studentId: s.id, status: v.status, reason: v.reason }))
    if (!records.length) return toast('Nothing new to save')
    setSaving(true)
    try {
      const res = await api(`/sessions/${data.session.id}/attendance`, {
        method: 'PUT',
        body: { records },
        offline: { kind: 'attendance', sessionId: data.session.id, label: `Attendance for ${data.session.batch_name}` },
      })
      const n = rows.filter(({ v }) => ['present', 'late'].includes(v.status)).length
      toast(res.queued ? `Saved on this phone · ${n} players in. It will sync when you’re back online.` : `Attendance saved · ${n} players in`)
      onSaved()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setSaving(false)
    }
  }

  const canFace = data.faceEnabled && hasFeature(user, 'face') && isToday && !locked
  const canCheckOut = isToday && !locked && navigator.onLine !== false
  const inNotOut = data.students.filter((s) => ['present', 'late'].includes(s.attendance?.status) && !s.attendance.check_out_at && !s.attendance.pending)

  // FR-L15: record when players leave, for practice duration.
  async function checkOut(ids) {
    try {
      const res = await api(`/sessions/${data.session.id}/checkout`, { method: 'POST', body: { studentIds: ids } })
      const early = res.results.filter((r) => r.error === 'too_soon').length
      toast(res.checkedOut ? `${res.checkedOut} player${res.checkedOut === 1 ? '' : 's'} checked out` : 'Nobody to check out yet', res.checkedOut ? 'ok' : 'err')
      if (early) toast(`${early} only just checked in, so they weren’t checked out`, 'err')
      onLive()
    } catch (e) {
      toast(e.message, 'err')
    }
  }

  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <UserCheck size={18} color="var(--green)" /> Attendance
          <span className="pill">{marked}/{data.students.length}</span>
        </h3>
        <div className="row wrap" style={{ gap: 8 }}>
          {canFace && (
            <div className="seg" role="tablist" aria-label="Check-in method">
              <button role="tab" aria-selected={mode === 'manual'} className={mode === 'manual' ? 'on' : ''} onClick={() => setMode('manual')}>
                <ListChecks size={14} /> Manual
              </button>
              <button role="tab" aria-selected={mode === 'face'} className={mode === 'face' ? 'on' : ''} onClick={() => setMode('face')}>
                <ScanFace size={14} /> Face scan
              </button>
            </div>
          )}
          {canCheckOut && mode === 'manual' && inNotOut.length > 0 && (
            <button className="btn sm" onClick={() => checkOut(inNotOut.map((s) => s.id))} title="Record that everyone checked in has left">
              <LogOut size={15} /> Check out all ({inNotOut.length})
            </button>
          )}
          {!locked && !future && mode === 'manual' && (
            <button
              className="btn sm"
              onClick={() =>
                setEdits((e) => {
                  const next = { ...e }
                  for (const { s, v } of rows) if (!v.status) next[s.id] = { status: 'present', reason: '' }
                  return next
                })
              }
            >
              <CheckCheck size={15} /> Mark rest present
            </button>
          )}
        </div>
      </div>
      {future && <div className="alert small mb">This session is in the future. Attendance opens on the day.</div>}
      {locked && !readOnly && (
        <div className="alert small mb">
          <Lock size={16} /> Attendance is locked. Ask an Admin to make corrections.
        </div>
      )}

      {mode === 'face' && canFace ? (
        <>
          <ScanPanel session={data.session} onMarked={onLive} />
          <div className="small muted" style={{ marginTop: 12 }}>
            {enrolled} of {data.students.length} players enrolled for face check-in. Switch to Manual for everyone else.
          </div>
          <div className="divider" style={{ margin: '14px 0' }} />
          <div className="row wrap" style={{ gap: 8 }}>
            {rows.map(({ s, v }) => (
              <span key={s.id} className={`pill ${v.status === 'present' ? 'lime' : v.status === 'late' ? 'amber' : v.status ? '' : ''}`} style={{ opacity: v.status ? 1 : 0.5 }}>
                {isFace(s.attendance?.method) && <ScanFace size={11} />} {s.name.split(' ')[0]} {v.status ? `· ${cap(v.status)}` : ''}
              </span>
            ))}
          </div>
        </>
      ) : (
      <div className="stack" style={{ gap: 2 }}>
        {rows.map(({ s, v }) => (
          <div key={s.id} className="list-item" style={{ flexWrap: 'wrap' }}>
            <Avatar name={s.name} size={36} />
            <div className="grow" style={{ minWidth: 140 }}>
              <div className="row" style={{ gap: 6 }}>
                <b>{s.name}</b>
                {s.face_enrolled && <ScanFace size={13} className="muted" aria-label="Face enrolled" />}
              </div>
              <div className="tiny muted">
                {PLAYING_ROLE[s.playing_role]}
                {isFace(s.attendance?.method) && (
                  <span style={{ color: 'var(--lime)' }}>
                    {' '}· {FACE_METHODS[s.attendance.method]} {clock(s.attendance.check_in_at)}
                    {s.attendance.confidence ? ` (${Math.round(s.attendance.confidence * 100)}%)` : ''}
                  </span>
                )}
                {s.attendance?.check_out_at && (
                  <span style={{ color: 'var(--cyan)' }}>
                    {' '}· Out {clock(s.attendance.check_out_at)} · {fmtMinutes(s.attendance.minutes)}
                  </span>
                )}
                {s.attendance?.pending && (
                  <span style={{ color: 'var(--cyan)' }}>
                    {' '}· <CloudOff size={11} /> Not synced
                  </span>
                )}
                {s.attendance?.method === 'override' && <span style={{ color: 'var(--amber)' }}> · Overridden</span>}
                {s.onLeave && <span style={{ color: 'var(--cyan)' }}> · Approved leave</span>}
              </div>
            </div>
            <div className="att-btns" role="radiogroup" aria-label={`Attendance for ${s.name}`}>
              {STATUSES.map((st) => (
                <button
                  key={st.value}
                  role="radio"
                  aria-checked={v.status === st.value}
                  disabled={locked || future}
                  className={`${st.value} ${v.status === st.value ? 'on' : ''}`}
                  onClick={() => set(s, { status: st.value })}
                >
                  {st.label}
                </button>
              ))}
            </div>
            {canCheckOut && mode === 'manual' && inNotOut.includes(s) && !edits[s.id] && (
              <button className="btn ghost sm" onClick={() => checkOut([s.id])} aria-label={`Check out ${s.name}`} title="Check out">
                <LogOut size={14} />
              </button>
            )}
            {(['excused', 'leave'].includes(v.status) || needsReason(s, v)) && (
              <input
                className="input"
                style={{ flexBasis: '100%', marginTop: 6 }}
                placeholder={needsReason(s, v) ? 'Why are you changing the face check-in? (required)' : v.status === 'excused' ? 'Reason (required)' : 'Note (optional)'}
                value={v.reason ?? ''}
                onChange={(e) => set(s, { reason: e.target.value })}
                disabled={locked}
              />
            )}
          </div>
        ))}
      </div>
      )}
      {!locked && !future && mode === 'manual' && (
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
          <button className="btn primary" disabled={saving} onClick={save}>
            <Save size={16} /> {saving ? 'Saving…' : 'Save attendance'}
          </button>
        </div>
      )}
    </div>
  )
}

function StudentEval({ s, discipline, template, draft, set, tags, drills, locked, ev, canRequest, onRequest }) {
  const [open, setOpen] = useState(false)
  const prev = s.previous[discipline]?.score ?? null
  const live = liveScore(draft.ratings, template.params)
  const rated = Object.values(draft.ratings).filter(Boolean).length
  const toggle = (key, value) => set({ [key]: draft[key].includes(value) ? draft[key].filter((x) => x !== value) : [...draft[key], value] })
  const fill = (n) => set({ ratings: Object.fromEntries(template.params.map((p) => [p.id, n])) })

  return (
    <div className="card" style={{ padding: 16, borderColor: rated ? `${CATS[discipline].hex}55` : undefined }}>
      <div className="row wrap" style={{ gap: 12 }}>
        <Avatar name={s.name} size={40} />
        <div className="grow" style={{ minWidth: 140 }}>
          <div className="row" style={{ gap: 8 }}>
            <b style={{ fontSize: 16 }}>{s.name}</b>
            {locked && (
              <span className="pill" title="Locked after the edit window">
                <Lock size={11} /> Locked
              </span>
            )}
            {ev?.pending && (
              <span className="pill cyan">
                <CloudOff size={11} /> Not synced
              </span>
            )}
            {locked && canRequest && ev?.editRequest?.status === 'pending' && <span className="pill amber">Edit requested</span>}
            {locked && canRequest && ev?.editRequest?.status === 'rejected' && <span className="pill red">Edit declined</span>}
            {locked && canRequest && ev?.id && ev?.editRequest?.status !== 'pending' && (
              <button className="btn ghost sm" onClick={onRequest}>
                <Send size={13} /> Request edit
              </button>
            )}
            {!locked && ev?.editRequest?.status === 'approved' && <span className="pill lime">Unlocked for one edit</span>}
          </div>
          <div className="tiny muted">
            {PLAYING_ROLE[s.playing_role]} · last {cap(discipline)} {prev == null ? '—' : `${Math.round(prev)}%`}
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <span className="tiny muted">Quick fill</span>
          {[2, 3, 4].map((n) => (
            <button key={n} className="btn sm" disabled={locked} onClick={() => fill(n)} aria-label={`Set all ratings to ${n}`}>
              {n}
            </button>
          ))}
        </div>
        <div style={{ textAlign: 'right', minWidth: 74 }}>
          <div className="num" style={{ fontSize: 30, color: live == null ? 'var(--faint)' : CATS[discipline].hex }}>{live == null ? '—' : Math.round(live)}</div>
          {live != null && prev != null && <Delta value={live - prev} title="vs previous session" />}
        </div>
      </div>

      <div className="grid g-2" style={{ gap: '8px 24px', marginTop: 14 }}>
        {template.params.map((p) => (
          <div key={p.id} className="row between" style={{ gap: 8 }}>
            <span className="small" title={p.rubric}>
              {p.name}
              {p.weight > 1 && <span className="faint"> ×{p.weight}</span>}
            </span>
            <Rate label={`${p.name} for ${s.name}`} value={draft.ratings[p.id] ?? null} disabled={locked} onChange={(v) => set({ ratings: { ...draft.ratings, [p.id]: v } })} />
          </div>
        ))}
        <div className="row between" style={{ gap: 8 }}>
          <span className="small" style={{ color: 'var(--violet)' }}>Attitude & effort</span>
          <Rate label={`Attitude for ${s.name}`} value={draft.attitude} disabled={locked} onChange={(v) => set({ attitude: v })} />
        </div>
      </div>

      <button className="btn ghost sm" style={{ marginTop: 10 }} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />} Feedback, tags & drills
        {(draft.strengths.length || draft.weaknesses.length || draft.drillIds.length || draft.comments) ? <span className="pill lime" style={{ marginLeft: 4 }}>added</span> : null}
      </button>

      {open && (
        <div className="stack" style={{ marginTop: 10 }}>
          <div>
            <div className="label" style={{ marginBottom: 6 }}>Strengths</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {tags.strength.map((t) => (
                <button key={t} type="button" disabled={locked} className={`chip-toggle ${draft.strengths.includes(t) ? 'on good' : ''}`} onClick={() => toggle('strengths', t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="label" style={{ marginBottom: 6 }}>Work on</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {tags.weakness.map((t) => (
                <button key={t} type="button" disabled={locked} className={`chip-toggle ${draft.weaknesses.includes(t) ? 'on bad' : ''}`} onClick={() => toggle('weaknesses', t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="label" style={{ marginBottom: 6 }}>Assign drills</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {drills.map((d) => (
                <button key={d.id} type="button" disabled={locked} className={`chip-toggle ${draft.drillIds.includes(d.id) ? 'on drill' : ''}`} onClick={() => toggle('drillIds', d.id)} title={d.description}>
                  {d.name}
                </button>
              ))}
            </div>
          </div>
          <VoiceTextarea placeholder={`Comment for ${s.name.split(' ')[0]} and parents…`} value={draft.comments} disabled={locked} onChange={(v) => set({ comments: v })} maxLength={2000} />
        </div>
      )}
    </div>
  )
}

function Evaluation({ data, discipline, onSaved }) {
  const toast = useToast()
  const { user } = useAuth()
  const templates = useApi('/templates')
  const tagRes = useApi('/tags')
  const drillRes = useApi('/drills')
  const attended = data.students.filter((s) => ['present', 'late'].includes(s.attendance?.status))
  const existing = attended.map((s) => s.evaluations[discipline]).filter(Boolean)
  const [type, setType] = useState(existing[0]?.assessment_type ?? 'daily')
  const [saving, setSaving] = useState(false)
  const [requesting, setRequesting] = useState(null)
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(
      attended.map((s) => {
        const e = s.evaluations[discipline]
        return [s.id, { ratings: e?.ratings ?? {}, attitude: e?.attitude ?? null, strengths: e?.strengths ?? [], weaknesses: e?.weaknesses ?? [], drillIds: [], comments: e?.comments ?? '', touched: false }]
      }),
    ),
  )

  const template = templates.data?.templates.find((t) => t.discipline === discipline)
  const tags = useMemo(() => {
    const all = tagRes.data?.tags ?? []
    const pick = (kind) => all.filter((t) => t.kind === kind && (!t.discipline || t.discipline === discipline)).map((t) => t.label)
    return { strength: pick('strength'), weakness: pick('weakness') }
  }, [tagRes.data, discipline])
  const drills = (drillRes.data?.drills ?? []).filter((d) => d.discipline === discipline)

  if (templates.loading || tagRes.loading || drillRes.loading) return <Spinner />
  if (templates.error) return <ErrorBox error={templates.error} onRetry={templates.reload} />
  if (!template) return <div className="alert">No active {discipline} checklist. Ask an Admin to set one up.</div>
  if (!attended.length) {
    return (
      <div className="card">
        <Empty icon={UserCheck} title="Mark attendance first">Only players who attended can be evaluated.</Empty>
      </div>
    )
  }

  const isAdmin = ADMIN_ROLES.includes(user.role)
  const toSave = attended.filter((s) => draft[s.id].touched && Object.values(draft[s.id].ratings).some(Boolean))
  const ratedCount = attended.filter((s) => Object.values(draft[s.id].ratings).some(Boolean)).length

  async function save() {
    setSaving(true)
    try {
      const entries = toSave.map((s) => {
        const d = draft[s.id]
        return {
          studentId: s.id,
          ratings: Object.fromEntries(Object.entries(d.ratings).filter(([, v]) => v)),
          attitude: d.attitude,
          strengths: d.strengths,
          weaknesses: d.weaknesses,
          drillIds: d.drillIds,
          comments: d.comments,
        }
      })
      const res = await api(`/sessions/${data.session.id}/evaluations`, {
        method: 'POST',
        body: { discipline, assessmentType: type, entries },
        offline: { kind: 'evaluation', sessionId: data.session.id, label: `${cap(discipline)} evaluations for ${data.session.batch_name}` },
      })
      if (res.queued) toast(`${entries.length} ${discipline} evaluation${entries.length === 1 ? '' : 's'} saved on this phone. They’ll sync when you’re back online.`)
      else toast(`${res.saved.length} ${discipline} evaluation${res.saved.length === 1 ? '' : 's'} saved · players & parents notified`)
      onSaved()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row between wrap">
        <div className="seg" role="tablist" aria-label="Assessment type">
          {['daily', 'formal'].map((t) => (
            <button key={t} role="tab" aria-selected={type === t} className={type === t ? 'on' : ''} onClick={() => { setType(t); setDraft((d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Object.values(v.ratings).some(Boolean) ? { ...v, touched: true } : v]))) }}>
              {t === 'daily' ? 'Daily session' : 'Formal assessment ×2'}
            </button>
          ))}
        </div>
        <span className="small muted">
          {ratedCount}/{attended.length} rated · scale 1–{template.rating_max} · hover a skill for the rubric
        </span>
      </div>

      {attended.map((s) => {
        const ev = s.evaluations[discipline]
        return (
          <StudentEval
            key={s.id}
            s={s}
            discipline={discipline}
            template={template}
            draft={draft[s.id]}
            set={(patch) => setDraft((d) => ({ ...d, [s.id]: { ...d[s.id], ...patch, touched: true } }))}
            tags={tags}
            drills={drills}
            locked={!data.canEdit || (!!ev?.locked && !isAdmin)}
            ev={ev}
            canRequest={user.role === 'coach' && data.canEdit && navigator.onLine !== false}
            onRequest={() => setRequesting({ ev, s })}
          />
        )
      })}

      {requesting && <EditRequestModal {...requesting} discipline={discipline} onClose={() => setRequesting(null)} onDone={onSaved} />}

      {data.canEdit && <div style={{ position: 'sticky', bottom: 16, zIndex: 5, display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn primary" style={{ padding: '14px 22px', boxShadow: '0 12px 40px -8px rgba(200,255,46,.7)' }} disabled={saving || !toSave.length} onClick={save}>
          <Save size={17} /> {saving ? 'Saving…' : toSave.length ? `Save ${toSave.length} evaluation${toSave.length === 1 ? '' : 's'}` : 'No changes'}
        </button>
      </div>}
    </div>
  )
}

/** Offline writes waiting on this device, kept in sync with the queue. */
function useQueued() {
  const [items, setItems] = useState([])
  useEffect(() => {
    const load = () => queued().then(setItems).catch(() => {})
    load()
    window.addEventListener('offline:queue', load)
    return () => window.removeEventListener('offline:queue', load)
  }, [])
  return items
}

export default function SessionScreen() {
  const { id } = useParams()
  const { data: raw, error, loading, reload } = useApi(`/sessions/${id}`)
  const items = useQueued()
  const data = useMemo(() => raw && overlaySession(raw, items), [raw, items])
  if (loading && !data) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  return <SessionView key={id} data={data} reload={reload} />
}

/** §10.4: a coach asks an Admin to unlock an evaluation that is past the edit window. */
function EditRequestModal({ ev, s, discipline, onClose, onDone }) {
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/edit-requests', { method: 'POST', body: { evaluationId: ev.id, reason } })
      toast('Edit request sent to the Admin')
      onDone()
      onClose()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={`Request edit · ${s.name}`} onClose={onClose} width={480}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="small muted">
          This {discipline} evaluation is locked. Tell the Admin what needs changing. If approved, you can edit it once within the next day.
        </div>
        <textarea className="input" autoFocus required minLength={5} maxLength={500} placeholder="e.g. Rated Footwork 2 instead of 4 by mistake" value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy || reason.trim().length < 5}>
            <Send size={15} /> {busy ? 'Sending…' : 'Send request'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function SessionView({ data, reload }) {
  // Jump straight to scoring if attendance is already complete.
  const [tab, setTab] = useState(() =>
    data.students.length && data.students.every((s) => s.attendance) ? data.session.disciplines[0] : 'attendance',
  )
  const [version, setVersion] = useState(0)
  const s = data.session
  const after = async (next) => {
    await reload(true)
    setVersion((v) => v + 1)
    if (next) setTab(next)
  }

  return (
    <>
      <Link to="/" className="btn ghost sm" style={{ marginLeft: -10, marginBottom: 10 }}>
        <ChevronLeft size={16} /> Back
      </Link>
      <div className="hero mb" style={{ padding: 22 }}>
        <div className="row between wrap">
          <div>
            <div className="eyebrow">{fmtDay(s.date)} · {s.age_group}</div>
            <div className="display" style={{ fontSize: 'clamp(34px, 5vw, 52px)', marginTop: 4 }}>{s.batch_name}</div>
            <div className="row wrap small muted" style={{ gap: 14, marginTop: 8 }}>
              <span className="row" style={{ gap: 5 }}><Clock size={14} /> {fmtTime(s.start_time)} – {fmtTime(s.end_time)}</span>
              <span className="row" style={{ gap: 5 }}><MapPin size={14} /> {s.venue}</span>
              {s.coach_name && <span>Coach {s.coach_name}</span>}
            </div>
          </div>
          <div className="seg" role="tablist" aria-label="Session steps">
            <button role="tab" aria-selected={tab === 'attendance'} className={tab === 'attendance' ? 'on' : ''} onClick={() => setTab('attendance')}>
              1 · Attendance
            </button>
            {s.disciplines.map((d, i) => (
              <button key={d} role="tab" aria-selected={tab === d} className={tab === d ? 'on' : ''} onClick={() => setTab(d)}>
                {i + 2} · {CATS[d].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!data.canEdit && <div className="alert small mb">You’re viewing this session read-only.</div>}
      {data._cachedAt && (
        <div className="alert small mb">
          <CloudOff size={16} /> No connection. Showing this session as saved at {new Date(data._cachedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. You can keep marking; changes sync later.
        </div>
      )}

      {tab === 'attendance' ? (
        <Attendance key={`a${version}`} data={data} onSaved={() => after(s.disciplines[0])} onLive={() => reload(true)} />
      ) : (
        <Evaluation key={`${tab}${version}`} data={data} discipline={tab} onSaved={() => after()} />
      )}
    </>
  )
}
