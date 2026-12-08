import { Link, useNavigate } from 'react-router-dom'
import { Activity, CalendarDays, ChevronRight, ClipboardCheck, Clock, Gavel, MapPin, TrendingUp, TriangleAlert, Users } from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { useApi } from '../lib/useApi.js'
import { CATS, cap, fmtDay, fmtTime, pct } from '../lib/format.js'
import { Avatar, Delta, Empty, ErrorBox, PageHead, Spinner, Stat } from '../components/ui.jsx'
import LeaveApprovals from '../components/LeaveApprovals.jsx'

/** Head Coach (FR-D10): ratings from other coaches waiting for review. */
function ReviewCard() {
  const { data } = useApi('/moderation?status=pending&days=14')
  if (!data) return null
  return (
    <Link to="/review" className="card hover review-card">
      <div className="stat-icon" style={{ '--accent': 'var(--amber)', '--accent-soft': 'rgba(255,176,32,.12)', marginBottom: 0 }}>
        <Gavel size={19} />
      </div>
      <div className="grow">
        <div style={{ fontWeight: 800 }}>Head Coach review</div>
        <div className="small muted">
          {data.pendingCount ? `${data.pendingCount} ratings from other coaches in the last 14 days` : 'All ratings reviewed'}
          {data.flaggedCount > 0 && <> · <b style={{ color: 'var(--amber)' }}>{data.flaggedCount} stand out</b></>}
        </div>
      </div>
      <ChevronRight size={18} />
    </Link>
  )
}

function SessionCard({ s, big }) {
  const done = s.marked > 0
  return (
    <Link to={`/sessions/${s.id}`} className={`card hover ${big ? '' : ''}`} style={big ? { borderColor: 'rgba(200,255,46,.35)', background: 'linear-gradient(135deg, rgba(200,255,46,.12), rgba(255,255,255,.02))' } : undefined}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="eyebrow" style={{ fontSize: 12 }}>{big ? 'Today' : fmtDay(s.date)}</div>
          <div className="display" style={{ fontSize: big ? 34 : 24, marginTop: 4 }}>{s.batch_name}</div>
        </div>
        <span className={`pill ${done ? 'lime' : 'amber'}`}>{done ? `${s.evaluated} evals` : 'Not started'}</span>
      </div>
      <div className="row wrap small muted" style={{ gap: 14, marginTop: 10 }}>
        <span className="row" style={{ gap: 5 }}><Clock size={14} /> {fmtTime(s.start_time)} – {fmtTime(s.end_time)}</span>
        <span className="row" style={{ gap: 5 }}><MapPin size={14} /> {s.venue}</span>
        <span className="row" style={{ gap: 5 }}><Users size={14} /> {s.roster} players</span>
      </div>
      <div className="row between" style={{ marginTop: 14 }}>
        <div className="row" style={{ gap: 6 }}>
          {s.disciplines.map((d) => (
            <span key={d} className="pill" style={{ color: CATS[d].hex, borderColor: `${CATS[d].hex}55` }}>{cap(d)}</span>
          ))}
        </div>
        {big && (
          <span className="btn primary sm">
            {done ? 'Continue' : 'Start session'} <ChevronRight size={16} />
          </span>
        )}
      </div>
    </Link>
  )
}

export default function CoachHome() {
  const { user } = useAuth()
  const nav = useNavigate()
  const { data, error, loading, reload } = useApi('/dashboard/coach')
  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const e = data.effectiveness

  return (
    <>
      <PageHead eyebrow={`Coach ${user.name}`} title="Today at the nets">
        <Link to="/schedule" className="btn">
          <CalendarDays size={16} /> All sessions
        </Link>
      </PageHead>

      <div className="grid g-4 mb">
        <Stat label="My players" value={e.students} icon={Users} />
        <Stat label="Avg overall" value={pct(e.avgOverall)} icon={Activity} accent="var(--amber)" soft="rgba(255,176,32,.12)" />
        <Stat label="Avg improvement" value={e.avgImprovement == null ? '—' : `${e.avgImprovement > 0 ? '+' : ''}${e.avgImprovement}`} icon={TrendingUp} accent="var(--green)" soft="rgba(52,211,153,.12)" foot={`${pct(e.improvedPct)} of players improving`} />
        <Stat label="Evaluation rate" value={pct(e.evaluationCompletion)} icon={ClipboardCheck} accent="var(--cyan)" soft="rgba(34,211,238,.12)" foot="Last 30 days" />
      </div>

      <div className="grid g-3">
        <div className="span-2 stack" style={{ gap: 18 }}>
          {user.isHeadCoach && <ReviewCard />}
          <LeaveApprovals />
          {data.today.length ? (
            data.today.map((s) => <SessionCard key={s.id} s={s} big />)
          ) : (
            <div className="card">
              <Empty icon={CalendarDays} title="No sessions today">Enjoy the rest day — or schedule an extra session.</Empty>
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <h3>
                <ClipboardCheck size={18} color="var(--amber)" /> Pending evaluations
              </h3>
              <span className="pill amber">{data.pending.length}</span>
            </div>
            {data.pending.length ? (
              <div className="stack" style={{ gap: 2 }}>
                {data.pending.map((s) => (
                  <Link key={s.id} to={`/sessions/${s.id}`} className="list-item">
                    <div className="grow">
                      <b>{s.batch_name}</b>
                      <div className="tiny muted">
                        {fmtDay(s.date)} · {s.disciplines.map(cap).join(' + ')}
                      </div>
                    </div>
                    <span className="small muted">
                      {s.marked === 0 ? 'Attendance not marked' : `${s.evaluated}/${s.expected} done`}
                    </span>
                    <ChevronRight size={18} className="muted" />
                  </Link>
                ))}
              </div>
            ) : (
              <Empty icon={ClipboardCheck} title="All caught up!" />
            )}
          </div>

          {data.upcoming.length > 0 && (
            <div>
              <div className="eyebrow mb" style={{ marginBottom: 10 }}>Coming up</div>
              <div className="grid g-2">
                {data.upcoming.slice(0, 4).map((s) => (
                  <SessionCard key={s.id} s={s} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="stack" style={{ gap: 18 }}>
          <div className="card">
            <div className="card-head">
              <h3>
                <TriangleAlert size={18} color="var(--red)" /> Needs attention
              </h3>
            </div>
            {data.alerts.length ? (
              data.alerts.map((a) => (
                <button key={a.id} className="list-item" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', cursor: 'pointer' }} onClick={() => nav(`/players/${a.id}`)}>
                  <Avatar name={a.name} size={36} />
                  <div className="grow">
                    <b>{a.name}</b>
                    {a.attention.map((r) => (
                      <div key={r} className="tiny" style={{ color: '#ff8aa0' }}>{r}</div>
                    ))}
                  </div>
                </button>
              ))
            ) : (
              <Empty title="Everyone’s on track 🎯" />
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <h3>My players</h3>
              <Link to="/players" className="small lime">See all</Link>
            </div>
            {[...data.students]
              .sort((a, b) => (b.improvement ?? -99) - (a.improvement ?? -99))
              .slice(0, 8)
              .map((s) => (
                <Link key={s.id} to={`/players/${s.id}`} className="list-item">
                  <Avatar name={s.name} size={34} />
                  <div className="grow">
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div className="tiny muted">{s.batch_name}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="num" style={{ fontSize: 20 }}>{pct(s.scores.overall)}</div>
                    <Delta value={s.improvement} />
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </div>
    </>
  )
}
