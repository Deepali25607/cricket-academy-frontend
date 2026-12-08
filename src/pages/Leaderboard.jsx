import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Crown, EyeOff, Trophy } from 'lucide-react'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { CATS, PLAYING_ROLE } from '../lib/format.js'
import { Avatar, Empty, ErrorBox, PageHead, Seg, Spinner } from '../components/ui.jsx'

const CATEGORIES = [
  { value: 'overall', label: 'Overall' },
  { value: 'batting', label: 'Batting' },
  { value: 'bowling', label: 'Bowling' },
  { value: 'fielding', label: 'Fielding' },
  { value: 'improvement', label: 'Most improved' },
]
const STAFF = ['coach', 'admin', 'manager', 'super_admin']

const fmtVal = (cat, v) => (cat === 'improvement' ? `${v > 0 ? '+' : ''}${v.toFixed(1)}` : `${Math.round(v)}%`)

export default function Leaderboard() {
  const { user } = useAuth()
  const staff = STAFF.includes(user.role)
  const [category, setCategory] = useState('overall')
  const [ageGroup, setAgeGroup] = useState('')
  const { data, error, loading, reload } = useApi(`/dashboard/rankings?category=${category}${ageGroup ? `&ageGroup=${encodeURIComponent(ageGroup)}` : ''}`)
  const color = CATS[category]?.hex ?? '#34d399'

  if (error?.status === 403) {
    return (
      <>
        <PageHead eyebrow="Rankings" title="Leaderboard" />
        <div className="card">
          <Empty icon={EyeOff} title="Rankings are private at this academy">Focus on beating your own best — check your progress on the home screen.</Empty>
        </div>
      </>
    )
  }

  const list = data?.rankings ?? []
  const podium = data?.visibility === 'own' ? [] : list.filter((r) => r.rank <= 3)
  const rest = data?.visibility === 'own' ? list : list.filter((r) => r.rank > 3)
  const Name = ({ r }) => (staff ? <Link to={`/players/${r.id}`}>{r.name}</Link> : <span>{r.name}</span>)

  return (
    <>
      <PageHead eyebrow={data?.ageGroup ? `Peer group · ${data.ageGroup}` : 'Whole academy'} title="Leaderboard">
        {staff && data && (
          <select className="input" style={{ width: 'auto' }} value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} aria-label="Age group">
            <option value="">All age groups</option>
            {data.ageGroups.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        )}
      </PageHead>

      <div className="mb" style={{ overflowX: 'auto' }}>
        <Seg label="Ranking category" value={category} onChange={setCategory} options={CATEGORIES} />
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !list.length ? (
        <div className="card">
          <Empty icon={Trophy} title="No one ranked yet">Players need at least {data.minSessions} evaluated sessions in the window to appear.</Empty>
        </div>
      ) : (
        <>
          {podium.length >= 3 && (
            <div className="podium mb">
              {[podium[1], podium[0], podium[2]].map((r) => (
                <div key={r.id} className={`podium-step p${r.rank} fade-in`} style={r.isMine ? { outline: '2px solid var(--lime)' } : undefined}>
                  {r.rank === 1 && <Crown size={26} color="#ffd54a" style={{ marginBottom: 6 }} />}
                  <div style={{ display: 'grid', placeItems: 'center' }}>
                    <Avatar name={r.name} size={r.rank === 1 ? 64 : 52} />
                  </div>
                  <div className={`rank-no r${r.rank}`} style={{ fontSize: r.rank === 1 ? 44 : 34, marginTop: 6 }}>
                    #{r.rank}
                  </div>
                  <div style={{ fontWeight: 700 }}>
                    <Name r={r} />
                  </div>
                  <div className="tiny muted">{r.batch_name}</div>
                  <div className="num" style={{ fontSize: 30, color, marginTop: 6 }}>{fmtVal(category, r.value)}</div>
                </div>
              ))}
            </div>
          )}

          {data.visibility === 'own' && (
            <div className="alert small mb">
              <EyeOff size={16} color="var(--amber)" style={{ flex: 'none' }} />
              Only your own rank is shown. Everyone grows at their own pace — keep chasing your personal best!
            </div>
          )}

          <div className="card" style={{ padding: 10 }}>
            {(podium.length >= 3 ? rest : list).map((r) => (
              <div key={r.id} className={`rank-row ${r.isMine ? 'me' : ''}`}>
                <div className={`rank-no r${r.rank}`}>{r.rank}</div>
                <div className="row" style={{ minWidth: 0 }}>
                  <Avatar name={r.name} size={38} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>
                      <Name r={r} /> {r.isMine && <span className="pill lime" style={{ marginLeft: 6 }}>You</span>}
                    </div>
                    <div className="tiny muted">
                      {r.playing_role ? `${PLAYING_ROLE[r.playing_role]} · ` : ''}
                      {r.batch_name}
                    </div>
                  </div>
                </div>
                <div className="num" style={{ fontSize: 24, color }}>{fmtVal(category, r.value)}</div>
              </div>
            ))}
            {data.visibility === 'own' && !list.length && <Empty title="You’re not ranked yet" />}
          </div>
          <div className="tiny faint" style={{ marginTop: 10 }}>
            Ranked on rolling scores · minimum {data.minSessions} evaluated sessions · ties broken by attendance.
          </div>
        </>
      )}
    </>
  )
}
