import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Plus } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { CATS, DISCIPLINES, addDaysStr, cap, fmtDate, fmtTime, todayStr } from '../lib/format.js'
import { Empty, ErrorBox, Modal, PageHead, Spinner } from '../components/ui.jsx'

const CAN_CREATE = ['coach', 'admin', 'super_admin']
const CAN_OPEN = ['coach', 'admin', 'manager', 'super_admin']

function NewSession({ onClose, onCreated }) {
  const toast = useToast()
  const { data } = useApi('/batches')
  const [form, setForm] = useState({ batchId: '', date: todayStr(), disciplines: ['batting', 'fielding'] })
  const [busy, setBusy] = useState(false)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const { id } = await api('/sessions', { method: 'POST', body: form })
      toast('Session scheduled')
      onCreated(id)
    } catch (err) {
      toast(err.message, 'err')
      setBusy(false)
    }
  }

  return (
    <Modal title="New session" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="ns-batch">Batch</label>
          <select id="ns-batch" className="input" required value={form.batchId} onChange={(e) => set({ batchId: e.target.value })}>
            <option value="">Choose a batch…</option>
            {data?.batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {b.venue} · {b.start_time}
              </option>
            ))}
          </select>
        </div>
        <div className="grid g-3" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="ns-date">Date</label>
            <input id="ns-date" type="date" className="input" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ns-start">Start</label>
            <input id="ns-start" type="time" className="input" value={form.start_time ?? ''} onChange={(e) => set({ start_time: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ns-end">End</label>
            <input id="ns-end" type="time" className="input" value={form.end_time ?? ''} onChange={(e) => set({ end_time: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <span className="label">Disciplines</span>
          <div className="row wrap">
            {DISCIPLINES.map((d) => {
              const on = form.disciplines.includes(d)
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  className="chip-toggle"
                  style={on ? { borderStyle: 'solid', borderColor: CATS[d].hex, color: CATS[d].hex, background: `${CATS[d].hex}1f` } : undefined}
                  onClick={() => set({ disciplines: on ? form.disciplines.filter((x) => x !== d) : [...form.disciplines, d] })}
                >
                  {CATS[d].label}
                </button>
              )
            })}
          </div>
        </div>
        <div className="tiny muted">Leave times blank to use the batch’s usual slot.</div>
        <button className="btn primary" disabled={busy || !form.batchId || !form.disciplines.length}>
          <Plus size={16} /> Schedule session
        </button>
      </form>
    </Modal>
  )
}

export default function Schedule() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [weekStart, setWeekStart] = useState(() => {
    const t = todayStr()
    const dow = (new Date(`${t}T12:00:00`).getDay() + 6) % 7
    return addDaysStr(t, -dow)
  })
  const [creating, setCreating] = useState(false)
  const weekEnd = addDaysStr(weekStart, 6)
  const { data, error, loading, reload } = useApi(`/sessions?from=${weekStart}&to=${weekEnd}`)

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysStr(weekStart, i)), [weekStart])
  const today = todayStr()
  const canOpen = CAN_OPEN.includes(user.role)

  return (
    <>
      <PageHead eyebrow="Practice calendar" title={user.role === 'student' || user.role === 'parent' ? 'Schedule' : 'Sessions'}>
        <div className="row">
          <button className="btn icon" onClick={() => setWeekStart(addDaysStr(weekStart, -7))} aria-label="Previous week">
            <ChevronLeft size={18} />
          </button>
          <button className="btn sm" onClick={() => setWeekStart(addDaysStr(today, -((new Date(`${today}T12:00:00`).getDay() + 6) % 7)))}>
            This week
          </button>
          <button className="btn icon" onClick={() => setWeekStart(addDaysStr(weekStart, 7))} aria-label="Next week">
            <ChevronRight size={18} />
          </button>
        </div>
        {CAN_CREATE.includes(user.role) && (
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Plus size={16} /> New session
          </button>
        )}
      </PageHead>

      <div className="eyebrow mb">
        {fmtDate(weekStart, { day: 'numeric', month: 'long' })} – {fmtDate(weekEnd, { day: 'numeric', month: 'long', year: 'numeric' })}
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : data.sessions.length === 0 ? (
        <div className="card">
          <Empty icon={CalendarDays} title="No sessions this week" />
        </div>
      ) : (
        <div className="stack" style={{ gap: 20 }}>
          {days.map((d) => {
            const list = data.sessions.filter((s) => s.date === d)
            if (!list.length) return null
            return (
              <div key={d}>
                <div className="row" style={{ marginBottom: 10 }}>
                  <div className="display" style={{ fontSize: 22, color: d === today ? 'var(--lime)' : undefined }}>
                    {d === today ? 'Today' : fmtDate(d, { weekday: 'long' })}
                  </div>
                  <span className="muted small">{fmtDate(d, { day: 'numeric', month: 'short' })}</span>
                </div>
                <div className="grid g-3">
                  {list.map((s) => {
                    const Tag = canOpen ? Link : 'div'
                    const past = s.date < today
                    return (
                      <Tag key={s.id} to={canOpen ? `/sessions/${s.id}` : undefined} className={`card ${canOpen ? 'hover' : ''}`} style={{ opacity: past ? 0.8 : 1 }}>
                        <div className="row between">
                          <b className="display" style={{ fontSize: 22 }}>{s.batch_name}</b>
                          {past ? (
                            <span className={`pill ${s.marked_count ? 'lime' : 'amber'}`}>{s.marked_count ? `${s.present_count} attended` : 'Unmarked'}</span>
                          ) : (
                            <span className="pill cyan">Upcoming</span>
                          )}
                        </div>
                        <div className="row wrap small muted" style={{ gap: 12, marginTop: 8 }}>
                          <span className="row" style={{ gap: 5 }}><Clock size={14} />{fmtTime(s.start_time)}</span>
                          <span className="row" style={{ gap: 5 }}><MapPin size={14} />{s.venue}</span>
                        </div>
                        <div className="row wrap" style={{ gap: 6, marginTop: 12 }}>
                          {s.disciplines.map((x) => (
                            <span key={x} className="pill" style={{ color: CATS[x].hex, borderColor: `${CATS[x].hex}55` }}>{cap(x)}</span>
                          ))}
                          {canOpen && s.evaluation_count > 0 && <span className="pill">{s.evaluation_count} evals</span>}
                        </div>
                      </Tag>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {creating && <NewSession onClose={() => setCreating(false)} onCreated={(id) => nav(`/sessions/${id}`)} />}
    </>
  )
}
