import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, CalendarDays, ClipboardCheck, Crown, Rocket, ScanFace, TrendingUp, TriangleAlert, Users, UserCheck } from 'lucide-react'
import LeaveApprovals from '../components/LeaveApprovals.jsx'
import EditRequests from '../components/EditRequests.jsx'
import CalibrationCard from '../components/Calibration.jsx'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { CATS, PLAYING_ROLE, cap, pct } from '../lib/format.js'
import { Avatar, Bar, Delta, Empty, ErrorBox, PageHead, Spinner, Stat } from '../components/ui.jsx'
import { ActivityChart } from '../components/charts.jsx'

function MiniRank({ title, color, list, valueKey, icon: Icon }) {
  return (
    <div className="card">
      <div className="card-head">
        <h3>
          {Icon && <Icon size={18} color={color} />} {title}
        </h3>
      </div>
      {list.length ? (
        list.map((e, i) => (
          <Link key={e.id} to={`/players/${e.id}`} className="list-item" style={{ padding: '8px 10px' }}>
            <span className={`rank-no r${i + 1}`} style={{ fontSize: 20, width: 22 }}>{i + 1}</span>
            <Avatar name={e.name} size={30} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.name}</div>
              <div className="tiny muted">{e.age_group}</div>
            </div>
            {valueKey === 'improvement' ? <Delta value={e.improvement} suffix=" pts" /> : <b className="num" style={{ fontSize: 20, color }}>{pct(e.scores[valueKey])}</b>}
          </Link>
        ))
      ) : (
        <Empty title="No one qualifies yet" />
      )}
    </div>
  )
}

const SEGMENTS = [
  { key: 'face', label: 'Face', color: 'var(--lime)' },
  { key: 'manual', label: 'Manual', color: 'var(--cyan)' },
  { key: 'excused', label: 'Leave/excused', color: 'var(--violet)' },
  { key: 'absent', label: 'Absent', color: 'var(--red)' },
  { key: 'unmarked', label: 'Not marked', color: 'rgba(255,255,255,0.12)' },
]

