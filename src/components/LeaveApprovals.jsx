import { useState } from 'react'
import { CalendarOff, Check, X } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { ago, fmtDate } from '../lib/format.js'
import { Avatar, Empty } from './ui.jsx'

/** Pending leave requests for the coach's batches (or all, for admins). Hidden when there are none. */
export default function LeaveApprovals({ showEmpty = false }) {
  const toast = useToast()
  const { data, reload } = useApi('/leave?status=pending')
  const [busy, setBusy] = useState(null)
  const list = data?.requests ?? []
  if (!list.length && !(showEmpty && data)) return null

  async function decide(r, approve) {
    setBusy(r.id)
    try {
      const res = await api(`/leave/${r.id}/decision`, { method: 'POST', body: { approve } })
      toast(
        approve
          ? `Leave approved for ${r.student_name.split(' ')[0]}${res.sessionsMarked ? ` · ${res.sessionsMarked} session${res.sessionsMarked > 1 ? 's' : ''} marked` : ''}`
          : 'Leave declined. The parent has been told.',
      )
      reload(true)
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="card fade-in">
      <div className="card-head">
        <h3>
          <CalendarOff size={18} color="var(--cyan)" /> Leave requests <span className="pill cyan">{list.length}</span>
        </h3>
      </div>
      {!list.length && <Empty icon={CalendarOff} title="No leave requests waiting" />}
      <div className="stack" style={{ gap: 4 }}>
        {list.map((r) => (
          <div key={r.id} className="list-item" style={{ flexWrap: 'wrap' }}>
            <Avatar name={r.student_name} size={38} />
            <div className="grow" style={{ minWidth: 160 }}>
              <b>{r.student_name}</b>
              <div className="tiny muted">
                {fmtDate(r.from_date, { weekday: 'short', day: 'numeric', month: 'short' })}
                {r.to_date !== r.from_date && ` – ${fmtDate(r.to_date, { weekday: 'short', day: 'numeric', month: 'short' })}`} · {r.batch_name}
              </div>
              <div className="small" style={{ marginTop: 2 }}>
                “{r.reason}” <span className="tiny faint">· {r.requested_by_name}, {ago(r.created_at)}</span>
              </div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm" disabled={busy === r.id} onClick={() => decide(r, false)} aria-label={`Decline leave for ${r.student_name}`}>
                <X size={15} />
              </button>
              <button className="btn primary sm" disabled={busy === r.id} onClick={() => decide(r, true)}>
                <Check size={15} /> Approve
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
