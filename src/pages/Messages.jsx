import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Ban, Check, Clock3, EyeOff, Lock, LockOpen, MessageSquarePlus, MessagesSquare, Send, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { useT } from '../lib/i18n.jsx'
import { ago, fmtDate } from '../lib/format.js'
import { Avatar, Empty, ErrorBox, Modal, PageHead, Seg, Spinner } from '../components/ui.jsx'
import { MicButton } from '../components/Voice.jsx'

const ADMINS = ['admin', 'super_admin']
const time = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

function NewThread({ onClose, onCreated }) {
  const { user } = useAuth()
  const { t } = useT()
  const toast = useToast()
  const { data } = useApi('/messages/contacts')
  const [studentId, setStudentId] = useState('')
  const [parentUserId, setParentUserId] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const contacts = data?.contacts ?? []
  const picked = contacts.find((c) => String(c.id) === String(studentId)) ?? (contacts.length === 1 ? contacts[0] : null)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api('/messages/threads', { method: 'POST', body: { studentId: picked.id, parentUserId: parentUserId || undefined, subject, body } })
      toast(r.status === 'held' ? t('Sent for review: an admin checks messages with contact details first') : t('Message sent'))
      onCreated(r.id)
    } catch (err) {
      toast(err.message, 'err')
      setBusy(false)
    }
  }

  return (
    <Modal title={t('New message')} onClose={onClose} width={520}>
      {!data ? (
        <Spinner />
      ) : (
        <form className="stack" onSubmit={submit}>
          {contacts.length > 1 && (
            <div className="field">
              <label htmlFor="nt-st">{user.role === 'parent' ? t('About') : t('Player')}</label>
              <select id="nt-st" className="input" value={studentId} onChange={(e) => { setStudentId(e.target.value); setParentUserId('') }} required>
                <option value="">{t('Choose…')}</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.batch_name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {picked && user.role === 'parent' && (
            <div className="small muted">
              {t('To')}: <b>{picked.coaches.join(', ') || t('no coach assigned yet')}</b>
            </div>
          )}
          {picked && user.role === 'coach' && picked.parents?.length > 1 && (
            <div className="field">
              <label htmlFor="nt-p">{t('Parent')}</label>
              <select id="nt-p" className="input" value={parentUserId} onChange={(e) => setParentUserId(e.target.value)}>
                {picked.parents.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          )}
          {picked && user.role === 'coach' && picked.parents?.length === 1 && (
            <div className="small muted">
              {t('To')}: <b>{picked.parents[0].name}</b>
            </div>
          )}
          <div className="field">
            <label htmlFor="nt-sub">{t('Subject')}</label>
            <input id="nt-sub" className="input" maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="nt-body">{t('Message')}</label>
            <textarea id="nt-body" className="input" rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} required />
          </div>
          <p className="tiny faint" style={{ margin: 0 }}>
            <ShieldCheck size={12} style={{ verticalAlign: -2 }} /> {t('Messages are kept on record and may be reviewed by the academy. Messages with phone numbers, emails or links are checked by an admin before delivery.')}
          </p>
          <button className="btn primary" disabled={busy || !picked}>
            <Send size={15} /> {t('Send')}
          </button>
        </form>
      )}
    </Modal>
  )
}

function Bubble({ m, mine, admin }) {
  const { t } = useT()
  return (
    <div className={`msg ${mine ? 'mine' : ''} ${m.status}`}>
      {!mine && (
        <div className="tiny muted" style={{ marginBottom: 3 }}>
          {m.sender_name}
          {m.sender_role !== 'parent' && ` · ${t(m.sender_role === 'coach' ? 'Coach' : 'Admin')}`}
        </div>
      )}
      <div className="msg-body">{m.body}</div>
      <div className="msg-meta">
        {m.status === 'held' && (
          <span className="pill amber tiny">
            <Clock3 size={11} /> {mine ? t('Waiting for review') : t('Held')}
            {admin && m.flag_reason && ` · ${t(m.flag_reason)}`}
          </span>
        )}
        {m.status === 'hidden' && (
          <span className="pill red tiny">
            <EyeOff size={11} /> {t('Hidden')}
            {m.moderation_note && ` · ${m.moderation_note}`}
          </span>
        )}
        <span>{time(m.created_at)}</span>
      </div>
    </div>
  )
}

function Conversation({ id, onBack, onChanged }) {
  const { user } = useAuth()
  const { t } = useT()
  const toast = useToast()
  const { data, error, reload } = useApi(`/messages/threads/${id}`)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  const admin = ADMINS.includes(user.role)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [data?.messages?.length])
  useEffect(() => {
    if (data) onChanged?.()
    // Only after loading a thread (marks it read).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.thread?.id])

  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Spinner />
  const th = data.thread

  async function send(e) {
    e.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    try {
      const r = await api(`/messages/threads/${id}/messages`, { method: 'POST', body: { body } })
      if (r.status === 'held') toast(t('Sent for review: an admin checks messages with contact details first'))
      setBody('')
      await reload(true)
      onChanged?.()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  async function setStatus(status) {
    try {
      await api(`/messages/threads/${id}/status`, { method: 'POST', body: { status } })
      reload(true)
      onChanged?.()
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  return (
    <div className="convo">
      <div className="convo-head">
        <button className="btn ghost icon only-mobile" onClick={onBack} aria-label={t('Back')}>
          <ArrowLeft size={18} />
        </button>
        <Avatar name={th.student_name} size={40} />
        <div className="grow" style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800 }} className="ellipsis">{th.subject}</div>
          <div className="tiny muted ellipsis">
            {t('About')} {th.student_name} · {th.parent_name} ↔ {th.coaches.join(', ') || t('no coach')}
          </div>
        </div>
        {th.status === 'closed' ? (
          <button className="btn ghost sm" onClick={() => setStatus('open')}>
            <LockOpen size={14} /> {t('Reopen')}
          </button>
        ) : (
          <button className="btn ghost sm" onClick={() => setStatus('closed')} title={t('Mark as resolved')}>
            <Lock size={14} /> {t('Close')}
          </button>
        )}
      </div>
      <div className="convo-body">
        {data.messages.map((m, i) => {
          // A date line wherever the day changes.
          const day = m.created_at.slice(0, 10)
          const sep = i === 0 || data.messages[i - 1].created_at.slice(0, 10) !== day
          return (
            <div key={m.id}>
              {sep && <div className="day-sep">{fmtDate(day, { weekday: 'short', day: 'numeric', month: 'short' })}</div>}
              <Bubble m={m} mine={m.sender_id === user.id} admin={admin} />
            </div>
          )
        })}
        <div ref={end} />
      </div>
      {th.status === 'closed' ? (
        <div className="convo-closed tiny muted">
          <Lock size={13} /> {t('This conversation is closed. Reopen it to reply.')}
        </div>
      ) : (
        <form className="composer" onSubmit={send}>
          <textarea
            className="input"
            rows={1}
            maxLength={2000}
            placeholder={t('Write a message…')}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) send(e)
            }}
          />
          <MicButton value={body} onChange={setBody} size={17} />
          <button className="btn primary icon" disabled={busy || !body.trim()} aria-label={t('Send')}>
            <Send size={17} />
          </button>
        </form>
      )}
    </div>
  )
}

/** Admins release or hide messages the filter held back (FR-G09 "moderated"). */
function ReviewQueue({ onChanged }) {
  const { t } = useT()
  const toast = useToast()
  const { data, reload } = useApi('/messages/held')
  const [hiding, setHiding] = useState(null)
  const [note, setNote] = useState('')

  async function moderate(m, action) {
    try {
      await api(`/messages/${m.id}/moderate`, { method: 'POST', body: { action, note: action === 'hide' ? note : undefined } })
      toast(action === 'release' ? t('Delivered') : t('Hidden. The sender was told why.'))
      setHiding(null)
      setNote('')
      reload(true)
      onChanged?.()
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  if (!data) return <Spinner />
  if (!data.messages.length)
    return (
      <div className="card">
        <Empty icon={ShieldCheck} title={t('Nothing to review')}>
          {t('Messages with phone numbers, emails, links or blocked words wait here before delivery.')}
        </Empty>
      </div>
    )
  return (
    <div className="stack" style={{ gap: 10 }}>
      {data.messages.map((m) => (
        <div key={m.id} className="card" style={{ padding: 16 }}>
          <div className="row between wrap" style={{ gap: 8 }}>
            <div className="small">
              <b>{m.sender_name}</b> <span className="muted">({t(m.sender_role === 'parent' ? 'Parent' : 'Coach')})</span> · {t('about')} {m.student_name} · “{m.subject}”
            </div>
            <span className="pill amber tiny">{t(m.flag_reason)}</span>
          </div>
          <div className="msg-quote">{m.body}</div>
          <div className="row between wrap">
            <span className="tiny muted">{ago(m.created_at)}</span>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn primary sm" onClick={() => moderate(m, 'release')}>
                <Check size={14} /> {t('Deliver')}
              </button>
              <button className="btn ghost sm" onClick={() => setHiding(m)}>
                <Ban size={14} /> {t('Hide')}
              </button>
            </div>
          </div>
        </div>
      ))}
      {hiding && (
        <Modal title={t('Hide message')} onClose={() => setHiding(null)} width={440}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); moderate(hiding, 'hide') }}>
            <div className="field">
              <label htmlFor="hide-note">{t('Reason (sent to the sender)')}</label>
              <input id="hide-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('e.g. Please arrange fees with the front office')} required />
            </div>
            <button className="btn danger">{t('Hide message')}</button>
          </form>
        </Modal>
      )}
    </div>
  )
}