/** FR-L29: today's attendance by batch, split by how players were checked in. */
function CheckinsCard({ rows, faceShare }) {
  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <ScanFace size={18} color="var(--lime)" /> Today’s check-ins
        </h3>
        {faceShare != null && <span className="small muted">{pct(faceShare)} by face this week</span>}
      </div>
      {rows.length ? (
        <div className="stack" style={{ gap: 14 }}>
          {rows.map((r) => {
            const inCount = r.face + r.manual
            return (
              <div key={r.id}>
                <div className="row between small" style={{ marginBottom: 6 }}>
                  <b>{r.name}</b>
                  <span className="muted">
                    <b className="num" style={{ fontSize: 17, color: 'var(--text)' }}>{inCount}</b>/{r.roster} in{r.late ? ` · ${r.late} late` : ''}
                  </span>
                </div>
                <div className="row" style={{ gap: 2, height: 12, borderRadius: 8, overflow: 'hidden' }} role="img" aria-label={SEGMENTS.map((s) => `${s.label} ${r[s.key]}`).join(', ')}>
                  {SEGMENTS.map((s) => r[s.key] > 0 && <i key={s.key} title={`${s.label}: ${r[s.key]}`} style={{ flex: r[s.key], height: '100%', background: s.color }} />)}
                </div>
              </div>
            )
          })}
          <div className="row wrap tiny muted" style={{ gap: 12 }}>
            {SEGMENTS.map((s) => (
              <span key={s.key} className="row" style={{ gap: 5 }}>
                <i style={{ width: 9, height: 9, borderRadius: 3, background: s.color }} /> {s.label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <Empty icon={CalendarDays} title="No sessions today" />
      )}
    </div>
  )
}

export default function AcademyDashboard() {
  const { user } = useAuth()
  const [branch, setBranch] = useState('')
  const { data, error, loading, reload } = useApi(`/dashboard/academy${branch ? `?branchId=${branch}` : ''}`)
  if (loading && !data) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const t = data.totals

  return (
    <>
      <PageHead eyebrow={data.branchLocked ? `${user.academyName} · ${user.branchName}` : user.academyName} title={data.branchLocked ? `${user.branchName} pulse` : 'Academy pulse'}>
        {data.branchLocked && <span className="pill cyan">Your branch only</span>}
        {data.branches.length > 1 && (
          <div className="seg" role="tablist" aria-label="Branch">
            {[{ id: '', name: 'All branches' }, ...data.branches].map((b) => (
              <button key={b.id} role="tab" aria-selected={String(branch) === String(b.id)} className={String(branch) === String(b.id) ? 'on' : ''} onClick={() => setBranch(b.id)}>
                {b.name}
              </button>
            ))}
          </div>
        )}
        <Link to="/leaderboard" className="btn">
          <Crown size={16} /> Rankings
        </Link>
        <Link to="/players" className="btn primary">
          <Users size={16} /> Players
        </Link>
      </PageHead>

      <div className="grid g-4 mb">
        <Stat label="Players" value={t.registered} icon={Users} foot={`${t.active} active in last 30 days`} />
        <Stat label="Avg overall" value={pct(t.avgOverall)} icon={Activity} accent="var(--amber)" soft="rgba(255,176,32,.12)" foot={`Rolling ${data.windowDays}-day score`} />
        <Stat label="Attendance" value={pct(t.attendancePct)} icon={UserCheck} accent="var(--green)" soft="rgba(52,211,153,.12)" foot="Excused & leave excluded" />
        <Stat label="Evaluation rate" value={pct(t.evaluationCompletion)} icon={ClipboardCheck} accent="var(--cyan)" soft="rgba(34,211,238,.12)" foot={`${t.evaluations} evaluations this month`} />
      </div>

      <div className="grid g-3 mb">
        <div className="card span-2">
          <div className="card-head">
            <h3>
              <CalendarDays size={18} color="var(--lime)" /> Last 14 days
            </h3>
            <span className="small muted">
              {t.sessions} sessions · {t.videos} videos this month
            </span>
          </div>
          <ActivityChart data={data.daily} />
        </div>
        <div className="card">
          <div className="card-head">
            <h3>
              <TriangleAlert size={18} color="var(--red)" /> Needs attention
            </h3>
            <span className="pill red">{data.needsAttention.length}</span>
          </div>
          {data.needsAttention.length ? (
            data.needsAttention.slice(0, 7).map((e) => (
              <Link key={e.id} to={`/players/${e.id}`} className="list-item" style={{ padding: '8px 10px', alignItems: 'flex-start' }}>
                <Avatar name={e.name} size={32} />
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{e.name}</div>
                  <div className="tiny" style={{ color: '#ff8aa0' }}>{e.attention.join(' · ')}</div>
                </div>
              </Link>
            ))
          ) : (
            <Empty title="Everyone’s on track 🎯" />
          )}
        </div>
      </div>

      <div className="grid g-2 mb">
        <CheckinsCard rows={data.checkins} faceShare={data.faceShareWeek} />
        {['admin', 'super_admin'].includes(user.role) ? <LeaveApprovals showEmpty /> : <CalibrationCard c={data.calibration} />}
      </div>

      {['admin', 'super_admin'].includes(user.role) && (
        <div className="grid g-2 mb">
          <CalibrationCard c={data.calibration} />
          <EditRequests showEmpty />
        </div>
      )}

      <div className="grid g-2 mb">
        <MiniRank title="Top performers" color={CATS.overall.hex} list={data.topPerformers} valueKey="overall" icon={Crown} />
        <MiniRank title="Best batters" color={CATS.batting.hex} list={data.best.batting} valueKey="batting" />
        <MiniRank title="Best bowlers" color={CATS.bowling.hex} list={data.best.bowling} valueKey="bowling" />
        <MiniRank title="Most improved" color="var(--green)" list={data.mostImproved} valueKey="improvement" icon={Rocket} />
      </div>

      <div className="grid g-2">
        <div className="card pad-0">
          <div className="card-head" style={{ padding: '18px 20px 0' }}>
            <h3>Batch performance</h3>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Overall</th>
                  <th style={{ color: CATS.batting.hex }}>Bat</th>
                  <th style={{ color: CATS.bowling.hex }}>Bowl</th>
                  <th style={{ color: CATS.fielding.hex }}>Field</th>
                  <th>Trend</th>
                </tr>
              </thead>
              <tbody>
                {data.batches.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <b>{b.name}</b>
                      <div className="tiny muted">
                        {b.students} players · {b.skill_level}
                        {b.branch_name && !branch ? ` · ${b.branch_name}` : ''}
                      </div>
                    </td>
                    <td style={{ minWidth: 110 }}>
                      <div className="num" style={{ fontSize: 20 }}>{pct(b.overall)}</div>
                      <Bar value={b.overall} color={CATS.overall.hex} />
                    </td>
                    <td className="num" style={{ fontSize: 17 }}>{pct(b.batting)}</td>
                    <td className="num" style={{ fontSize: 17 }}>{pct(b.bowling)}</td>
                    <td className="num" style={{ fontSize: 17 }}>{pct(b.fielding)}</td>
                    <td>
                      <Delta value={b.improvement} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card pad-0">
          <div className="card-head" style={{ padding: '18px 20px 0' }}>
            <h3>
              <TrendingUp size={18} color="var(--green)" /> Coach effectiveness
            </h3>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Coach</th>
                  <th>Players</th>
                  <th>Avg score</th>
                  <th>Avg gain</th>
                  <th>Eval rate</th>
                </tr>
              </thead>
              <tbody>
                {data.coaches.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="row">
                        <Avatar name={c.name} size={32} />
                        <div>
                          <b>{c.name}</b>
                          <div className="tiny muted">{cap(c.specialization ?? '')}</div>
                        </div>
                      </div>
                    </td>
                    <td>{c.students}</td>
                    <td className="num" style={{ fontSize: 18 }}>{pct(c.avgOverall)}</td>
                    <td>
                      <Delta value={c.avgImprovement} suffix=" pts" />
                    </td>
                    <td>
                      <span className={`pill ${c.evaluationCompletion >= 90 ? 'lime' : c.evaluationCompletion >= 70 ? 'amber' : 'red'}`}>{pct(c.evaluationCompletion)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="tiny faint" style={{ marginTop: 10 }}>
        Roles: {Object.values(PLAYING_ROLE).join(', ')} are weighted differently in the overall score. Configure in Settings.
      </div>
    </>
  )
}
