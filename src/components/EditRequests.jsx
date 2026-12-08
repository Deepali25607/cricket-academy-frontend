import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, PencilLine, X } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { ago, cap, fmtDate } from '../lib/format.js'
import { Avatar, Empty } from './ui.jsx'

/** §10.4: Admins approve or decline coaches' requests to change a locked evaluation. */
export default function EditRequests({ showEmpty }) {
  const toast = useToast()
  const { data, reload } = useApi('/edit-requests?status=pending')
  const [busy, setBusy] = useState(null)
  const list = data?.requests ?? []

  async function decide(r, approve) {
    setBusy(r.id)
    try {
      await api(`/edit-requests/${r.id}/decision`, { method: 'POST', body: { approve } })
      toast(approve ? `Unlocked for ${r.requested_by_name.split(' ')[0]} for the next 24 hours` : 'Request declined')
      reload(true)
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(null)
    }
  }

  if (!list.length && !showEmpty) return null
  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <PencilLine size={18} color="var(--violet)" /> Evaluation edit requests
        </h3>
        {list.length > 0 && <span className="pill amber">{list.length}</span>}
      </div>
      {list.length ? (
        <div className="stack" style={{ gap: 8 }}>
          {list.map((r) => (
            <div key={r.id} className="list-item" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <Avatar name={r.requested_by_name} size={34} />
              <div className="grow" style={{ minWidth: 200 }}>
                <div className="small">
                  <b>{r.requested_by_name}</b> · {cap(r.discipline)} for <Link to={`/sessions/${r.session_id}`}>{r.student_name}</Link>
                </div>
                <div className="tiny muted">
                  {r.batch_name} · session {fmtDate(r.session_date)} · scored {Math.round(r.score)}% · asked {ago(r.created_at)}
                </div>
                <div className="small" style={{ marginTop: 6, padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>“{r.reason}”</div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn primary sm" disabled={busy === r.id} onClick={() => decide(r, true)}>
                  <Check size={14} /> Unlock
                </button>
                <button className="btn ghost sm" disabled={busy === r.id} onClick={() => decide(r, false)}>
                  <X size={14} /> Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty title="No edit requests">Coaches can ask to change an evaluation after the 48-hour lock.</Empty>
      )}
    </div>
  )
}
