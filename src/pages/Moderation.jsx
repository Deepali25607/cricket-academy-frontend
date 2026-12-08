import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCheck, CornerUpLeft, Gavel, History, Scale, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { useT } from '../lib/i18n.jsx'
import { ago, cap, fmtDate, tone } from '../lib/format.js'
import { Avatar, Empty, ErrorBox, Modal, PageHead, Seg, Spinner } from '../components/ui.jsx'
import { VoiceTextarea } from '../components/Voice.jsx'

const RATE_COLORS = { 1: '#ff4d6d', 2: '#ff8a4c', 3: '#ffb020', 4: '#9be22d', 5: '#c8ff2e' }
const STATUS_PILL = { approved: ['lime', 'Approved'], adjusted: ['amber', 'Adjusted'], returned: ['violet', 'Sent back'] }
const DISC_COLOR = { batting: 'var(--bat)', bowling: 'var(--bowl)', fielding: 'var(--field)' }

function Rate({ value, onChange, label, original }) {
  return (
    <div className="rate" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          className={`${value === n ? 'on' : ''} ${original === n && value !== n ? 'was' : ''}`}
          style={{ '--rc': RATE_COLORS[n] }}
          onClick={() => onChange(n)}
          title={original === n && value !== n ? 'Coach’s original rating' : undefined}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

const scoreOf = (params, ratings) => {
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

/** One evaluation: see the ratings, then approve, adjust or send back to the coach. */
function ReviewModal({ id, onClose, onDone }) {
  const { t } = useT()
  const toast = useToast()
  const { data, error } = useApi(`/moderation/evaluations/${id}`)
  const [edits, setEdits] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const e = data?.evaluation
  const original = useMemo(() => Object.fromEntries((e?.ratings ?? []).map((r) => [r.param_id, r.rating])), [e])
  const ratings = edits ?? original
  const changed = e && e.params.some((p) => (ratings[p.id] ?? null) !== (original[p.id] ?? null))
  const preview = e ? scoreOf(e.params, ratings) : null

  async function act(action) {
    setBusy(true)
    try {
      const r = await api(`/moderation/evaluations/${id}`, { method: 'POST', body: { action, note, ratings: action === 'adjust' ? ratings : undefined } })
      toast(action === 'approve' ? t('Approved') : action === 'adjust' ? `${t('Adjusted to')} ${Math.round(r.score)}%` : t('Sent back to the coach'))
      onDone()
    } catch (err) {
      toast(err.message, 'err')
      setBusy(false)
    }
  }

  return (
    <Modal title={t('Review rating')} onClose={onClose} width={640}>
      {error ? (
        <ErrorBox error={error} />
      ) : !e ? (
        <Spinner />
      ) : (
        <div className="stack" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 12 }}>
            <Avatar name={e.student_name} size={44} />
            <div className="grow">
              <div style={{ fontWeight: 800 }}>
                <Link to={`/players/${e.student_id}`}>{e.student_name}</Link> · <span style={{ color: DISC_COLOR[e.discipline] }}>{cap(e.discipline)}</span>
              </div>
              <div className="tiny muted">
                {e.batch_name} · {fmtDate(e.session_date)} · {t('rated by')} <b>{e.coach_name}</b>
                {e.assessment_type === 'formal' && ` · ${t('Formal assessment')}`}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="num" style={{ fontSize: 28, color: tone(preview) }}>
                {preview == null ? '—' : Math.round(preview)}
                <span style={{ fontSize: 14, opacity: 0.7 }}>%</span>
              </div>
              {changed && <div className="tiny faint">{t('was')} {Math.round(e.score)}%</div>}
            </div>
          </div>

          {e.peers && (
            <div className={`alert small ${Math.abs(e.peers.gap) >= 10 ? '' : 'ok'}`}>
              <Scale size={16} color="var(--cyan)" />
              <span>
                {t('Other coaches averaged')} <b>{Math.round(e.peers.mean)}%</b> {t('for this player')} ({e.peers.n} {t('ratings')}).{' '}
                {t('This one is')} <b style={{ color: e.peers.gap > 0 ? 'var(--amber)' : 'var(--cyan)' }}>{e.peers.gap > 0 ? '+' : ''}{Math.round(e.peers.gap)}</b> {t('points')}.
              </span>
            </div>
          )}

          <div className="stack" style={{ gap: 8 }}>
            {e.params.map((p) => (
              <div key={p.id} className="mod-param">
                <div className="grow">
                  <div className="small" style={{ fontWeight: 700 }}>{p.name}</div>
                  {p.rubric && <div className="tiny faint">{p.rubric.split(/\n| · /)[(ratings[p.id] ?? 3) - 1] ?? ''}</div>}
                </div>
                <Rate value={ratings[p.id] ?? null} original={original[p.id]} label={p.name} onChange={(n) => setEdits({ ...ratings, [p.id]: n })} />
              </div>
            ))}
          </div>

          {(e.comments || e.strengths.length > 0 || e.weaknesses.length > 0) && (
            <div className="small muted">
              {e.comments && <div>“{e.comments}”</div>}
              {e.strengths.length > 0 && <div>👍 {e.strengths.join(', ')}</div>}
              {e.weaknesses.length > 0 && <div>🎯 {e.weaknesses.join(', ')}</div>}
            </div>
          )}

          <div className="field">
            <label htmlFor="mod-note">{t('Note to the coach')}</label>
            <VoiceTextarea id="mod-note" rows={2} placeholder={t('e.g. Footwork looked like a 3 on the video')} value={note} onChange={setNote} />
          </div>

          {e.own ? (
            <div className="alert small">{t('This is your own rating, so someone else reviews it.')}</div>
          ) : (
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn primary" disabled={busy || changed} onClick={() => act('approve')} title={changed ? t('Undo your changes to approve as rated') : undefined}>
                <CheckCheck size={16} /> {t('Approve')}
              </button>
              <button className="btn" disabled={busy || !changed || note.trim().length < 5} onClick={() => act('adjust')}>
                <SlidersHorizontal size={16} /> {t('Save adjustment')}
              </button>
              <button className="btn ghost" disabled={busy || changed || note.trim().length < 5} onClick={() => act('return')}>
                <CornerUpLeft size={16} /> {t('Send back to coach')}
              </button>
            </div>
          )}
          <p className="tiny faint" style={{ margin: 0 }}>
            {t('Adjusting keeps the coach’s original ratings in the history and audit log. Sending back lets the coach fix it once.')}
          </p>

          {data.history.length > 0 && (
            <div className="stack" style={{ gap: 6 }}>
              <div className="eyebrow" style={{ fontSize: 11 }}>
                <History size={12} style={{ verticalAlign: -2 }} /> {t('History')}
              </div>
              {data.history.map((h) => (
                <div key={h.id} className="tiny muted">
                  <span className={`pill ${STATUS_PILL[h.action][0]}`} style={{ marginRight: 6 }}>{t(STATUS_PILL[h.action][1])}</span>
                  {h.reviewer_name} · {ago(h.created_at)}
                  {h.action === 'adjusted' && ` · ${Math.round(h.old_score)}% → ${Math.round(h.new_score)}%`}
                  {h.note && ` · “${h.note}”`}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

/** FR-D10: the Head Coach reviews and moderates other coaches' evaluations. */
export default function Moderation() {
  const { t } = useT()
  const [status, setStatus] = useState('pending')
  const [coach, setCoach] = useState('')
  const [discipline, setDiscipline] = useState('')
  const [days, setDays] = useState(14)
  const [open, setOpen] = useState(null)
  const q = new URLSearchParams({ status, days: String(days), ...(coach && { coachUserId: coach }), ...(discipline && { discipline }) })
  const { data, error, loading, reload } = useApi(`/moderation?${q}`)

  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHead eyebrow={t('Head Coach')} title={t('Rating review')}>
        <Seg
          label={t('Status')}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pending', label: t('To review') },
            { value: 'reviewed', label: t('Reviewed') },
            { value: 'all', label: t('All') },
          ]}
        />
      </PageHead>

      {data && (
        <div className="grid g-3 mod-stats">
          <div className="card">
            <div className="stat-label">{t('To review')}</div>
            <div className="stat-value num">{data.pendingCount}</div>
            <div className="tiny muted">{t('last')} {data.days} {t('days')}</div>
          </div>
          <div className="card">
            <div className="stat-label">{t('Stand out')}</div>
            <div className="stat-value num" style={{ color: data.flaggedCount ? 'var(--amber)' : undefined }}>{data.flaggedCount}</div>
            <div className="tiny muted">{t('far from other coaches, or extreme')}</div>
          </div>
          <div className="card">
            <div className="stat-label">{t('Coach calibration')}</div>
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
              {data.coaches.map((c) => (
                <button key={c.userId} className={`pill ${c.flag === 'lenient' ? 'amber' : c.flag === 'strict' ? 'cyan' : ''}`} onClick={() => setCoach(String(c.userId) === coach ? '' : String(c.userId))} style={{ cursor: 'pointer', outline: String(c.userId) === coach ? '2px solid var(--lime)' : 'none' }}>
                  {c.name.split(' ')[0]} {c.offset == null ? '' : `${c.offset > 0 ? '+' : ''}${c.offset}`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="row wrap" style={{ gap: 10 }}>
        <select className="input" style={{ width: 'auto' }} value={coach} onChange={(e) => setCoach(e.target.value)} aria-label={t('Coach')}>
          <option value="">{t('All coaches')}</option>
          {data?.coaches.map((c) => (
            <option key={c.userId} value={c.userId}>{c.name}</option>
          ))}
        </select>
        <select className="input" style={{ width: 'auto' }} value={discipline} onChange={(e) => setDiscipline(e.target.value)} aria-label={t('Discipline')}>
          <option value="">{t('All disciplines')}</option>
          {['batting', 'bowling', 'fielding'].map((d) => (
            <option key={d} value={d}>{t(cap(d))}</option>
          ))}
        </select>
        <select className="input" style={{ width: 'auto' }} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={t('Period')}>
          {[7, 14, 30, 60].map((d) => (
            <option key={d} value={d}>{t('Last')} {d} {t('days')}</option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Spinner />
      ) : !data.items.length ? (
        <div className="card">
          <Empty icon={Gavel} title={status === 'pending' ? t('All caught up') : t('Nothing here')}>
            {status === 'pending' ? t('Every rating in this period has been reviewed.') : t('Try a longer period or another coach.')}
          </Empty>
        </div>
      ) : (
        <div className="card" style={{ padding: 8 }}>
          {data.items.map((i) => (
            <button key={i.id} className="list-item mod-item" onClick={() => setOpen(i.id)}>
              <span className="disc-dot" style={{ background: DISC_COLOR[i.discipline] }} />
              <div className="grow" style={{ textAlign: 'left', minWidth: 0 }}>
                <div className="small">
                  <b>{i.student_name}</b> · {t(cap(i.discipline))} · <span className="muted">{i.coach_name}</span>
                </div>
                <div className="tiny muted">
                  {i.batch_name} · {fmtDate(i.session_date)}
                  {i.peers && ` · ${t('others')} ${Math.round(i.peers.mean)}% (${i.peers.gap > 0 ? '+' : ''}${Math.round(i.peers.gap)})`}
                </div>
                {i.reasons.length > 0 && (
                  <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                    {i.reasons.map((r) => (
                      <span key={r} className="pill amber tiny">
                        <TriangleAlert size={11} /> {t(r)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {i.review_status && <span className={`pill ${STATUS_PILL[i.review_status][0]}`}>{t(STATUS_PILL[i.review_status][1])}</span>}
              <span className="num" style={{ fontSize: 22, color: tone(i.score), minWidth: 54, textAlign: 'right' }}>
                {Math.round(i.score)}
                <span style={{ fontSize: 12, opacity: 0.7 }}>%</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <ReviewModal
          id={open}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null)
            reload(true)
          }}
        />
      )}
    </div>
  )
}
