import { useState } from 'react'
import { Building2, Copy, FileSpreadsheet, KeyRound, Megaphone, MonitorSmartphone, Pencil, Plus, Send, Unplug, UserPlus, Users } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { PLAYING_ROLE, ROLE_LABEL, ago, cap } from '../lib/format.js'
import { can, hasFeature } from '../lib/perm.js'
import { Avatar, Empty, ErrorBox, Modal, PageHead, Seg, Spinner } from '../components/ui.jsx'

function Credentials({ list, onClose }) {
  return (
    <Modal title="Accounts created" onClose={onClose}>
      <p className="small muted" style={{ marginTop: 0 }}>
        Share these temporary passwords securely. They are shown only once — users should change them after first sign-in.
      </p>
      <div className="stack">
        {list.map((c) => (
          <div key={c.email} className="card" style={{ padding: 14 }}>
            <div className="row between">
              <span className="pill lime">{ROLE_LABEL[c.role] ?? cap(c.role)}</span>
              <KeyRound size={16} className="muted" />
            </div>
            <div style={{ marginTop: 8, fontWeight: 700 }}>{c.email}</div>
            <code style={{ fontSize: 16, color: 'var(--lime)' }}>{c.password}</code>
          </div>
        ))}
      </div>
      <button className="btn primary" style={{ marginTop: 16, width: '100%' }} onClick={onClose}>
        Done
      </button>
    </Modal>
  )
}

const Field = ({ label, children, id }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    {children}
  </div>
)

