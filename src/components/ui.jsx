import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownRight, ArrowUpRight, Eye, EyeOff, Minus, X } from 'lucide-react'
import { avatarColor, initials, tone } from '../lib/format.js'
import { useT } from '../lib/i18n.jsx'

/** Password field with a show/hide button. Takes the same props as an <input>. */
export function PasswordInput({ className = 'input', ...props }) {
  const { t } = useT()
  const [shown, setShown] = useState(false)
  const label = t(shown ? 'Hide password' : 'Show password')
  return (
    <div className="pw-wrap">
      <input {...props} className={className} type={shown ? 'text' : 'password'} />
      <button type="button" className="pw-toggle" onClick={() => setShown((s) => !s)} aria-label={label} aria-pressed={shown} title={label}>
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

export function ScoreRing({ value, size = 120, stroke = 10, color, label, sublabel, animate = true }) {
  const id = useId()
  const [shown, setShown] = useState(animate ? 0 : value ?? 0)
  useEffect(() => {
    const t = setTimeout(() => setShown(value ?? 0), 60)
    return () => clearTimeout(t)
  }, [value])
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const col = color || tone(value)
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={col} />
            <stop offset="1" stopColor={col} stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, shown) / 100)}
          style={{ transition: 'stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)', filter: `drop-shadow(0 0 6px ${col})` }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div className="num" style={{ fontSize: size * 0.3, lineHeight: 1 }} aria-label={label ? `${label} ${value ?? 'no score'}` : undefined}>
            {value == null ? '—' : Math.round(value)}
            {value != null && <span style={{ fontSize: size * 0.13, opacity: 0.7 }}>%</span>}
          </div>
          {sublabel && <div className="tiny muted" style={{ marginTop: 2 }}>{sublabel}</div>}
        </div>
      </div>
    </div>
  )
}

export function Bar({ value, color }) {
  return (
    <div className="bar" role="meter" aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%`, '--c': color }} />
    </div>
  )
}

export function Avatar({ name, size = 40 }) {
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.42, '--av': avatarColor(name), borderRadius: size * 0.3 }} aria-hidden>
      {initials(name)}
    </div>
  )
}

export function Delta({ value, suffix = '', title }) {
  if (value == null) return <span className="delta flat">—</span>
  const dir = value > 0.05 ? 'up' : value < -0.05 ? 'down' : 'flat'
  const Icon = dir === 'up' ? ArrowUpRight : dir === 'down' ? ArrowDownRight : Minus
  return (
    <span className={`delta ${dir}`} title={title}>
      <Icon size={14} strokeWidth={2.6} />
      {Math.abs(value).toFixed(1)}
      {suffix}
    </span>
  )
}

export function Stat({ label, value, icon: Icon, accent = 'var(--lime)', soft = 'rgba(200,255,46,0.12)', foot }) {
  return (
    <div className="card fade-in">
      {Icon && (
        <div className="stat-icon" style={{ '--accent': accent, '--accent-soft': soft }}>
          <Icon size={19} />
        </div>
      )}
      <div className="stat">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
        {foot && <span className="small muted">{foot}</span>}
      </div>
    </div>
  )
}

export function Spinner() {
  return (
    <div className="center">
      <div className="spinner" role="status" aria-label="Loading" />
    </div>
  )
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="empty">
      {Icon && (
        <div className="ico">
          <Icon size={24} />
        </div>
      )}
      <div style={{ fontWeight: 700, color: 'var(--text)' }}>{title}</div>
      {children && <div className="small" style={{ marginTop: 4 }}>{children}</div>}
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="alert err">
      <div className="grow">
        <div style={{ fontWeight: 700 }}>Couldn’t load this</div>
        <div className="small muted">{error?.message}</div>
      </div>
      {onRetry && (
        <button className="btn sm" onClick={() => onRetry()}>
          Retry
        </button>
      )}
    </div>
  )
}

export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({ title, onClose, children, width }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // Portal to <body> so transformed/animated ancestors can't trap the fixed overlay.
  return createPortal(
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={width ? { width: `min(${width}px, 100%)` } : undefined}>
        <div className="row between mb">
          <h2>{title}</h2>
          <button className="btn ghost icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function PageHead({ eyebrow, title, children }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  )
}