export default function Messages() {
  const { user } = useAuth()
  const { t } = useT()
  const [params, setParams] = useSearchParams()
  const active = params.get('t')
  const [tab, setTab] = useState('threads')
  const [status, setStatus] = useState('open')
  const [creating, setCreating] = useState(false)
  const { data, error, loading, reload } = useApi(`/messages/threads${status === 'all' ? '' : `?status=${status}`}`)
  const { data: counts, reload: reloadCounts } = useApi('/messages/unread')
  const admin = ADMINS.includes(user.role)
  const open = (id) => setParams(id ? { t: String(id) } : {})
  const changed = () => {
    reload(true)
    reloadCounts(true)
    window.dispatchEvent(new Event('messages:changed'))
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <PageHead eyebrow={t('Parents ↔ coaches')} title={t('Messages')}>
        {admin && (
          <Seg
            label={t('View')}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'threads', label: t('Conversations') },
              { value: 'review', label: <>{t('Review')} {counts?.held > 0 && <span className="count">{counts.held}</span>}</> },
            ]}
          />
        )}
        {['parent', 'coach'].includes(user.role) && (
          <button className="btn primary" onClick={() => setCreating(true)}>
            <MessageSquarePlus size={16} /> {t('New message')}
          </button>
        )}
      </PageHead>

      {tab === 'review' && admin ? (
        <ReviewQueue onChanged={changed} />
      ) : (
        <div className={`inbox ${active ? 'has-active' : ''}`}>
          <div className="inbox-list card" style={{ padding: 8 }}>
            <div style={{ padding: 6 }}>
              <Seg
                label={t('Status')}
                value={status}
                onChange={setStatus}
                options={[
                  { value: 'open', label: t('Open') },
                  { value: 'closed', label: t('Closed') },
                  { value: 'all', label: t('All') },
                ]}
              />
            </div>
            {error ? (
              <ErrorBox error={error} onRetry={reload} />
            ) : loading && !data ? (
              <Spinner />
            ) : !data.threads.length ? (
              <Empty icon={MessagesSquare} title={t('No conversations')}>
                {user.role === 'parent' ? t('Ask your child’s coach a question with New message.') : t('Conversations with parents appear here.')}
              </Empty>
            ) : (
              data.threads.map((th) => (
                <button key={th.id} className={`thread ${String(th.id) === active ? 'on' : ''}`} onClick={() => open(th.id)}>
                  <Avatar name={th.student_name} size={38} />
                  <div className="grow" style={{ minWidth: 0, textAlign: 'left' }}>
                    <div className="row between" style={{ gap: 6 }}>
                      <b className="small ellipsis">{th.subject}</b>
                      <span className="tiny faint" style={{ flex: 'none' }}>{ago(th.last_message_at)}</span>
                    </div>
                    <div className="tiny muted ellipsis">
                      {th.student_name} · {user.role === 'parent' ? th.coaches.join(', ') : th.parent_name}
                    </div>
                    {th.last && (
                      <div className={`tiny ellipsis ${th.unread ? '' : 'faint'}`} style={{ marginTop: 2 }}>
                        {th.last.sender_id === user.id ? `${t('You')}: ` : ''}
                        {th.last.body}
                      </div>
                    )}
                  </div>
                  {th.unread > 0 && <span className="count">{th.unread}</span>}
                  {admin && th.held > 0 && <span className="pill amber tiny">{th.held}</span>}
                  {th.status === 'closed' && <Lock size={13} color="var(--faint)" />}
                </button>
              ))
            )}
          </div>
          <div className="inbox-view card" style={{ padding: 0 }}>
            {active ? (
              <Conversation key={active} id={active} onBack={() => open(null)} onChanged={changed} />
            ) : (
              <Empty icon={MessagesSquare} title={t('Pick a conversation')}>
                {t('Messages are kept on record and may be reviewed by the academy.')}
              </Empty>
            )}
          </div>
        </div>
      )}

      {creating && (
        <NewThread
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false)
            setStatus('open')
            changed()
            open(id)
          }}
        />
      )}
    </div>
  )
}
