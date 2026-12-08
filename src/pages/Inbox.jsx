import { useEffect } from 'react'
import { Bell, CalendarOff, CalendarX, CheckCheck, ClipboardCheck, FileText, Gavel, Megaphone, MessageSquare, MessagesSquare, PencilLine, ScanFace, ShieldOff, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { ROLE_LABEL, ago, cap } from '../lib/format.js'
import { Avatar, Empty, ErrorBox, PageHead, Spinner } from '../components/ui.jsx'

const ICONS = {
  feedback: MessageSquare,
  absence: CalendarX,
  report: FileText,
  reminder: ClipboardCheck,
  announcement: Megaphone,
  leave: CalendarOff,
  checkin: ScanFace,
  attendance_alert: TriangleAlert,
  biometric: ShieldOff,
  edit_request: PencilLine,
  message: MessagesSquare,
  moderation: Gavel,
}
// Where tapping a notification of this type should go.
const LINKS = { message: '/messages', moderation: '/', edit_request: '/' }
const COLORS = {
  feedback: 'var(--cyan)',
  absence: 'var(--red)',
  report: 'var(--amber)',
  reminder: 'var(--lime)',
  announcement: 'var(--violet)',
  leave: 'var(--cyan)',
  checkin: 'var(--lime)',
  attendance_alert: 'var(--red)',
  biometric: 'var(--amber)',
  edit_request: 'var(--violet)',
  message: 'var(--cyan)',
  moderation: 'var(--amber)',
}

export function Notifications() {
  const { data, error, loading, reload } = useApi('/notifications')

  // Mark as read once viewed.
  useEffect(() => {
    if (data?.unread) api('/notifications/read', { method: 'POST' }).catch(() => {})
  }, [data])

  return (
    <>
      <PageHead eyebrow={data?.unread ? `${data.unread} new` : 'All caught up'} title="Inbox" />
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : data.notifications.length ? (
        <div className="card" style={{ padding: 10 }}>
          {data.notifications.map((n) => {
            const Icon = ICONS[n.type] ?? Bell
            return (
              <div key={n.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                <div style={{ width: 38, height: 38, borderRadius: 12, display: 'grid', placeItems: 'center', flex: 'none', background: 'var(--card)', border: '1px solid var(--line)', color: COLORS[n.type] ?? 'var(--lime)' }}>
                  <Icon size={18} />
                </div>
                <div className="grow">
                  <div style={{ fontWeight: n.read ? 500 : 700 }}>{LINKS[n.type] === '/messages' ? <Link to="/messages" style={{ color: 'inherit' }}>{n.message}</Link> : n.message}</div>
                  <div className="tiny muted">
                    {cap(n.type)} · {ago(n.created_at)}
                  </div>
                </div>
                {!n.read && <span style={{ width: 9, height: 9, borderRadius: 9, background: 'var(--lime)', marginTop: 6, boxShadow: '0 0 10px var(--lime)' }} />}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="card">
          <Empty icon={CheckCheck} title="No notifications yet" />
        </div>
      )}
    </>
  )
}

const ACTION_COLOR = { create: 'lime', update: 'cyan', transfer: 'violet', post_lock_edit: 'red', delete: 'red', status: 'amber', give: 'lime' }

export function AuditLog() {
  const { data, error, loading, reload } = useApi('/audit')
  return (
    <>
      <PageHead eyebrow="Every change, recorded" title="Audit log" />
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : data.entries.length ? (
        <div className="card pad-0">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>What</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="small muted" style={{ whiteSpace: 'nowrap' }} title={e.created_at}>{ago(e.created_at)}</td>
                    <td>
                      <div className="row">
                        <Avatar name={e.user_name ?? '?'} size={28} />
                        <div>
                          <div className="small" style={{ fontWeight: 600 }}>{e.user_name ?? 'System'}</div>
                          <div className="tiny muted">{ROLE_LABEL[e.user_role] ?? ''}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`pill ${ACTION_COLOR[e.action] ?? ''}`}>{e.action.replace(/_/g, ' ')}</span>{' '}
                      <span className="small">{cap(e.entity)}{e.entity_id ? ` #${e.entity_id}` : ''}</span>
                    </td>
                    <td className="tiny muted" style={{ maxWidth: 420, wordBreak: 'break-word', fontFamily: 'ui-monospace, monospace' }}>
                      {e.old_value && <div>− {e.old_value.slice(0, 160)}</div>}
                      {e.new_value && <div style={{ color: 'var(--text)' }}>+ {e.new_value.slice(0, 160)}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <Empty icon={FileText} title="No changes recorded yet" />
        </div>
      )}
    </>
  )
}
