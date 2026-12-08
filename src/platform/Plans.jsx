import { useState } from 'react'
import { Check, Layers, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useToast } from '../lib/toast.jsx'
import { limitText, money, period } from '../lib/plans.js'
import { Empty, ErrorBox, Modal, PageHead, Spinner } from '../components/ui.jsx'

const BLANK = {
  name: '',
  code: '',
  description: '',
  price: 0,
  billing_months: 1,
  trial_days: 14,
  features: [],
  limits: { players: '', staff: '', branches: '', storageGb: '' },
  is_active: true,
  sort: 0,
}

/** Create or edit a plan: price, billing period, trial, features, limits and whether it is offered. */
function PlanForm({ plan, meta, onClose, onSaved }) {
  const toast = useToast()
  const editing = Boolean(plan?.id)
  const [f, setF] = useState(() => {
    const p = plan ?? BLANK
    return { ...p, limits: Object.fromEntries(meta.limits.map((l) => [l.key, p.limits[l.key] ?? ''])) }
  })
  const [busy, setBusy] = useState(false)
  const toggle = (key) => setF((x) => ({ ...x, features: x.features.includes(key) ? x.features.filter((k) => k !== key) : [...x.features, key] }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const body = {
      ...f,
      price: Number(f.price),
      billing_months: Number(f.billing_months),
      trial_days: Number(f.trial_days),
      sort: Number(f.sort) || 0,
      // Empty means unlimited.
      limits: Object.fromEntries(Object.entries(f.limits).map(([k, v]) => [k, v === '' ? null : Number(v)])),
    }
    try {
      await api(editing ? `/platform/plans/${plan.id}` : '/platform/plans', { method: editing ? 'PUT' : 'POST', body })
      toast(editing ? `${f.name} saved${plan.academies ? ` · features and limits apply to ${plan.academies} ${plan.academies === 1 ? 'academy' : 'academies'} now; price from their next renewal` : ''}` : `${f.name} created`)
      onSaved()
    } catch (err) {
      toast(err.message, 'err')
      setBusy(false)
    }
  }

  return (
    <Modal title={editing ? `Edit ${plan.name}` : 'New plan'} onClose={onClose} width={640}>
      <form className="stack" onSubmit={submit}>
        <div className="grid g-3" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="pl-name">Name</label>
            <input id="pl-name" className="input" maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="pl-code">Code</label>
            <input id="pl-code" className="input" maxLength={30} placeholder="from the name" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="pl-sort">Display order</label>
            <input id="pl-sort" type="number" className="input" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="pl-desc">Description</label>
          <input id="pl-desc" className="input" maxLength={300} value={f.description ?? ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </div>
        <div className="grid g-3" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="pl-price">Price (₹ per period)</label>
            <input id="pl-price" type="number" min={0} className="input" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="pl-months">Billing period</label>
            <select id="pl-months" className="input" value={f.billing_months} onChange={(e) => setF({ ...f, billing_months: Number(e.target.value) })}>
              {meta.billingMonths.map((m) => (
                <option key={m} value={m}>
                  {m === 1 ? 'Monthly' : m === 12 ? 'Yearly' : `Every ${m} months`}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pl-trial">Free trial (days, 0 = none)</label>
            <input id="pl-trial" type="number" min={0} max={90} className="input" value={f.trial_days} onChange={(e) => setF({ ...f, trial_days: e.target.value })} />
          </div>
        </div>

        <div className="label">Limits (leave empty for unlimited)</div>
        <div className="grid g-4" style={{ gap: 12 }}>
          {meta.limits.map((l) => (
            <div key={l.key} className="field">
              <label htmlFor={`pl-l-${l.key}`}>{l.label}</label>
              <input id={`pl-l-${l.key}`} type="number" min={0} className="input" placeholder="Unlimited" value={f.limits[l.key]} onChange={(e) => setF({ ...f, limits: { ...f.limits, [l.key]: e.target.value } })} />
            </div>
          ))}
        </div>

        <div className="label">Features (core coaching is in every plan)</div>
        <div className="grid g-2" style={{ gap: 8 }}>
          {meta.features.map((x) => (
            <label key={x.key} className="list-item" style={{ cursor: 'pointer', border: `1px solid ${f.features.includes(x.key) ? 'rgba(200,255,46,.45)' : 'var(--line)'}` }}>
              <input type="checkbox" checked={f.features.includes(x.key)} onChange={() => toggle(x.key)} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
              <div>
                <b className="small">{x.label}</b>
                <div className="tiny muted">{x.description}</div>
              </div>
            </label>
          ))}
        </div>

        <label className="row small" style={{ cursor: 'pointer', gap: 8 }}>
          <input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} style={{ accentColor: '#c8ff2e' }} />
          Offered: can be chosen for new academies and plan changes (academies already on it keep it)
        </label>
        <button className="btn primary" disabled={busy}>
          {editing ? 'Save plan' : 'Create plan'}
        </button>
      </form>
    </Modal>
  )
}

export default function Plans() {
  const toast = useToast()
  const { data, error, reload } = useApi('/platform/plans')
  const [editing, setEditing] = useState(null)
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!data) return <Spinner />
  const { plans, features, limits } = data

  async function remove(p) {
    if (!window.confirm(`Delete the ${p.name} plan?`)) return
    try {
      await api(`/platform/plans/${p.id}`, { method: 'DELETE' })
      toast(`${p.name} deleted`)
      reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  return (
    <>
      <PageHead eyebrow="Super Admin" title="Subscription plans">
        <button className="btn primary" onClick={() => setEditing({})}>
          <Plus size={16} /> New plan
        </button>
      </PageHead>
      {!plans.length ? (
        <Empty icon={Layers} title="No plans yet" />
      ) : (
        <div className="grid g-3 mb">
          {plans.map((p) => (
            <div key={p.id} className="card stack" style={{ opacity: p.is_active ? 1 : 0.65 }}>
              <div className="row between">
                <h3 style={{ margin: 0 }}>{p.name}</h3>
                <div className="row" style={{ gap: 4 }}>
                  {!p.is_active && <span className="pill">Not offered</span>}
                  <button className="btn ghost sm" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}>
                    <Pencil size={14} />
                  </button>
                  {p.academies === 0 && (
                    <button className="btn ghost sm" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <span style={{ fontSize: 26, fontWeight: 800 }}>{money(p.price, p.currency)}</span>
                <span className="muted small"> / {period(p.billing_months)}</span>
              </div>
              {p.description && <div className="small muted">{p.description}</div>}
              <div className="tiny muted">
                {p.trial_days ? `${p.trial_days}-day free trial` : 'No trial'} · {p.academies} {p.academies === 1 ? 'academy' : 'academies'}
              </div>
              <div className="divider" style={{ margin: '2px 0' }} />
              <div className="stack" style={{ gap: 4 }}>
                {limits.map((l) => (
                  <div key={l.key} className="row between small">
                    <span className="muted">{l.label}</span>
                    <b>{limitText(p.limits[l.key], l.key)}</b>
                  </div>
                ))}
              </div>
              <div className="divider" style={{ margin: '2px 0' }} />
              <div className="stack" style={{ gap: 4 }}>
                {features.map((x) => {
                  const on = p.features.includes(x.key)
                  return (
                    <div key={x.key} className="row small" style={{ gap: 6, opacity: on ? 1 : 0.45 }}>
                      {on ? <Check size={14} color="var(--lime)" /> : <Minus size={14} />} {x.label}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && (
        <PlanForm
          plan={editing.id ? editing : null}
          meta={data}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload(true)
          }}
        />
      )}
    </>
  )
}
