export const CATS = {
  overall: { label: 'Overall', color: 'var(--overall)', hex: '#ffb020' },
  batting: { label: 'Batting', color: 'var(--bat)', hex: '#c8ff2e' },
  bowling: { label: 'Bowling', color: 'var(--bowl)', hex: '#ff4d6d' },
  fielding: { label: 'Fielding', color: 'var(--field)', hex: '#22d3ee' },
  discipline: { label: 'Discipline', color: 'var(--disc)', hex: '#a78bfa' },
}

export const DISCIPLINES = ['batting', 'bowling', 'fielding']

export const ROLE_LABEL = {
  student: 'Player',
  parent: 'Parent',
  coach: 'Coach',
  admin: 'Admin',
  manager: 'Manager',
  super_admin: 'Platform owner',
}

export const PLAYING_ROLE = {
  batsman: 'Batter',
  bowler: 'Bowler',
  'all-rounder': 'All-rounder',
  'wicket-keeper': 'Wicket-keeper',
}

export const pct = (v, digits = 0) => (v == null ? '—' : `${Number(v).toFixed(digits)}%`)
export const score = (v) => (v == null ? '—' : Math.round(v))

const asDate = (d) => (d.length === 10 ? new Date(`${d}T12:00:00`) : new Date(d))

export const fmtDate = (d, opts = { day: 'numeric', month: 'short' }) => (d ? asDate(d).toLocaleDateString('en-IN', opts) : '—')
export const fmtDay = (d) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' })
export const fmtTime = (t) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

export function ago(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`
  return fmtDate(iso)
}

export const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const addDaysStr = (dateStr, n) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const x = new Date(y, m - 1, d + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

const AVATAR_COLORS = ['#c8ff2e', '#22d3ee', '#ffb020', '#a78bfa', '#ff4d6d', '#34d399', '#f472b6']
export const avatarColor = (name = '') => AVATAR_COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length]

export const tone = (v) => (v == null ? 'var(--faint)' : v >= 80 ? 'var(--lime)' : v >= 65 ? 'var(--cyan)' : v >= 50 ? 'var(--amber)' : 'var(--red)')

export const cap = (s = '') => s.charAt(0).toUpperCase() + s.slice(1)

export const fileSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`)