function AddPlayer({ batches, onCreated }) {
  const toast = useToast()
  const blank = { name: '', email: '', mobile: '', dob: '', gender: '', playing_role: 'batsman', batting_hand: 'Right', bowling_style: '', batch_id: '', parent: { name: '', email: '', mobile: '', relationship: 'Parent' } }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const setP = (patch) => setF((x) => ({ ...x, parent: { ...x.parent, ...patch } }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const body = { ...f, batch_id: f.batch_id ? Number(f.batch_id) : null, dob: f.dob || null, parent: f.parent.email ? f.parent : undefined }
      const res = await api('/students', { method: 'POST', body })
      toast(`${f.name} added to the academy`)
      onCreated(res.credentials)
      setF(blank)
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h3>Player</h3>
      <div className="grid g-3" style={{ gap: 12 }}>
        <Field label="Full name" id="p-name"><input id="p-name" className="input" required value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Email" id="p-email"><input id="p-email" type="email" className="input" required value={f.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Mobile" id="p-mob"><input id="p-mob" className="input" value={f.mobile} onChange={(e) => set({ mobile: e.target.value })} /></Field>
        <Field label="Date of birth" id="p-dob"><input id="p-dob" type="date" className="input" value={f.dob} onChange={(e) => set({ dob: e.target.value })} /></Field>
        <Field label="Gender" id="p-g">
          <select id="p-g" className="input" value={f.gender} onChange={(e) => set({ gender: e.target.value })}>
            <option value="">—</option><option value="F">Female</option><option value="M">Male</option><option value="X">Other</option>
          </select>
        </Field>
        <Field label="Batch" id="p-b">
          <select id="p-b" className="input" value={f.batch_id} onChange={(e) => set({ batch_id: e.target.value })}>
            <option value="">Assign later</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
        <Field label="Playing role" id="p-r">
          <select id="p-r" className="input" value={f.playing_role} onChange={(e) => set({ playing_role: e.target.value })}>
            {Object.entries(PLAYING_ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Batting hand" id="p-h">
          <select id="p-h" className="input" value={f.batting_hand} onChange={(e) => set({ batting_hand: e.target.value })}>
            <option>Right</option><option>Left</option>
          </select>
        </Field>
        <Field label="Bowling style" id="p-s"><input id="p-s" className="input" placeholder="e.g. Right-arm off-spin" value={f.bowling_style} onChange={(e) => set({ bowling_style: e.target.value })} /></Field>
      </div>
      <div className="divider" style={{ margin: '4px 0' }} />
      <h3>Parent / guardian</h3>
      <div className="grid g-4" style={{ gap: 12 }}>
        <Field label="Name" id="g-name"><input id="g-name" className="input" value={f.parent.name} onChange={(e) => setP({ name: e.target.value })} /></Field>
        <Field label="Email" id="g-email"><input id="g-email" type="email" className="input" value={f.parent.email} onChange={(e) => setP({ email: e.target.value })} /></Field>
        <Field label="Mobile" id="g-mob"><input id="g-mob" className="input" value={f.parent.mobile} onChange={(e) => setP({ mobile: e.target.value })} /></Field>
        <Field label="Relationship" id="g-rel">
          <select id="g-rel" className="input" value={f.parent.relationship} onChange={(e) => setP({ relationship: e.target.value })}>
            {['Parent', 'Mother', 'Father', 'Guardian'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
      </div>
      <div className="tiny muted">If the parent email already exists, the player is linked to that parent (siblings share one parent login).</div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn primary" disabled={busy}>
          <UserPlus size={16} /> {busy ? 'Adding…' : 'Add player'}
        </button>
      </div>
    </form>
  )
}

const CSV_HEADERS = ['name', 'email', 'mobile', 'dob', 'gender', 'playing_role', 'batting_hand', 'bowling_style', 'batch', 'parent_name', 'parent_email', 'parent_mobile']

function parseCsv(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

function BulkUpload({ batches, onCreated }) {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState(false)

  function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    file.text().then((text) => {
      const [head, ...body] = parseCsv(text)
      const idx = Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), i]))
      const missing = ['name', 'email'].filter((h) => !(h in idx))
      if (missing.length) return toast(`CSV is missing column(s): ${missing.join(', ')}`, 'err')
      const get = (r, k) => (k in idx ? r[idx[k]]?.trim() : '') || undefined
      setResults(null)
      setRows(
        body.map((r) => {
          const batchName = get(r, 'batch')
          const batch = batches.find((b) => b.name.toLowerCase() === batchName?.toLowerCase())
          return {
            name: get(r, 'name'), email: get(r, 'email'), mobile: get(r, 'mobile'), dob: get(r, 'dob'), gender: get(r, 'gender'),
            playing_role: get(r, 'playing_role')?.toLowerCase(), batting_hand: get(r, 'batting_hand'), bowling_style: get(r, 'bowling_style'),
            batch_id: batch?.id, _batch: batchName,
            parent: get(r, 'parent_email') ? { name: get(r, 'parent_name'), email: get(r, 'parent_email'), mobile: get(r, 'parent_mobile') } : undefined,
          }
        }),
      )
    })
  }

  async function submit() {
    setBusy(true)
    try {
      const res = await api('/students/bulk', { method: 'POST', body: { rows: rows.map(({ _batch, ...r }) => r) } })
      setResults(res.results)
      toast(`${res.created} of ${rows.length} players added`, res.created === rows.length ? 'ok' : 'err')
      const creds = res.results.filter((r) => r.ok).flatMap((r) => r.credentials)
      if (creds.length) onCreated(creds)
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(CSV_HEADERS.join(',') + '\nAsha Kumar,asha@example.com,9800000000,2012-05-14,F,batsman,Right,,U-14 Titans,Ravi Kumar,ravi.k@example.com,9811111111\n')}`

  return (
    <div className="card stack">
      <div className="row between wrap">
        <div>
          <h3>Bulk upload</h3>
          <div className="small muted">Upload a CSV with one player per row. Columns: {CSV_HEADERS.join(', ')}.</div>
        </div>
        <div className="row">
          <a className="btn sm" href={template} download="players-template.csv">Download template</a>
          <label className="btn primary" style={{ cursor: 'pointer' }}>
            <FileSpreadsheet size={16} /> Choose CSV
            <input type="file" accept=".csv,text/csv" hidden onChange={onFile} />
          </label>
        </div>
      </div>
      {rows && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Batch</th><th>Parent</th><th>Result</th></tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  const res = results?.find((x) => x.row === i + 1)
                  return (
                    <tr key={i}>
                      <td className="muted">{i + 1}</td>
                      <td>{r.name}</td>
                      <td className="small">{r.email}</td>
                      <td className="small">{PLAYING_ROLE[r.playing_role] ?? r.playing_role ?? '—'}</td>
                      <td className="small" style={{ color: r._batch && !r.batch_id ? 'var(--amber)' : undefined }}>{r._batch ? (r.batch_id ? r._batch : `${r._batch} (not found)`) : '—'}</td>
                      <td className="small">{r.parent?.email ?? '—'}</td>
                      <td>{res ? (res.ok ? <span className="pill lime">Added</span> : <span className="pill red" title={res.error}>{res.error}</span>) : <span className="faint small">Ready</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!results && (
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn primary" disabled={busy || !rows.length} onClick={submit}>
                {busy ? 'Uploading…' : `Add ${rows.length} players`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function BatchForm({ batch, coaches, branches, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState(() => ({
    name: batch?.name ?? '', age_group: batch?.age_group ?? 'U-14', skill_level: batch?.skill_level ?? 'Beginner', venue: batch?.venue ?? '',
    schedule_days: batch?.schedule_days ?? '', start_time: batch?.start_time ?? '16:00', end_time: batch?.end_time ?? '18:00',
    coachIds: batch?.coaches.map((c) => c.id) ?? [],
    branch_id: batch?.branch_id ?? branches[0]?.id ?? '',
  }))
  const [busy, setBusy] = useState(false)
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(batch ? `/batches/${batch.id}` : '/batches', { method: batch ? 'PUT' : 'POST', body: f })
      toast(batch ? 'Batch updated' : 'Batch created')
      onSaved()
    } catch (err) {
      toast(err.message, 'err')
      setBusy(false)
    }
  }
  return (
    <Modal title={batch ? `Edit ${batch.name}` : 'New batch'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="Name" id="b-name"><input id="b-name" className="input" required value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        {branches.length > 0 && (
          <Field label="Branch" id="b-branch">
            <select id="b-branch" className="input" value={f.branch_id} onChange={(e) => set({ branch_id: e.target.value })}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}{b.active ? '' : ' (inactive)'}</option>)}
            </select>
          </Field>
        )}
        <div className="grid g-2" style={{ gap: 12 }}>
          <Field label="Age group" id="b-age">
            <select id="b-age" className="input" value={f.age_group} onChange={(e) => set({ age_group: e.target.value })}>
              {['U-12', 'U-14', 'U-16', 'U-19', 'Senior'].map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Skill level" id="b-skill">
            <select id="b-skill" className="input" value={f.skill_level} onChange={(e) => set({ skill_level: e.target.value })}>
              {['Beginner', 'Intermediate', 'Advanced'].map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Venue / nets" id="b-venue"><input id="b-venue" className="input" value={f.venue} onChange={(e) => set({ venue: e.target.value })} /></Field>
          <Field label="Days" id="b-days"><input id="b-days" className="input" placeholder="Mon, Wed, Fri" value={f.schedule_days} onChange={(e) => set({ schedule_days: e.target.value })} /></Field>
          <Field label="Start" id="b-start"><input id="b-start" type="time" className="input" value={f.start_time} onChange={(e) => set({ start_time: e.target.value })} /></Field>
          <Field label="End" id="b-end"><input id="b-end" type="time" className="input" value={f.end_time} onChange={(e) => set({ end_time: e.target.value })} /></Field>
        </div>
        <div className="field">
          <span className="label">Coaches</span>
          <div className="row wrap">
            {coaches.map((c) => {
              const on = f.coachIds.includes(c.id)
              return (
                <button key={c.id} type="button" aria-pressed={on} className={`chip-toggle ${on ? 'on drill' : ''}`} onClick={() => set({ coachIds: on ? f.coachIds.filter((x) => x !== c.id) : [...f.coachIds, c.id] })}>
                  {c.name} · {cap(c.specialization ?? '')}
                </button>
              )
            })}
          </div>
        </div>
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save batch'}</button>
      </form>
    </Modal>
  )
}

function Batches() {
  const batches = useApi('/batches')
  const coaches = useApi('/coaches')
  const branches = useApi('/branches')
  const [editing, setEditing] = useState(null)
  if (batches.loading || coaches.loading) return <Spinner />
  if (batches.error) return <ErrorBox error={batches.error} onRetry={batches.reload} />
  return (
    <>
      <div className="row mb" style={{ justifyContent: 'flex-end' }}>
        <button className="btn primary" onClick={() => setEditing('new')}>
          <Plus size={16} /> New batch
        </button>
      </div>
      <div className="grid g-3">
        {batches.data.batches.map((b) => (
          <div key={b.id} className="card">
            <div className="row between">
              <div className="display" style={{ fontSize: 24 }}>{b.name}</div>
              <button className="btn ghost icon" onClick={() => setEditing(b)} aria-label={`Edit ${b.name}`}><Pencil size={16} /></button>
            </div>
            <div className="row wrap" style={{ gap: 6, margin: '8px 0 12px' }}>
              <span className="pill">{b.age_group}</span>
              <span className="pill">{b.skill_level}</span>
              <span className="pill lime">{b.student_count} players</span>
              {b.branch_name && <span className="pill cyan"><Building2 size={11} /> {b.branch_name}</span>}
            </div>
            <div className="small muted">{b.schedule_days} · {b.start_time}–{b.end_time}</div>
            <div className="small muted">{b.venue}</div>
            <div className="divider" style={{ margin: '12px 0' }} />
            <div className="row wrap" style={{ gap: 6 }}>
              {b.coaches.length ? b.coaches.map((c) => (
                <span key={c.id} className="row small" style={{ gap: 6 }}><Avatar name={c.name} size={22} />{c.name}</span>
              )) : <span className="small" style={{ color: 'var(--amber)' }}>No coach assigned</span>}
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <BatchForm
          batch={editing === 'new' ? null : editing}
          coaches={coaches.data?.coaches ?? []}
          branches={branches.data?.branches ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); batches.reload() }}
        />
      )}
    </>
  )
}

const SPECIALIZATIONS = ['batting', 'bowling', 'fielding', 'fitness']

/** Edit a staff member's name, contact details and, for coaches, their coaching profile. */
function EditStaff({ member, onClose, onSaved }) {
  const toast = useToast()
  const isCoach = member.role === 'coach'
  const [f, setF] = useState({
    name: member.name,
    email: member.email,
    mobile: member.mobile ?? '',
    specialization: member.specialization ?? '',
    certifications: member.certifications ?? '',
    experience_years: member.experience_years ?? '',
  })
  const [busy, setBusy] = useState(false)
  const set = (patch) => setF((x) => ({ ...x, ...patch }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const body = isCoach ? f : { name: f.name, email: f.email, mobile: f.mobile }
      await api(`/users/${member.id}`, { method: 'PATCH', body })
      toast(`${f.name} updated`)
      onSaved()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Edit ${member.name}`} onClose={onClose} width={560}>
      <form className="stack" onSubmit={submit}>
        <div className="grid g-2" style={{ gap: 12 }}>
          <Field label="Name" id="es-name"><input id="es-name" className="input" required value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Email (sign-in)" id="es-email"><input id="es-email" type="email" className="input" required value={f.email} onChange={(e) => set({ email: e.target.value })} /></Field>
          <Field label="Mobile" id="es-mob"><input id="es-mob" className="input" value={f.mobile} onChange={(e) => set({ mobile: e.target.value })} /></Field>
          {isCoach && (
            <>
              <Field label="Specialization" id="es-spec">
                <select id="es-spec" className="input" value={f.specialization} onChange={(e) => set({ specialization: e.target.value })}>
                  <option value="">—</option>
                  {SPECIALIZATIONS.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
                  {f.specialization && !SPECIALIZATIONS.includes(f.specialization) && <option value={f.specialization}>{f.specialization}</option>}
                </select>
              </Field>
              <Field label="Experience (years)" id="es-exp"><input id="es-exp" type="number" min={0} max={60} className="input" value={f.experience_years} onChange={(e) => set({ experience_years: e.target.value })} /></Field>
              <Field label="Certifications" id="es-cert"><input id="es-cert" className="input" placeholder="e.g. BCCI Level 1" value={f.certifications} onChange={(e) => set({ certifications: e.target.value })} /></Field>
            </>
          )}
        </div>
        <div className="tiny muted">Role, permissions, branch and Head Coach are changed in the staff list.</div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </Modal>
  )
}

function Staff({ onCreated }) {
  const { user } = useAuth()
  const toast = useToast()
  const users = useApi('/users')
  const branchList = useApi('/branches')
  const roleList = useApi('/roles')
  const customRoles = (roleList.data?.roles ?? []).filter((r) => !r.builtin)
  const rolesFor = (base) => customRoles.filter((r) => r.base_role === base)
  const branches = (branchList.data?.branches ?? []).filter((b) => b.active)
  const [f, setF] = useState({ name: '', email: '', mobile: '', role: 'coach', specialization: 'batting', branch_id: '', customRoleId: '' })
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(null)
  // Only the academy's owner-level Admin (who can manage roles) adds or changes other Admins.
  const owner = can(user, 'roles.manage')
  const roles = owner ? ['coach', 'admin', 'manager'] : ['coach', 'manager']

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api('/users', { method: 'POST', body: { ...f, customRoleId: f.customRoleId ? Number(f.customRoleId) : null } })
      onCreated([{ role: f.role, ...res.credentials }])
      setF({ ...f, name: '', email: '', mobile: '' })
      users.reload()
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  async function act(fn, ok) {
    try {
      await fn()
      toast(ok)
      users.reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }
  const setBranch = (u, branchId) =>
    act(() => api(`/users/${u.id}/branch`, { method: 'PATCH', body: { branchId: branchId || null } }), branchId ? `${u.name} now sees one branch only` : `${u.name} now sees the whole academy`)
  const setHead = (u, isHead) =>
    act(() => api(`/coaches/${u.coach_id}/head`, { method: 'PATCH', body: { isHead } }), isHead ? `${u.name} is now Head Coach` : `${u.name} is no longer Head Coach`)
  const setCustomRole = (u, id) =>
    act(
      () => api(`/roles/assign/${u.id}`, { method: 'PATCH', body: { customRoleId: id ? Number(id) : null } }),
      id ? `${u.name} is now ${customRoles.find((r) => r.id === Number(id))?.name}` : `${u.name} is back to plain ${ROLE_LABEL[u.role]}`
    )
  // Only the owner-level Admin changes an admin's role; nobody changes their own.
  const canSetRole = (u) => u.id !== user.id && (u.role !== 'admin' || owner)
  const resetMfa = (u) =>
    window.confirm(`Turn off two-step sign-in for ${u.name}? Only do this after checking who is asking, e.g. they lost their phone.`) &&
    act(() => api(`/users/${u.id}/mfa-reset`, { method: 'POST' }), `Two-step sign-in reset for ${u.name}`)

  async function setStatus(u, status) {
    try {
      await api(`/users/${u.id}/status`, { method: 'PATCH', body: { status } })
      toast(`${u.name} ${status === 'active' ? 'reactivated' : 'deactivated'}`)
      users.reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  return (
    <div className="grid g-3">
      <form className="card stack" onSubmit={submit}>
        <h3>New staff account</h3>
        <Field label="Name" id="s-name"><input id="s-name" className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email" id="s-email"><input id="s-email" type="email" className="input" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Mobile" id="s-mob"><input id="s-mob" className="input" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></Field>
        <Field label="Role" id="s-role">
          <select id="s-role" className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value, customRoleId: '' })}>
            {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </Field>
        {rolesFor(f.role).length > 0 && (f.role !== 'admin' || owner) && (
          <Field label="Permissions" id="s-crole">
            <select id="s-crole" className="input" value={f.customRoleId} onChange={(e) => setF({ ...f, customRoleId: e.target.value })}>
              <option value="">Standard {ROLE_LABEL[f.role]}</option>
              {rolesFor(f.role).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
        )}
        {f.role === 'manager' && branches.length > 1 && (
          <Field label="Sees" id="s-branch">
            <select id="s-branch" className="input" value={f.branch_id} onChange={(e) => setF({ ...f, branch_id: e.target.value })}>
              <option value="">Whole academy</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name} only</option>)}
            </select>
          </Field>
        )}
        {f.role === 'coach' && (
          <Field label="Specialization" id="s-spec">
            <select id="s-spec" className="input" value={f.specialization} onChange={(e) => setF({ ...f, specialization: e.target.value })}>
              {SPECIALIZATIONS.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
            </select>
          </Field>
        )}
        <button className="btn primary" disabled={busy}><UserPlus size={16} /> Create account</button>
      </form>
      <div className="card pad-0 span-2">
        {users.loading ? <Spinner /> : users.error ? <ErrorBox error={users.error} onRetry={users.reload} /> : (
          <div className="table-wrap" style={{ maxHeight: 560, overflowY: 'auto' }}>
            <table className="table">
              <thead><tr><th>User</th><th>Role</th><th>Scope</th><th className="sticky-end" aria-label="Actions" /></tr></thead>
              <tbody>
                {users.data.users.filter((u) => !['student', 'parent'].includes(u.role)).map((u) => (
                  <tr key={u.id} style={{ opacity: u.status === 'active' ? 1 : 0.5 }}>
                    <td><div className="row"><Avatar name={u.name} size={30} /><div><b>{u.name}</b><div className="tiny muted">{u.email}</div><div className="tiny faint">Last login: {u.last_login ? ago(u.last_login) : 'never'}</div></div></div></td>
                    <td>
                      <div className="row wrap" style={{ gap: 4 }}>
                        {rolesFor(u.role).length > 0 && canSetRole(u) ? (
                          <select className="input sm" style={{ width: 'auto' }} value={u.custom_role_id ?? ''} onChange={(e) => setCustomRole(u, e.target.value)} aria-label={`Permissions for ${u.name}`}>
                            <option value="">{u.is_head ? 'Head Coach' : ROLE_LABEL[u.role]}</option>
                            {rolesFor(u.role).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                          </select>
                        ) : (
                          <span className="pill">{u.custom_role_name ?? (u.is_head ? 'Head Coach' : ROLE_LABEL[u.role])}</span>
                        )}
                        {u.mfa ? <span className="pill lime tiny" title="Two-step sign-in is on"><KeyRound size={11} /> 2-step</span> : null}
                      </div>
                    </td>
                    <td className="small">
                      {u.role === 'manager' && branches.length > 1 ? (
                        <select className="input sm" value={u.branch_id ?? ''} onChange={(e) => setBranch(u, e.target.value)} aria-label={`Branch scope for ${u.name}`}>
                          <option value="">Whole academy</option>
                          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                      ) : u.role === 'coach' ? (
                        <label className="row small" style={{ gap: 6, cursor: 'pointer' }}>
                          <input type="checkbox" checked={!!u.is_head} onChange={(e) => setHead(u, e.target.checked)} /> Head Coach
                        </label>
                      ) : (
                        <span className="muted">Whole academy</span>
                      )}
                    </td>
                    <td className="sticky-end">
                      {u.mfa && u.id !== user.id && (u.role !== 'admin' || owner) ? (
                        <button className="btn ghost sm" onClick={() => resetMfa(u)} title="Reset two-step sign-in" aria-label={`Reset two-step sign-in for ${u.name}`} style={{ marginRight: 6 }}>
                          <KeyRound size={13} /> Reset
                        </button>
                      ) : null}
                      {(u.role !== 'admin' || owner) && (
                        <button className="btn sm" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`} title="Edit" style={{ marginRight: 6, padding: '7px 9px', verticalAlign: 'middle' }}>
                          <Pencil size={14} />
                        </button>
                      )}
                      {u.id !== user.id && (u.role !== 'admin' || owner) && (
                        <button className={`btn sm ${u.status === 'active' ? 'danger' : ''}`} onClick={() => setStatus(u, u.status === 'active' ? 'inactive' : 'active')}>
                          {u.status === 'active' ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editing && (
        <EditStaff
          member={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            users.reload(true)
          }}
        />
      )}
    </div>
  )
}

const AUDIENCES = [
  { value: 'all', label: 'Everyone' },
  { value: 'parent', label: 'All parents' },
  { value: 'student', label: 'All players' },
  { value: 'coach', label: 'All coaches' },
  { value: 'batch', label: 'One batch (players, parents, coaches)' },
]

/** FR-J03: academy-wide, role or batch announcements, delivered in-app and on enabled channels. */
function Announcements({ batches }) {
  const toast = useToast()
  const { data, reload } = useApi('/announcements')
  const blank = { title: '', body: '', audience: 'all', batchId: '' }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api('/announcements', { method: 'POST', body: { ...f, batchId: f.batchId ? Number(f.batchId) : undefined } })
      toast(`Announcement sent to ${res.recipients} people`)
      setF(blank)
      reload(true)
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  const audienceLabel = (a) => (a.audience === 'batch' ? a.batch_name : AUDIENCES.find((x) => x.value === a.audience)?.label ?? a.audience)

  return (
    <div className="grid g-2" style={{ alignItems: 'start' }}>
      <form className="card stack" onSubmit={submit}>
        <h3>
          <Megaphone size={18} color="var(--lime)" /> New announcement
        </h3>
        <Field label="Title" id="an-title">
          <input id="an-title" className="input" maxLength={120} required placeholder="e.g. Nets closed on Friday" value={f.title} onChange={set('title')} />
        </Field>
        <Field label="Message" id="an-body">
          <textarea id="an-body" className="input" rows={5} maxLength={2000} required placeholder="What do people need to know?" value={f.body} onChange={set('body')} />
        </Field>
        <div className="grid g-2" style={{ gap: 12 }}>
          <Field label="Send to" id="an-aud">
            <select id="an-aud" className="input" value={f.audience} onChange={set('audience')}>
              {AUDIENCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </Field>
          {f.audience === 'batch' && (
            <Field label="Batch" id="an-batch">
              <select id="an-batch" className="input" required value={f.batchId} onChange={set('batchId')}>
                <option value="">Choose…</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
          )}
        </div>
        <div className="tiny muted">Delivered in the app, plus email / WhatsApp / push where enabled in Settings.</div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn primary" disabled={busy}>
            <Send size={16} /> {busy ? 'Sending…' : 'Send announcement'}
          </button>
        </div>
      </form>
      <div className="card">
        <div className="card-head">
          <h3>Sent</h3>
        </div>
        {data?.announcements?.length ? (
          <div className="stack" style={{ gap: 10 }}>
            {data.announcements.map((a) => (
              <div key={a.id} style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.03)' }}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <b>{a.title}</b>
                  <span className="tiny muted">{ago(a.created_at)}</span>
                </div>
                <div className="small muted" style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{a.body}</div>
                <div className="row wrap tiny" style={{ gap: 6, marginTop: 8 }}>
                  <span className="pill">{audienceLabel(a)}</span>
                  <span className="faint">{a.recipients} recipients · by {a.sent_by_name}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty icon={Megaphone} title="No announcements yet" />
        )}
      </div>
    </div>
  )
}

const TABS = [
  { value: 'player', label: 'Add player', perm: 'players.manage' },
  { value: 'bulk', label: 'Bulk upload', perm: 'players.manage' },
  { value: 'batches', label: 'Batches', perm: 'batches.manage' },
  { value: 'staff', label: 'Staff', perm: 'staff.manage' },
  { value: 'announce', label: 'Announcements', perm: 'announcements.send' },
  { value: 'branches', label: 'Branches', perm: 'branches.manage' },
  { value: 'kiosks', label: 'Kiosks', perm: 'branches.manage', feature: 'kiosk' },
]

export default function Manage() {
  const { user } = useAuth()
  const tabs = TABS.filter((t) => can(user, t.perm) && (!t.feature || hasFeature(user, t.feature)))
  const [picked, setTab] = useState(null)
  const tab = tabs.some((t) => t.value === picked) ? picked : tabs[0]?.value
  const [creds, setCreds] = useState(null)
  const batches = useApi('/batches')

  return (
    <>
      <PageHead eyebrow="Academy setup" title="Manage" />
      <div className="mb" style={{ overflowX: 'auto' }}>
        <Seg
          label="Manage section"
          value={tab}
          onChange={setTab}
          options={tabs.map(({ value, label }) => ({ value, label }))}
        />
      </div>
      {tab === 'player' && (batches.data ? <AddPlayer batches={batches.data.batches} onCreated={setCreds} /> : <Spinner />)}
      {tab === 'bulk' && (batches.data ? <BulkUpload batches={batches.data.batches} onCreated={setCreds} /> : <Spinner />)}
      {tab === 'batches' && <Batches />}
      {tab === 'staff' && <Staff onCreated={setCreds} />}
      {tab === 'announce' && <Announcements batches={batches.data?.batches ?? []} />}
      {tab === 'branches' && <Branches />}
      {tab === 'kiosks' && <Kiosks />}
      {!batches.data && !batches.loading && <Empty icon={Users} title="Could not load batches" />}
      {creds && <Credentials list={creds} onClose={() => setCreds(null)} />}
    </>
  )
}

/* ---------- Branches (FR-B07, FR-K01) ---------- */

function BranchForm({ branch, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ name: branch?.name ?? '', address: branch?.address ?? '', active: branch ? !!branch.active : true })
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(branch ? `/branches/${branch.id}` : '/branches', { method: branch ? 'PUT' : 'POST', body: f })
      toast(branch ? 'Branch updated' : 'Branch added')
      onSaved()
    } catch (err) {
      toast(err.message, 'err')
      setBusy(false)
    }
  }
  return (
    <Modal title={branch ? `Edit ${branch.name}` : 'New branch'} onClose={onClose} width={480}>
      <form className="stack" onSubmit={submit}>
        <Field label="Name" id="br-name"><input id="br-name" className="input" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Address / facilities" id="br-addr"><input id="br-addr" className="input" maxLength={200} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        {branch && (
          <label className="row small" style={{ gap: 8 }}>
            <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active
          </label>
        )}
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save branch'}</button>
      </form>
    </Modal>
  )
}

function Branches() {
  const branches = useApi('/branches')
  const [editing, setEditing] = useState(null)
  if (branches.loading) return <Spinner />
  if (branches.error) return <ErrorBox error={branches.error} onRetry={branches.reload} />
  const list = branches.data.branches
  return (
    <>
      <div className="row between wrap mb" style={{ gap: 10 }}>
        <div className="small muted">Each batch belongs to one branch. Dashboards and reports can be filtered by branch, and face check-in only matches players of the branch where the scan happens.</div>
        <button className="btn primary" onClick={() => setEditing('new')}>
          <Plus size={16} /> New branch
        </button>
      </div>
      {list.length ? (
        <div className="grid g-3">
          {list.map((b) => (
            <div key={b.id} className="card" style={{ opacity: b.active ? 1 : 0.6 }}>
              <div className="row between">
                <div className="display" style={{ fontSize: 24 }}>{b.name}</div>
                <button className="btn ghost icon" onClick={() => setEditing(b)} aria-label={`Edit ${b.name}`}><Pencil size={16} /></button>
              </div>
              <div className="small muted" style={{ margin: '4px 0 12px' }}>{b.address || '—'}</div>
              <div className="row wrap" style={{ gap: 6 }}>
                <span className="pill">{b.batch_count} batches</span>
                <span className="pill lime">{b.student_count} players</span>
                <span className="pill cyan">{b.kiosk_count} kiosks</span>
                {!b.active && <span className="pill red">Inactive</span>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon={Building2} title="Single-site academy">Add a branch when you open a second ground. Existing batches can then be assigned to it.</Empty>
      )}
      {editing && <BranchForm branch={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); branches.reload() }} />}
    </>
  )
}

/* ---------- Kiosks (FR-L10) ---------- */

function Kiosks() {
  const toast = useToast()
  const kiosks = useApi('/kiosks')
  const branches = useApi('/branches')
  const [form, setForm] = useState(null)
  const [paired, setPaired] = useState(null)
  const active = (branches.data?.branches ?? []).filter((b) => b.active)

  async function pair(e) {
    e.preventDefault()
    try {
      const res = await api('/kiosks', { method: 'POST', body: form })
      setPaired({ ...res, label: form.label })
      setForm(null)
      kiosks.reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }
  async function revoke(k) {
    if (!window.confirm(`Unpair "${k.label}"? The tablet stops working immediately.`)) return
    try {
      await api(`/kiosks/${k.id}`, { method: 'DELETE' })
      toast('Kiosk unpaired')
      kiosks.reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }
  const link = paired && `${location.origin}/kiosk?code=${encodeURIComponent(paired.token)}`

  if (kiosks.loading) return <Spinner />
  if (kiosks.error) return <ErrorBox error={kiosks.error} onRetry={kiosks.reload} />
  return (
    <>
      <div className="row between wrap mb" style={{ gap: 10 }}>
        <div className="small muted" style={{ maxWidth: 640 }}>
          A kiosk is a tablet at the gate where players check themselves in and out with a face scan. Only confident matches are marked; anyone else is asked to see their coach.
        </div>
        <button className="btn primary" onClick={() => setForm({ label: '', branchId: active[0]?.id ?? '' })}>
          <Plus size={16} /> Pair a kiosk
        </button>
      </div>
      {kiosks.data.kiosks.length ? (
        <div className="stack" style={{ gap: 2 }}>
          {kiosks.data.kiosks.map((k) => (
            <div key={k.id} className="list-item" style={{ opacity: k.revoked_at ? 0.5 : 1 }}>
              <div className="stat-icon inline" style={{ '--accent': 'var(--cyan)', '--accent-soft': 'rgba(34,211,238,0.12)' }}>
                <MonitorSmartphone size={19} />
              </div>
              <div className="grow">
                <b>{k.label}</b>
                <div className="tiny muted">
                  {k.branch_name ?? 'All branches'} · paired {ago(k.created_at)} · {k.last_seen ? `last seen ${ago(k.last_seen)}` : 'not used yet'} · {k.scans_today} scans today
                </div>
              </div>
              {k.revoked_at ? <span className="pill red">Unpaired</span> : (
                <button className="btn ghost sm" onClick={() => revoke(k)}><Unplug size={14} /> Unpair</button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty icon={MonitorSmartphone} title="No kiosks yet">Pair a tablet to let players check in on their own.</Empty>
      )}

      {form && (
        <Modal title="Pair a kiosk" onClose={() => setForm(null)} width={460}>
          <form className="stack" onSubmit={pair}>
            <Field label="Name" id="k-label"><input id="k-label" className="input" required placeholder="e.g. Main gate tablet" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
            {active.length > 0 && (
              <Field label="Branch" id="k-branch">
                <select id="k-branch" className="input" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                  {active.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </Field>
            )}
            <button className="btn primary">Create pairing code</button>
          </form>
        </Modal>
      )}
      {paired && (
        <Modal title={`${paired.label} is ready`} onClose={() => setPaired(null)} width={540}>
          <div className="stack" style={{ gap: 12 }}>
            <div className="small muted">Open this link on the tablet, or go to /kiosk and enter the code. The code is shown only once. If it is lost, unpair the kiosk and pair it again.</div>
            <div className="code-box">{paired.token}</div>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn" onClick={() => navigator.clipboard?.writeText(link).then(() => toast('Link copied'))}><Copy size={15} /> Copy kiosk link</button>
              <button className="btn primary" onClick={() => setPaired(null)}>Done</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
