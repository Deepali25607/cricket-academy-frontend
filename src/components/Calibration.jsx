import { Link } from 'react-router-dom'
import { Scale } from 'lucide-react'
import { CATS } from '../lib/format.js'
import { Avatar, Empty } from './ui.jsx'

const FLAG = {
  ok: { label: 'In line', cls: 'lime' },
  lenient: { label: 'Generous', cls: 'amber' },
  strict: { label: 'Strict', cls: 'cyan' },
  insufficient: { label: 'Too few ratings', cls: '' },
}
const RANGE = 15 // points either side of centre on the bar

/**
 * §8.7 bias calibration: how far each coach's ratings sit from colleagues rating the same players.
 * A generous coach inflates their players' scores and rankings; a strict one deflates them.
 */
export default function CalibrationCard({ c }) {
  const flagged = c.coaches.filter((x) => x.flag === 'lenient' || x.flag === 'strict')
  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <Scale size={18} color="var(--violet)" /> Coach calibration
        </h3>
        <span className={`pill ${flagged.length ? 'amber' : 'lime'}`}>{flagged.length ? `${flagged.length} to review` : 'All in line'}</span>
      </div>
      {c.coaches.length ? (
        <div className="stack" style={{ gap: 12 }}>
          {c.coaches.map((x) => {
            const f = FLAG[x.flag]
            const w = Math.min(RANGE, Math.abs(x.offset ?? 0)) / RANGE / 2
            const color = x.flag === 'lenient' ? 'var(--amber)' : x.flag === 'strict' ? 'var(--cyan)' : 'var(--lime)'
            return (
              <div key={x.userId}>
                <div className="row between small" style={{ marginBottom: 6, gap: 8 }}>
                  <span className="row" style={{ gap: 8, minWidth: 0 }}>
                    <Avatar name={x.name} size={26} />
                    <b>{x.name}</b>
                    <span className={`pill ${f.cls}`}>{f.label}</span>
                  </span>
                  <span className="num" style={{ fontSize: 17, color }} title={x.stdError != null ? `± ${x.stdError} (standard error)` : undefined}>
                    {x.offset > 0 ? '+' : ''}
                    {x.offset}
                    <span className="tiny muted"> pts</span>
                  </span>
                </div>
                <div className="calib-bar" role="img" aria-label={`${x.name}: ${x.offset} points versus colleagues`}>
                  <i style={{ left: x.offset >= 0 ? '50%' : `${50 - w * 100}%`, width: `${w * 100}%`, background: color }} />
                  <b style={{ left: `${50 + (c.flagPoints / RANGE / 2) * 100}%` }} />
                  <b style={{ left: `${50 - (c.flagPoints / RANGE / 2) * 100}%` }} />
                </div>
                <div className="tiny muted" style={{ marginTop: 4 }}>
                  {x.evaluations} ratings · {x.method === 'paired' ? `compared on ${x.pairedEvaluations} ratings of the same players` : 'compared with the academy average (no shared players)'}
                  {x.compressed ? ' · gives everyone similar marks' : ''}
                  {Object.entries(x.byDiscipline)
                    .filter(([, d]) => Math.abs(d.offset) >= c.flagPoints)
                    .map(([d, v]) => (
                      <span key={d} style={{ color: CATS[d].hex }}>
                        {' '}· {CATS[d].label} {v.offset > 0 ? '+' : ''}
                        {v.offset}
                      </span>
                    ))}
                </div>
              </div>
            )
          })}
          <div className="tiny faint">
            Last {c.windowDays} days. Flags at ±{c.flagPoints} points, which can shift rankings. Scores are not adjusted automatically: talk to the coach, or moderate their ratings.{' '}
            <Link to="/reports?r=coach-calibration">Full report →</Link>
          </div>
        </div>
      ) : (
        <Empty title="No ratings in this period" />
      )}
    </div>
  )
}
