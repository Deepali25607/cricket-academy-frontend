import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GitCompare, Pencil, RotateCcw, Search, TriangleAlert, UserX, Users, X } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { can } from '../lib/perm.js'
import { CATS, PLAYING_ROLE, pct } from '../lib/format.js'
import { Avatar, Bar, Delta, Empty, ErrorBox, Modal, PageHead, Spinner } from '../components/ui.jsx'

const COLS = ['overall', 'batting', 'bowling', 'fielding', 'discipline']

const Field = ({ label, id, children }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    {children}
  </div>
)

/** Edit a player's details (name, contact, playing profile, batch). */
function EditPlayer({ id, batches, onClose, onSaved }) {
  const toast = useToast()
  const { data, error, loading } = useApi(`/students/${id}/details`)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const s = data?.student
  const form = f ?? (s && { name: s.name, email: s.email, mobile: s.mobile ?? '', dob: s.dob ?? '', gender: s.gender ?? '', playing_role: s.playing_role ?? 'batsman', batting_hand: s.batting_hand ?? 'Right', bowling_style: s.bowling_style ?? '', batch_id: s.batch_id ?? '' })
  const set = (patch) => setF({ ...form, ...patch })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const body = { ...form, batch_id: form.batch_id ? Number(form.batch_id) : null, dob: form.dob || null, gender: form.gender || null, bowling_style: form.bowling_style || null }
      await api(`/students/${id}`, { method: 'PATCH', body })
      toast(`${form.name} updated`)
      onSaved()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={s ? `Edit ${s.name}` : 'Edit player'} onClose={onClose} width={640}>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <form className="stack" onSubmit={submit}>
          <div className="grid g-2" style={{ gap: 12 }}>
            <Field label="Full name" id="e-name"><input id="e-name" className="input" required value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Email (sign-in)" id="e-email"><input id="e-email" type="email" className="input" required value={form.email} onChange={(e) => set({ email: e.target.value })} /></Field>
            <Field label="Mobile" id="e-mob"><input id="e-mob" className="input" value={form.mobile} onChange={(e) => set({ mobile: e.target.value })} /></Field>
            <Field label="Date of birth" id="e-dob"><input id="e-dob" type="date" className="input" value={form.dob} onChange={(e) => set({ dob: e.target.value })} /></Field>
            <Field label="Gender" id="e-g">
              <select id="e-g" className="input" value={form.gender} onChange={(e) => set({ gender: e.target.value })}>
                <option value="">—</option><option value="F">Female</option><option value="M">Male</option><option value="X">Other</option>
              </select>
            </Field>
            <Field label="Batch" id="e-b">
              <select id="e-b" className="input" value={form.batch_id} onChange={(e) => set({ batch_id: e.target.value })}>
                <option value="">No batch</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="Playing role" id="e-r">
              <select id="e-r" className="input" value={form.playing_role} onChange={(e) => set({ playing_role: e.target.value })}>
                {Object.entries(PLAYING_ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Batting hand" id="e-h">
              <select id="e-h" className="input" value={form.batting_hand} onChange={(e) => set({ batting_hand: e.target.value })}>
                <option>Right</option><option>Left</option>
              </select>
            </Field>
            <Field label="Bowling style" id="e-s"><input id="e-s" className="input" placeholder="e.g. Right-arm off-spin" value={form.bowling_style} onChange={(e) => set({ bowling_style: e.target.value })} /></Field>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
            <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      )}
    </Modal>
  )
}

/** Players who were deactivated: they leave the main list, so this is where they come back from. */
function Deactivated({ list, onReactivate }) {
  if (!list.length) return <Empty icon={Users} title="No deactivated players" />
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Player</th>
            <th>Email</th>
            <th>Batch</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((s) => (
            <tr key={s.id}>
              <td>
                <div className="row">
                  <Avatar name={s.name} size={36} />
                  <div>
                    <b>{s.name}</b>
                    <div className="tiny muted">{PLAYING_ROLE[s.playing_role]}</div>
                  </div>
                </div>
              </td>
              <td className="small muted">{s.email}</td>
              <td className="small">{s.batch_name ?? '—'}</td>
              <td style={{ textAlign: 'right' }}>
                <button className="btn sm" onClick={() => onReactivate(s)}>
                  <RotateCcw size={14} /> Reactivate
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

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
  const { user } = useAuth()
  const toast = useToast()
  const canManage = can(user, 'players.manage')
  const { data, error, loading, reload } = useApi('/students')
  const batches = useApi('/batches')
  const inactive = useApi(canManage ? '/students/inactive' : null)
  const [showInactive, setShowInactive] = useState(false)
  const [editing, setEditing] = useState(null)

  async function setStatus(s, status) {
    if (status === 'inactive' && !window.confirm(`Deactivate ${s.name}? They can no longer sign in and leave rankings and session lists. Their history is kept, and any face check-in data is deleted. You can reactivate them later.`)) return
    try {
      await api(`/users/${s.user_id}/status`, { method: 'PATCH', body: { status } })
      toast(`${s.name} ${status === 'active' ? 'reactivated' : 'deactivated'}`)
      setPicked((p) => p.filter((x) => x !== s.id))
      reload(true)
      inactive.reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }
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
        {canManage && (
          <button className={`btn sm ${showInactive ? 'primary' : 'ghost'}`} onClick={() => setShowInactive((v) => !v)} aria-pressed={showInactive}>
            <UserX size={14} /> Deactivated{inactive.data ? ` (${inactive.data.students.length})` : ''}
          </button>
        )}
        {!showInactive && picked.length > 0 && (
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

      {showInactive ? (
        <div className="card pad-0">
          {inactive.loading ? <Spinner /> : inactive.error ? <ErrorBox error={inactive.error} onRetry={inactive.reload} /> : <Deactivated list={inactive.data.students} onReactivate={(s) => setStatus(s, 'active')} />}
        </div>
      ) : (
      <>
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
                  {canManage && <th className="sticky-end" aria-label="Actions" />}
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
                    {canManage && (
                      <td className="sticky-end" onClick={(e) => e.stopPropagation()}>
                        <div className="row" style={{ gap: 6, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          <button className="btn sm" onClick={() => setEditing(s.id)} aria-label={`Edit ${s.name}`} title="Edit" style={{ padding: '7px 9px' }}>
                            <Pencil size={14} />
                          </button>
                          <button className="btn sm danger" onClick={() => setStatus(s, 'inactive')} aria-label={`Deactivate ${s.name}`}>
                            Deactivate
                          </button>
                        </div>
                      </td>
                    )}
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
      </>
      )}

      {editing && (
        <EditPlayer
          id={editing}
          batches={batches.data?.batches ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload(true)
          }}
        />
      )}

      {comparing && <Compare players={picked.map((id) => data.students.find((s) => s.id === id)).filter(Boolean)} onClose={() => setComparing(false)} />}
    </>
  )
}
