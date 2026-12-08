import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GitCompare, Search, TriangleAlert, Users, X } from 'lucide-react'
import { useApi } from '../lib/useApi.js'
import { CATS, PLAYING_ROLE, pct } from '../lib/format.js'
import { Avatar, Bar, Delta, Empty, ErrorBox, Modal, PageHead, Spinner } from '../components/ui.jsx'

const COLS = ['overall', 'batting', 'bowling', 'fielding', 'discipline']

function Compare({ players, onClose }) {
  const rows = [
    ...COLS.map((k) => ({ key: k, label: CATS[k].label, get: (p) => p.scores[k], color: CATS[k].hex })),
    { key: 'att', label: 'Attendance', get: (p) => p.scores.attendancePct, color: '#34d399' },
    { key: 'imp', label: 'Improvement', get: (p) => p.improvement, delta: true },
  ]
  return (
    <Modal title="Head to head" onClose={onClose} width={900}>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th />
              {players.map((p) => (
                <th key={p.id} style={{ textAlign: 'center' }}>
                  <div className="stack" style={{ alignItems: 'center', gap: 6 }}>
                    <Avatar name={p.name} size={44} />
                    <span style={{ color: 'var(--text)', fontSize: 14, textTransform: 'none', letterSpacing: 0 }}>{p.name}</span>
                    <span className="tiny muted" style={{ textTransform: 'none', letterSpacing: 0 }}>
                      {PLAYING_ROLE[p.playing_role]} · {p.batch_name}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const vals = players.map(r.get)
              const best = Math.max(...vals.filter((v) => v != null))
              return (
                <tr key={r.key}>
                  <td className="eyebrow" style={{ fontSize: 12, color: r.color }}>{r.label}</td>
                  {players.map((p, i) => (
                    <td key={p.id} style={{ textAlign: 'center' }}>
                      {r.delta ? (
                        <Delta value={vals[i]} suffix=" pts" />
                      ) : (
                        <div>
                          <div className="num" style={{ fontSize: 24, color: vals[i] === best && players.length > 1 ? r.color : undefined }}>{pct(vals[i])}</div>
                          <div style={{ maxWidth: 140, margin: '6px auto 0' }}>
                            <Bar value={vals[i]} color={r.color} />
                          </div>
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Modal>
  )
}

export default function Players() {
  const nav = useNavigate()
  const { data, error, loading, reload } = useApi('/students')
  const batches = useApi('/batches')
  const [q, setQ] = useState('')
  const [batch, setBatch] = useState('')
  const [role, setRole] = useState('')
  const [sort, setSort] = useState('overall')
  const [picked, setPicked] = useState([])
  const [comparing, setComparing] = useState(false)

  const list = useMemo(() => {
    let l = data?.students ?? []
    if (q) l = l.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()))
    if (batch) l = l.filter((s) => s.batch_id === Number(batch))
    if (role) l = l.filter((s) => s.playing_role === role)
    const val = (s) => (sort === 'improvement' ? s.improvement : sort === 'name' ? null : s.scores[sort])
    return [...l].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : (val(b) ?? -999) - (val(a) ?? -999)))
  }, [data, q, batch, role, sort])

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]))

  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  return (
    <>
      <PageHead eyebrow={`${data.students.length} players`} title="Players">
        {picked.length > 0 && (
          <>
            <button className="btn ghost sm" onClick={() => setPicked([])}>
              <X size={14} /> Clear
            </button>
            <button className="btn primary" disabled={picked.length < 2} onClick={() => setComparing(true)}>
              <GitCompare size={16} /> Compare {picked.length}
            </button>
          </>
        )}
      </PageHead>

      <div className="card mb" style={{ padding: 14 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 13 }} className="muted" />
            <input className="input" style={{ paddingLeft: 36 }} placeholder="Search players…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search players" />
          </div>
          <select className="input" style={{ width: 'auto' }} value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Filter by batch">
            <option value="">All batches</option>
            {batches.data?.batches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select className="input" style={{ width: 'auto' }} value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
            <option value="">All roles</option>
            {Object.entries(PLAYING_ROLE).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select className="input" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
            {COLS.map((c) => (
              <option key={c} value={c}>Sort: {CATS[c].label}</option>
            ))}
            <option value="improvement">Sort: Improvement</option>
            <option value="name">Sort: Name</option>
          </select>
        </div>
      </div>

      <div className="card pad-0">
        {list.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 40 }} aria-label="Select to compare" />
                  <th>Player</th>
                  {COLS.map((c) => (
                    <th key={c} style={{ color: CATS[c].hex }}>{CATS[c].label}</th>
                  ))}
                  <th>Attend.</th>
                  <th>Trend</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className="click" onClick={() => nav(`/players/${s.id}`)}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={picked.includes(s.id)} onChange={() => toggle(s.id)} aria-label={`Compare ${s.name}`} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
                    </td>
                    <td>
                      <div className="row">
                        <Avatar name={s.name} size={36} />
                        <div>
                          <div className="row" style={{ gap: 6 }}>
                            <b>{s.name}</b>
                            {s.attention.length > 0 && <TriangleAlert size={14} color="var(--red)" aria-label={s.attention.join(', ')} />}
                          </div>
                          <div className="tiny muted">
                            {PLAYING_ROLE[s.playing_role]} · {s.batch_name}
                          </div>
                        </div>
                      </div>
                    </td>
                    {COLS.map((c) => (
                      <td key={c}>
                        <span className="num" style={{ fontSize: c === 'overall' ? 22 : 18, color: c === 'overall' ? 'var(--text)' : undefined }}>{pct(s.scores[c])}</span>
                      </td>
                    ))}
                    <td className="small">{pct(s.scores.attendancePct)}</td>
                    <td>
                      <Delta value={s.improvement} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={Users} title="No players match these filters" />
        )}
      </div>
      <div className="tiny faint" style={{ marginTop: 10 }}>Tick up to 4 players to compare them side by side. Scores are rolling 30-day averages.</div>

      {comparing && <Compare players={picked.map((id) => data.students.find((s) => s.id === id)).filter(Boolean)} onClose={() => setComparing(false)} />}
    </>
  )
}
