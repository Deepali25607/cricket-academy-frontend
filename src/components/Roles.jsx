import { Fragment, useState } from 'react'
import { Plus, Save, ShieldCheck, Trash2, Undo2 } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { useAuth } from '../lib/auth.jsx'
import { hasFeature } from '../lib/perm.js'
import { ROLE_LABEL } from '../lib/format.js'
import { ErrorBox, Modal, Spinner } from './ui.jsx'

const CUSTOM_BASES = ['admin', 'manager', 'coach']

function NewRole({ permissions, roles, onClose, onCreated }) {
  const toast = useToast()
  const [f, setF] = useState({ name: '', base_role: 'admin', description: '' })
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    // Start from what the built-in role has today; adjust in the table afterwards.
    const start = roles.find((r) => r.builtin && r.base_role === f.base_role)?.permissions ?? []
    try {
      await api('/roles', { method: 'POST', body: { ...f, permissions: start } })
      toast(`“${f.name}” created. Tick or untick its permissions below.`)
      onCreated()
    } catch (err) {
      toast(err.message, 'err')
      setBusy(false)
    }
  }

  return (
    <Modal title="New role" onClose={onClose} width={460}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="nr-name">Name</label>
          <input id="nr-name" className="input" maxLength={40} placeholder="e.g. Front office, Assistant coach" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        </div>
        <div className="field">
          <label htmlFor="nr-base">Based on</label>
          <select id="nr-base" className="input" value={f.base_role} onChange={(e) => setF({ ...f, base_role: e.target.value })}>
            {CUSTOM_BASES.map((b) => (
              <option key={b} value={b}>{ROLE_LABEL[b]}</option>
            ))}
          </select>
          <div className="tiny muted" style={{ marginTop: 4 }}>
            The base role decides whose records people in this role can see (e.g. a coach-based role only sees its own batches). Of the {permissions.filter((p) => p.ceiling.includes(f.base_role)).length} permissions a {ROLE_LABEL[f.base_role]} can hold, it starts with the same ones as {ROLE_LABEL[f.base_role]}.
          </div>
        </div>
        <div className="field">
          <label htmlFor="nr-desc">Description (optional)</label>
          <input id="nr-desc" className="input" maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </div>
        <button className="btn primary" disabled={busy}>
          <Plus size={15} /> Create role
        </button>
      </form>
    </Modal>
  )
}

/** FR-A06: the academy's Admin edits permissions of built-in roles and creates custom ones. */
export default function Roles() {
  const toast = useToast()
  const { user } = useAuth()
  const customAllowed = hasFeature(user, 'custom_roles')
  const { data, error, reload } = useApi('/roles')
  const [edits, setEdits] = useState({})
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(null)

  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Spinner />
  const { roles, permissions } = data
  const groups = [...new Set(permissions.map((p) => p.group))]
  const current = (r) => edits[r.id] ?? r.permissions
  const dirty = (r) => edits[r.id] && (edits[r.id].length !== r.permissions.length || edits[r.id].some((k) => !r.permissions.includes(k)))
  const toggle = (r, key) => {
    const set = new Set(current(r))
    if (set.has(key)) set.delete(key)
    else set.add(key)
    setEdits((e) => ({ ...e, [r.id]: [...set] }))
  }

  async function save(r) {
    setBusy(r.id)
    try {
      await api(`/roles/${r.id}`, { method: 'PUT', body: { name: r.name, description: r.description, permissions: current(r) } })
      toast(`${r.name} saved${r.users ? ` · applies to ${r.users} ${r.users === 1 ? 'person' : 'people'} straight away` : ''}`)
      setEdits(({ [r.id]: _drop, ...rest }) => rest)
      reload(true)
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(null)
    }
  }

  async function remove(r) {
    if (!window.confirm(`Delete the “${r.name}” role? ${r.users ? `${r.users} ${r.users === 1 ? 'person goes' : 'people go'} back to plain ${ROLE_LABEL[r.base_role]}.` : ''}`)) return
    try {
      await api(`/roles/${r.id}`, { method: 'DELETE' })
      toast(`${r.name} deleted`)
      reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  // Players can only ever have their built-in access, so they get no column.
  const cols = roles.filter((r) => r.base_role !== 'student')

  return (
    <div className="card pad-0 mb">
      <div className="card-head" style={{ padding: '18px 20px 0', flexWrap: 'wrap', gap: 10 }}>
        <h3>
          <ShieldCheck size={18} color="var(--violet)" /> Roles & permissions
        </h3>
        {customAllowed ? (
          <button className="btn sm" onClick={() => setCreating(true)}>
            <Plus size={14} /> New role
          </button>
        ) : (
          <span className="tiny muted">Custom roles are not in your plan</span>
        )}
      </div>
      <p className="tiny muted" style={{ padding: '6px 20px 0', margin: 0 }}>
        Each role is based on Player, Parent, Coach, Admin or Manager. The base decides whose records people see; the ticks decide what they can do. “—” means that base role can never have it. The built-in Admin always has everything your plan includes and can't be changed; make an Admin-based custom role for a narrower admin. Changes apply at once and are audited.
      </p>
      <div className="table-wrap">
        <table className="table perm-table">
          <thead>
            <tr>
              <th>Permission</th>
              {cols.map((r) => (
                <th key={r.id}>
                  <div>{r.name}</div>
                  <div className="tiny faint" style={{ fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>
                    {r.fixed ? 'full access' : r.builtin ? 'built-in' : `${ROLE_LABEL[r.base_role]}-based`} · {r.users} {r.users === 1 ? 'person' : 'people'}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g}>
                <tr className="group">
                  <td colSpan={cols.length + 1}>{g}</td>
                </tr>
                {permissions
                  .filter((p) => p.group === g)
                  .map((p) => (
                    <tr key={p.key}>
                      <td>
                        <b className="small">{p.label}</b>
                        <div className="tiny muted">{p.description}</div>
                      </td>
                      {cols.map((r) => (
                        <td key={r.id}>
                          {p.ceiling.includes(r.base_role) ? (
                            <input type="checkbox" checked={current(r).includes(p.key)} disabled={r.fixed} onChange={() => toggle(r, p.key)} aria-label={`${r.name}: ${p.label}`} />
                          ) : (
                            <span className="na" title={`A ${ROLE_LABEL[r.base_role]} role can't have this`}>—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
              </Fragment>
            ))}
            <tr>
              <td />
              {cols.map((r) => (
                <td key={r.id}>
                  <div className="row" style={{ gap: 4, justifyContent: 'center' }}>
                    {dirty(r) ? (
                      <>
                        <button className="btn primary sm" disabled={busy === r.id} onClick={() => save(r)}>
                          <Save size={13} /> Save
                        </button>
                        <button className="btn ghost sm" title="Undo changes" aria-label={`Undo changes to ${r.name}`} onClick={() => setEdits(({ [r.id]: _drop, ...rest }) => rest)}>
                          <Undo2 size={13} />
                        </button>
                      </>
                    ) : !r.builtin ? (
                      <button className="btn ghost sm" title="Delete role" aria-label={`Delete ${r.name}`} onClick={() => remove(r)}>
                        <Trash2 size={13} />
                      </button>
                    ) : null}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {creating && (
        <NewRole
          permissions={permissions}
          roles={roles}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false)
            reload(true)
          }}
        />
      )}
    </div>
  )
}
