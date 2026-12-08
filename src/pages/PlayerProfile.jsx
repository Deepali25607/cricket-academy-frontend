import { useMemo, useRef, useState } from 'react'
import { CompareModal, VideoReviewModal } from '../components/VideoReview.jsx'
import { useT } from '../lib/i18n.jsx'
import {
  Award,
  Columns2,
  CalendarDays,
  Check,
  Dumbbell,
  FileDown,
  FileText,
  Flame,
  Hand,
  MessageSquare,
  Play,
  ScanFace,
  Shield,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Upload,
  Video,
  Zap,
} from 'lucide-react'
import { api, download, upload } from '../lib/api.js'
import { EnrollModal, FaceStatusPill } from '../components/Face.jsx'
import { can, hasFeature } from '../lib/perm.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { CATS, DISCIPLINES, PLAYING_ROLE, ago, cap, fileSize, fmtDate, pct, todayStr, addDaysStr } from '../lib/format.js'
import { Bar, Delta, Empty, ErrorBox, ScoreRing, Seg, Spinner } from '../components/ui.jsx'
import { TrendChart } from '../components/charts.jsx'

const BADGE_ICON = { flame: Flame, shield: Shield, trending: TrendingUp, bat: Zap, target: Target, hand: Hand }

function Hero({ p }) {
  const [first, ...rest] = p.student.name.split(' ')
  const r = p.ranking
  return (
    <section className="hero fade-in">
      <div className="hero-grid">
        <div className="jersey" aria-hidden>
          {p.student.initials}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="row wrap" style={{ marginBottom: 10, gap: 6 }}>
            <span className="pill lime">{PLAYING_ROLE[p.student.playing_role]}</span>
            {p.student.age_group && <span className="pill">{p.student.age_group}</span>}
            {p.student.batch && <span className="pill">{p.student.batch.name}</span>}
            {p.student.batting_hand && <span className="pill">{p.student.batting_hand}-hand bat</span>}
            {p.student.bowling_style && <span className="pill">{p.student.bowling_style}</span>}
          </div>
          <div className="hero-name">
            <span className="first">{first}</span>
            {rest.join(' ')}
          </div>
        </div>
        <div className="row" style={{ gap: 20 }}>
          {r && (
            <div style={{ textAlign: 'center' }}>
              <div className="eyebrow" style={{ fontSize: 11 }}>Rank · {r.peerGroup}</div>
              {r.overall ? (
                <div className="display" style={{ fontSize: 64, color: r.overall <= 3 ? '#ffd54a' : 'var(--text)' }}>
                  #{r.overall}
                  <span className="muted" style={{ fontSize: 20 }}>/{r.of}</span>
                </div>
              ) : (
                <div className="small muted" style={{ maxWidth: 120, marginTop: 6 }}>
                  {r.sessionsNeeded > 0 ? `${r.sessionsNeeded} more sessions to get ranked` : 'Not ranked yet'}
                </div>
              )}
            </div>
          )}
          <div style={{ textAlign: 'center' }}>
            <ScoreRing value={p.scores.overall} size={132} stroke={11} color="var(--lime)" label="Overall" sublabel="Overall" />
            <div style={{ marginTop: 6 }}>
              <Delta value={p.improvement} suffix=" pts" title={`vs previous ${p.windowDays} days`} />
              <span className="tiny muted"> vs last {p.windowDays}d</span>
            </div>
          </div>
        </div>
      </div>

      <div className="hero-cats">
        {['batting', 'bowling', 'fielding', 'discipline'].map((k) => (
          <div className="hero-cat" key={k}>
            <div className="row between">
              <span className="eyebrow" style={{ fontSize: 11, color: CATS[k].hex }}>{CATS[k].label}</span>
              {k !== 'discipline' && <Delta value={p.deltas[k]?.vsPrevious} title="vs previous session" />}
            </div>
            <div className="num" style={{ fontSize: 34, margin: '2px 0 8px' }}>
              {p.scores[k] == null ? '—' : Math.round(p.scores[k])}
              {p.scores[k] != null && <span className="muted" style={{ fontSize: 16 }}>%</span>}
            </div>
            <Bar value={p.scores[k]} color={CATS[k].hex} />
            <div className="tiny muted" style={{ marginTop: 6 }}>
              {k === 'discipline' ? `Attendance ${pct(p.scores.attendancePct)}` : `Weight ${p.scores.weights[k]}%`}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function TrendCard({ p }) {
  const { t } = useT()
  const [mode, setMode] = useState('weekly')
  const [keys, setKeys] = useState(['overall', 'batting', 'bowling', 'fielding'])
  const data = mode === 'weekly' ? p.trend : p.sessionSeries
  const available = mode === 'weekly' ? ['overall', 'batting', 'bowling', 'fielding', 'discipline'] : DISCIPLINES
  const shown = keys.filter((k) => available.includes(k))
  return (
    <div className="card span-2 fade-in">
      <div className="card-head">
        <h3>
          <TrendingUp size={18} color="var(--lime)" /> {t('Progress')}
        </h3>
        <Seg
          label="Chart range"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'weekly', label: '8 weeks' },
            { value: 'sessions', label: 'Each session' },
          ]}
        />
      </div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
        {available.map((k) => (
          <button
            key={k}
            className={`chip-toggle ${keys.includes(k) ? 'on' : ''}`}
            style={keys.includes(k) ? { borderStyle: 'solid', borderColor: CATS[k].hex, color: CATS[k].hex } : undefined}
            onClick={() => setKeys((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]))}
            aria-pressed={keys.includes(k)}
          >
            {CATS[k].label}
          </button>
        ))}
      </div>
      {data.length ? <TrendChart data={data} keys={shown} /> : <Empty icon={TrendingUp} title="No sessions recorded yet" />}
      <div className="tiny faint">
        {mode === 'weekly' ? `Each point is the rolling ${p.windowDays}-day score at that week.` : 'Score from each evaluated session.'}
      </div>
    </div>
  )
}

function AttendanceCard({ p }) {
  const { t } = useT()
  const byDate = useMemo(() => new Map(p.attendance.map((a) => [a.date, a.status])), [p.attendance])
  const today = todayStr()
  // 5 full weeks ending this week, Monday-first
  const d = new Date(`${today}T12:00:00`)
  const offset = (d.getDay() + 6) % 7
  const start = addDaysStr(today, -offset - 28)
  const cells = Array.from({ length: 35 }, (_, i) => addDaysStr(start, i))
  return (
    <div className="card fade-in">
      <div className="card-head">
        <h3>
          <CalendarDays size={18} color="var(--green)" /> {t('Attendance')}
        </h3>
        <span className="num" style={{ fontSize: 26 }}>{pct(p.scores.attendancePct)}</span>
      </div>
      <div className="cal" style={{ marginBottom: 6 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => (
          <div key={i} className="tiny faint" style={{ textAlign: 'center' }}>
            {x}
          </div>
        ))}
      </div>
      <div className="cal">
        {cells.map((c) => (
          <div key={c} className={`cal-cell ${byDate.get(c) ?? ''} ${c === today ? 'today' : ''}`} title={`${fmtDate(c)}${byDate.get(c) ? ` · ${byDate.get(c)}` : ''}`}>
            {Number(c.slice(8))}
          </div>
        ))}
      </div>
      <div className="row wrap tiny muted" style={{ gap: 12, marginTop: 12 }}>
        <span className="row" style={{ gap: 5 }}><i className="dot" style={{ width: 8, height: 8, borderRadius: 3, background: 'var(--green)' }} />Present</span>
        <span className="row" style={{ gap: 5 }}><i style={{ width: 8, height: 8, borderRadius: 3, background: 'var(--amber)' }} />Late</span>
        <span className="row" style={{ gap: 5 }}><i style={{ width: 8, height: 8, borderRadius: 3, background: 'var(--red)' }} />Absent</span>
        <span className="row" style={{ gap: 5 }}><i style={{ width: 8, height: 8, borderRadius: 3, background: 'var(--violet)' }} />Excused</span>
      </div>
      <div className="divider" />
      <div className="row between small">
        <span className="muted">Punctuality</span>
        <b>{pct(p.scores.punctualityPct)}</b>
      </div>
      <div className="row between small" style={{ marginTop: 6 }}>
        <span className="muted">Sessions attended (all time)</span>
        <b>{p.totals.attended}</b>
      </div>
    </div>
  )
}

function TraitsCard({ p }) {
  const { t } = useT()
  const Item = ({ t, good }) => (
    <div className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
      <div style={{ width: 28, height: 28, borderRadius: 9, display: 'grid', placeItems: 'center', flex: 'none', background: good ? 'rgba(52,211,153,.14)' : 'rgba(255,77,109,.14)', color: good ? 'var(--green)' : 'var(--red)' }}>
        {good ? <Sparkles size={15} /> : <Target size={15} />}
      </div>
      <div>
        <div style={{ fontWeight: 700 }}>{t.label}</div>
        <div className="tiny muted">
          {t.discipline ? `${cap(t.discipline)} · ` : ''}
          {t.detail}
        </div>
      </div>
    </div>
  )
  return (
    <div className="card fade-in">
      <div className="card-head">
        <h3>
          <Award size={18} color="var(--amber)" /> {t('Strengths & focus areas')}
        </h3>
      </div>
      <div className="grid g-2" style={{ gap: 20 }}>
        <div className="stack">
          <div className="eyebrow" style={{ color: 'var(--green)', fontSize: 12 }}>Strengths</div>
          {p.strengths.length ? p.strengths.map((t) => <Item key={t.label} t={t} good />) : <span className="small muted">Not enough data yet</span>}
        </div>
        <div className="stack">
          <div className="eyebrow" style={{ color: 'var(--red)', fontSize: 12 }}>Work on</div>
          {p.weaknesses.length ? p.weaknesses.map((t) => <Item key={t.label} t={t} />) : <span className="small muted">Nothing flagged — great work</span>}
        </div>
      </div>
    </div>
  )
}

function ParametersCard({ p }) {
  const { t } = useT()
  const first = DISCIPLINES.find((d) => p.parameters[d]?.length) ?? 'batting'
  const [d, setD] = useState(first)
  const list = p.parameters[d] ?? []
  return (
    <div className="card fade-in">
      <div className="card-head">
        <h3>
          <Target size={18} color={CATS[d].hex} /> {t('Skill breakdown')}
        </h3>
        <Seg label="Discipline" value={d} onChange={setD} options={DISCIPLINES.map((x) => ({ value: x, label: CATS[x].label }))} />
      </div>
      {list.length ? (
        <div className="stack" style={{ gap: 12 }}>
          {list.map((x) => (
            <div key={x.name}>
              <div className="row between small" style={{ marginBottom: 5 }}>
                <span>{x.name}</span>
                <b className="num" style={{ fontSize: 16 }}>{pct(x.pct)}</b>
              </div>
              <Bar value={x.pct} color={CATS[d].hex} />
            </div>
          ))}
        </div>
      ) : (
        <Empty title={`No ${d} evaluations in the last ${p.windowDays} days`} />
      )}
    </div>
  )
}

function FeedbackCard({ p }) {
  const { t } = useT()
  const [all, setAll] = useState(false)
  const shown = all ? p.feedback : p.feedback.slice(0, 5)
  return (
    <div className="card fade-in">
      <div className="card-head">
        <h3>
          <MessageSquare size={18} color="var(--cyan)" /> {t('Coach feedback')}
        </h3>
      </div>
      {p.feedback.length ? (
        <div className="stack" style={{ gap: 4 }}>
          {shown.map((f) => (
            <div key={f.id} className="list-item" style={{ alignItems: 'flex-start' }}>
              <div style={{ width: 52, textAlign: 'center', flex: 'none' }}>
                <div className="num" style={{ fontSize: 24, color: CATS[f.discipline].hex }}>{Math.round(f.score)}</div>
                <div className="tiny faint">{fmtDate(f.date)}</div>
              </div>
              <div className="grow">
                <div className="row wrap" style={{ gap: 6 }}>
                  <b>{cap(f.discipline)}</b>
                  {f.assessment_type === 'formal' && <span className="pill amber">Formal</span>}
                  <span className="tiny muted">by {f.coach_name}</span>
                </div>
                {f.comments && <div className="small" style={{ marginTop: 3 }}>“{f.comments}”</div>}
                <div className="row wrap" style={{ gap: 5, marginTop: 6 }}>
                  {f.strengths.map((s) => (
                    <span key={`s${s}`} className="pill" style={{ color: 'var(--green)' }}>+ {s}</span>
                  ))}
                  {f.weaknesses.map((s) => (
                    <span key={`w${s}`} className="pill" style={{ color: '#ff8aa0' }}>△ {s}</span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon={MessageSquare} title="No feedback yet" />
      )}
      {p.feedback.length > 5 && (
        <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => setAll((a) => !a)}>
          {all ? 'Show less' : `Show all ${p.feedback.length}`}
        </button>
      )}
    </div>
  )
}

function DrillsCard({ p, canComplete, onChange }) {
  const { t } = useT()
  const toast = useToast()
  const [busy, setBusy] = useState(null)
  async function complete(id) {
    setBusy(id)
    try {
      await api(`/drill-assignments/${id}/complete`, { method: 'POST' })
      toast('Drill marked done — nice work! 💪')
      onChange()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(null)
    }
  }
  const open = p.drills.filter((d) => d.status === 'assigned')
  return (
    <div className="card fade-in">
      <div className="card-head">
        <h3>
          <Dumbbell size={18} color="var(--violet)" /> {t('Drills')}
        </h3>
        <span className="pill violet">{open.length} to do</span>
      </div>
      {p.drills.length ? (
        <div className="stack" style={{ gap: 4 }}>
          {p.drills.map((d) => {
            const overdue = d.status === 'assigned' && d.due_date && d.due_date < todayStr()
            return (
              <div key={d.id} className="list-item" style={{ opacity: d.status === 'completed' ? 0.55 : 1 }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center', flex: 'none', background: d.status === 'completed' ? 'rgba(52,211,153,.15)' : 'rgba(167,139,250,.14)', color: d.status === 'completed' ? 'var(--green)' : 'var(--violet)' }}>
                  {d.status === 'completed' ? <Check size={17} /> : <Dumbbell size={16} />}
                </div>
                <div className="grow">
                  <div style={{ fontWeight: 700, textDecoration: d.status === 'completed' ? 'line-through' : 'none' }}>{d.name}</div>
                  <div className="tiny muted">
                    {cap(d.discipline)} · {d.difficulty} · from {d.assigned_by_name}
                    {d.status === 'assigned' && d.due_date && (
                      <span style={{ color: overdue ? 'var(--red)' : undefined }}> · due {fmtDate(d.due_date)}</span>
                    )}
                  </div>
                  {d.description && d.status === 'assigned' && <div className="tiny faint" style={{ marginTop: 2 }}>{d.description}</div>}
                </div>
                {canComplete && d.status === 'assigned' && (
                  <button className="btn sm" disabled={busy === d.id} onClick={() => complete(d.id)}>
                    <Check size={14} /> Done
                  </button>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <Empty icon={Dumbbell} title="No drills assigned" />
      )}
    </div>
  )
}

function VideosCard({ p, canUpload, onChange }) {
  const toast = useToast()
  const [filter, setFilter] = useState('all')
  const [playing, setPlaying] = useState(null)
  const [comparing, setComparing] = useState(false)
  const [progress, setProgress] = useState(null)
  const { t } = useT()
  const [discipline, setDiscipline] = useState('batting')
  const fileRef = useRef(null)
  const list = p.videos.filter((v) => filter === 'all' || v.discipline === filter)

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 200 * 1024 * 1024) return toast('Video must be under 200 MB', 'err')
    const fd = new FormData()
    fd.append('studentId', p.student.id)
    fd.append('discipline', discipline)
    fd.append('video', file)
    setProgress(0)
    try {
      await upload('/videos', fd, setProgress)
      toast('Video uploaded 🎬')
      onChange()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="card span-2 fade-in">
      <div className="card-head">
        <h3>
          <Video size={18} color="var(--red)" /> {t('Video timeline')}
        </h3>
        <div className="row wrap">
          {p.videos.length > 1 && (
            <button className="btn sm" onClick={() => setComparing(true)}>
              <Columns2 size={15} /> {t('Compare')}
            </button>
          )}
          <Seg label="Filter videos" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...DISCIPLINES.map((d) => ({ value: d, label: CATS[d].label }))]} />
          {canUpload && (
            <>
              <select className="input" style={{ width: 'auto', padding: '8px 10px' }} value={discipline} onChange={(e) => setDiscipline(e.target.value)} aria-label="Video discipline">
                {DISCIPLINES.map((d) => (
                  <option key={d} value={d}>{CATS[d].label}</option>
                ))}
              </select>
              <button className="btn primary" disabled={progress != null} onClick={() => fileRef.current?.click()}>
                <Upload size={16} /> {progress != null ? `${progress}%` : 'Upload'}
              </button>
              <input ref={fileRef} type="file" accept="video/*" capture="environment" hidden onChange={onFile} />
            </>
          )}
        </div>
      </div>
      {progress != null && <div style={{ marginBottom: 12 }}><Bar value={progress} /></div>}
      {list.length ? (
        <div className="grid g-4" style={{ gap: 12 }}>
          {list.map((v) => (
            <button key={v.id} className="card hover" style={{ padding: 0, cursor: 'pointer', textAlign: 'left', border: '1px solid var(--line)' }} onClick={() => setPlaying(v)}>
              <div style={{ position: 'relative', aspectRatio: '16/10', display: 'grid', placeItems: 'center', background: `linear-gradient(135deg, ${CATS[v.discipline ?? 'overall'].hex}33, #0b0f14)` }}>
                <div style={{ width: 46, height: 46, borderRadius: 99, display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.55)', border: '1px solid var(--line-strong)' }}>
                  <Play size={20} fill="white" />
                </div>
                {v.annotation_count > 0 && (
                  <span className="pill cyan vr-count">
                    <MessageSquare size={11} /> {v.annotation_count}
                  </span>
                )}
              </div>
              <div style={{ padding: '10px 12px' }}>
                <div className="small" style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.original_name}</div>
                <div className="tiny muted">{cap(v.discipline ?? 'general')} · {ago(v.created_at)} · {fileSize(v.size)}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <Empty icon={Video} title={t('No practice videos yet')}>
          {canUpload ? 'Record from the nets and upload straight from your phone.' : t('Your coach will add clips from practice.')}
        </Empty>
      )}
      {playing && <VideoReviewModal video={playing} videos={p.videos} onClose={() => setPlaying(null)} onChanged={onChange} />}
      {comparing && <CompareModal videos={p.videos} onClose={() => setComparing(false)} />}
    </div>
  )
}

const monthLabel = (period) => new Date(`${period}-15T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

/** Monthly report cards (FR-E09): pick a month and download the PDF. */
function ReportCardStrip({ p }) {
  const toast = useToast()
  const { data } = useApi(`/students/${p.student.id}/report-cards`)
  const [period, setPeriod] = useState('')
  const [busy, setBusy] = useState(false)
  const cards = data?.cards ?? []
  const chosen = cards.find((c) => c.period === period) ?? cards[0]
  const thisMonth = `${todayStr().slice(0, 8)}01`

  async function get(from, to) {
    setBusy(true)
    try {
      await download(`/students/${p.student.id}/report-card.pdf?from=${from}&to=${to}`)
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card fade-in" style={{ padding: 16 }}>
      <div className="row wrap" style={{ gap: 12 }}>
        <div className="stat-icon inline" style={{ '--accent': 'var(--amber)', '--accent-soft': 'rgba(255,176,32,0.12)'}}>
          <FileText size={19} />
        </div>
        <div className="grow" style={{ minWidth: 160 }}>
          <b>Monthly report card</b>
          <div className="tiny muted">
            {chosen ? `${monthLabel(chosen.period)} · overall ${pct(chosen.overall)}` : 'The first report card arrives at the start of next month.'}
          </div>
        </div>
        {cards.length > 1 && (
          <select className="input" style={{ width: 'auto' }} value={chosen?.period ?? ''} onChange={(e) => setPeriod(e.target.value)} aria-label="Report card month">
            {cards.map((c) => (
              <option key={c.period} value={c.period}>{monthLabel(c.period)}</option>
            ))}
          </select>
        )}
        <button className="btn ghost sm" disabled={busy} onClick={() => get(thisMonth, todayStr())} title="Progress so far this month">
          This month so far
        </button>
        {chosen && (
          <button className="btn primary sm" disabled={busy} onClick={() => get(chosen.from_date, chosen.to_date)}>
            <FileDown size={15} /> {busy ? 'Preparing…' : 'Download PDF'}
          </button>
        )}
      </div>
    </div>
  )
}

/** Face check-in enrollment for the batch coach or an Admin (FR-L01, FR-L07). */
function FaceStrip({ p, viewer }) {
  const toast = useToast()
  const { data, reload } = useApi(`/face/status?studentIds=${p.student.id}`)
  const [enrolling, setEnrolling] = useState(false)
  const st = data?.statuses?.[p.student.id]
  const canDelete = viewer.role === 'admin'
  const blocked = st && ['consent_pending', 'consent_withdrawn'].includes(st.status)

  async function remove() {
    if (!confirm(`Delete ${p.student.name}'s face template? They will need to re-enroll for face check-in.`)) return
    try {
      await api(`/face/enroll/${p.student.id}`, { method: 'DELETE' })
      toast('Face template deleted')
      reload(true)
    } catch (e) {
      toast(e.message, 'err')
    }
  }

  return (
    <div className="card fade-in" style={{ padding: 16 }}>
      <div className="row wrap" style={{ gap: 12 }}>
        <div className="stat-icon inline" style={{ '--accent': 'var(--lime)', '--accent-soft': 'rgba(200,255,46,0.12)'}}>
          <ScanFace size={19} />
        </div>
        <div className="grow" style={{ minWidth: 160 }}>
          <div className="row" style={{ gap: 8 }}>
            <b>Face check-in</b>
            {st && <FaceStatusPill status={st.status} />}
          </div>
          <div className="tiny muted">
            {!st
              ? 'Checking…'
              : st.status === 'enrolled'
                ? `Enrolled ${fmtDate(st.enrolledAt)} from ${st.samples} captures`
                : blocked
                  ? 'A parent must give biometric consent in their app first.'
                  : 'Consent on file. Enroll with 4 quick captures.'}
          </div>
        </div>
        {st && !blocked && (
          <button className={`btn sm ${st.status === 'enrolled' ? '' : 'primary'}`} onClick={() => setEnrolling(true)}>
            <ScanFace size={15} /> {st.status === 'enrolled' ? 'Re-enroll' : 'Enroll face'}
          </button>
        )}
        {st?.status === 'enrolled' && canDelete && (
          <button className="btn ghost sm" onClick={remove} aria-label="Delete face template">
            <Trash2 size={15} />
          </button>
        )}
      </div>
      {enrolling && (
        <EnrollModal
          student={p.student}
          onClose={() => setEnrolling(false)}
          onDone={() => {
            setEnrolling(false)
            reload(true)
          }}
        />
      )}
    </div>
  )
}

export default function PlayerProfile({ studentId, viewer }) {
  const { data: p, error, loading, reload } = useApi(studentId ? `/students/${studentId}/profile` : null)
  if (loading && !p) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!p) return null
  const quiet = () => reload(true)
  const canUpload = ['coach', 'admin'].includes(viewer.role) && can(viewer, 'videos.upload')
  const canEnroll = ['coach', 'admin'].includes(viewer.role) && hasFeature(viewer, 'face')

  return (
    <div className="stack" style={{ gap: 18 }}>
      <Hero p={p} />

      {p.badges.length > 0 && (
        <div className="row wrap" style={{ gap: 10 }}>
          {p.badges.map((b) => {
            const Icon = BADGE_ICON[b.icon] ?? Award
            return (
              <div key={b.id} className="badge-medal fade-in">
                <div className="ico">
                  <Icon size={18} />
                </div>
                <b className="display" style={{ fontSize: 17 }}>{b.label}</b>
              </div>
            )
          })}
        </div>
      )}

      <div className={`grid ${canEnroll ? 'g-2' : ''}`}>
        <ReportCardStrip p={p} />
        {canEnroll && <FaceStrip p={p} viewer={viewer} />}
      </div>

      {p.ranking && !p.ranking.eligible && (
        <div className="alert small">
          <TriangleAlert size={18} color="var(--amber)" style={{ flex: 'none' }} />
          <span>
            Rankings need at least {p.ranking.sessionsNeeded + p.scores.evaluatedSessions} evaluated sessions in {p.windowDays} days.{' '}
            <b>{p.ranking.sessionsNeeded} to go!</b>
          </span>
        </div>
      )}

      <div className="grid g-3">
        <TrendCard p={p} />
        <AttendanceCard p={p} />
      </div>

      <div className="grid g-2">
        <TraitsCard p={p} />
        <ParametersCard p={p} />
      </div>

      <div className="grid g-2">
        <FeedbackCard p={p} />
        <DrillsCard p={p} canComplete={viewer.role === 'student'} onChange={quiet} />
      </div>

      <div className="grid g-3">
        <VideosCard p={p} canUpload={canUpload} onChange={quiet} />
        <div className="card fade-in">
          <div className="card-head">
            <h3>Last session vs 4-week avg</h3>
          </div>
          <div className="stack" style={{ gap: 14 }}>
            {DISCIPLINES.map((d) => (
              <div key={d} className="row between">
                <div>
                  <div className="eyebrow" style={{ fontSize: 12, color: CATS[d].hex }}>{CATS[d].label}</div>
                  <div className="tiny muted">4-wk avg {pct(p.deltas[d].avg4w)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="num" style={{ fontSize: 26 }}>{pct(p.deltas[d].last)}</div>
                  <Delta value={p.deltas[d].vs4w} suffix=" pts" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
