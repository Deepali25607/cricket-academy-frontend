import { useRef, useState } from 'react'
import { BellRing, DatabaseBackup, Download, HardDriveUpload, KeyRound, MessagesSquare, RotateCcw, Save, ScanFace, SlidersHorizontal, Trash2 } from 'lucide-react'
import { api, download, upload } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { CATS, PLAYING_ROLE, ago, fileSize } from '../lib/format.js'
import { Empty, ErrorBox, Modal, PageHead, Spinner } from '../components/ui.jsx'
import Roles from '../components/Roles.jsx'
import { SubscriptionCard } from '../components/Subscription.jsx'
import { can, hasFeature } from '../lib/perm.js'

const ROLE_ROWS = [['default', 'Default'], ...Object.entries(PLAYING_ROLE)]
const CAT_KEYS = ['batting', 'bowling', 'fielding', 'discipline']
const DISC_KEYS = [
  ['attendance', 'Attendance'],
  ['punctuality', 'Punctuality'],
  ['attitude', 'Attitude & effort'],
  ['drills', 'Drill completion'],
]
const VISIBILITY = [
  ['hidden', 'Hidden', 'Students and parents never see rankings'],
  ['own', 'Own rank only', 'Each player sees only their own position'],
  ['top10', 'Top 10 + own', 'Top 10 in the peer group, plus their own'],
  ['full', 'Full leaderboard', 'Everyone sees the whole peer-group table'],
]

const CHANNELS = [
  ['push', 'Push', 'App notifications on phones'],
  ['email', 'Email', 'Feedback, report cards, leave'],
  ['sms', 'SMS', 'Absences and check-ins'],
  ['whatsapp', 'WhatsApp', 'Absences, report cards, news'],
]

const KIND = { daily: ['lime', 'Daily'], manual: ['cyan', 'Manual'], upload: ['violet', 'Uploaded'], 'pre-restore': ['amber', 'Before restore'] }

/** FR-K08 / NFR-15: database backups, download for off-site copies, and restore. */
function Backups({ schedule, setSchedule }) {
  const toast = useToast()
  const { data, error, reload } = useApi('/backups')
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState(null)
  const [password, setPassword] = useState('')
  const [progress, setProgress] = useState(null)
  const fileRef = useRef(null)

  async function run(fn, ok) {
    setBusy(true)
    try {
      const r = await fn()
      if (ok) toast(typeof ok === 'function' ? ok(r) : ok)
      reload(true)
      return r
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    await run(async () => {
      try {
        return await upload('/backups/upload', fd, setProgress)
      } finally {
        setProgress(null)
      }
    }, (r) => `Checked: ${r.summary.students} players, ${r.summary.evaluations} evaluations. Restore it from the list when ready.`)
  }

  async function restore(e) {
    e.preventDefault()
    const r = await run(() => api(`/backups/${encodeURIComponent(restoring.name)}/restore`, { method: 'POST', body: { password } }))
    if (r) {
      setRestoring(null)
      setPassword('')
      toast(`Restored. A safety copy of the data before the restore was kept (${r.safetyBackup}).`)
      setTimeout(() => window.location.reload(), 1800)
    }
  }

  if (error) return <ErrorBox error={error} onRetry={reload} />
  return (
    <div className="card pad-0 mb">
      <div className="card-head" style={{ padding: '18px 20px 0', flexWrap: 'wrap', gap: 10 }}>
        <h3>
          <DatabaseBackup size={18} color="var(--cyan)" /> Backups
        </h3>
        <div className="row wrap" style={{ gap: 8 }}>
          {data && (
            <span className="small muted">
              Last backup {data.lastBackupAt ? ago(data.lastBackupAt) : 'never'}
            </span>
          )}
          <input ref={fileRef} type="file" accept=".db,.sqlite,application/octet-stream" hidden onChange={onFile} />
          <button className="btn sm" disabled={busy} onClick={() => fileRef.current?.click()}>
            <HardDriveUpload size={14} /> {progress != null ? `${progress}%` : 'Upload'}
          </button>
          <button className="btn primary sm" disabled={busy} onClick={() => run(() => api('/backups', { method: 'POST' }), 'Backup created')}>
            <DatabaseBackup size={14} /> Back up now
          </button>
        </div>
      </div>
      <p className="tiny muted" style={{ padding: '6px 20px 0', margin: 0 }}>
        A backup is taken automatically every day. Download one regularly and keep it off this server. Videos are stored separately and are not in these backups.
      </p>
      {schedule && <div className="row wrap small" style={{ padding: '10px 20px 4px', gap: 6 }}>
        Daily backup from <NumberInput label="Backup hour" max={23} value={schedule.hour} onChange={(v) => setSchedule({ hour: v })} />:00 · keep the last
        <NumberInput label="Daily backups kept" min={3} max={90} value={schedule.keep} onChange={(v) => setSchedule({ keep: v })} /> daily copies
        <span className="tiny faint">(saved with Save changes)</span>
      </div>}
      {!data ? (
        <Spinner />
      ) : !data.backups.length ? (
        <Empty icon={DatabaseBackup} title="No backups yet">The first daily backup runs tonight, or press Back up now.</Empty>
      ) : (
        <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
          <table className="table">
            <thead>
              <tr><th>Backup</th><th>Type</th><th>Size</th><th /></tr>
            </thead>
            <tbody>
              {data.backups.map((b) => (
                <tr key={b.name}>
                  <td>
                    <b className="small">{new Date(b.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</b>
                    <div className="tiny faint">{ago(b.created_at)}</div>
                  </td>
                  <td><span className={`pill ${KIND[b.kind][0]}`}>{KIND[b.kind][1]}</span></td>
                  <td className="small muted">{fileSize(b.size)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button className="btn ghost sm" title="Download" aria-label={`Download backup from ${ago(b.created_at)}`} onClick={() => download(`/backups/${encodeURIComponent(b.name)}/download`).catch((e) => toast(e.message, 'err'))}>
                      <Download size={14} />
                    </button>
                    <button className="btn sm" disabled={busy} onClick={() => setRestoring(b)}>
                      <RotateCcw size={14} /> Restore
                    </button>
                    <button className="btn ghost sm" disabled={busy} title="Delete" aria-label="Delete backup" onClick={() => window.confirm('Delete this backup file?') && run(() => api(`/backups/${encodeURIComponent(b.name)}`, { method: 'DELETE' }), 'Backup deleted')}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {restoring && (
        <Modal title="Restore this backup?" onClose={() => setRestoring(null)} width={480}>
          <form className="stack" onSubmit={restore}>
            <div className="alert err small">
              Everything in the app goes back to how it was on <b>{new Date(restoring.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</b>. Attendance, ratings, messages and accounts added since then are removed. The audit log keeps every entry.
            </div>
            <div className="small muted">A copy of today’s data is saved first, so you can undo this by restoring that copy.</div>
            <div className="field">
              <label htmlFor="rs-pw">Your password</label>
              <input id="rs-pw" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button className="btn danger" disabled={busy}>
              <RotateCcw size={15} /> {busy ? 'Restoring…' : 'Restore backup'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  )
}

const sum = (o) => Object.values(o).reduce((a, b) => a + Number(b || 0), 0)

function NumberInput({ value, onChange, min = 0, max = 100, width = 76, label }) {
  return (
    <input type="number" className="input" aria-label={label} style={{ width, padding: '8px 10px', textAlign: 'center' }} min={min} max={max} value={value} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
  )
}

export default function Settings() {
  const { user } = useAuth()
  // Someone given only roles or backups (e.g. a custom Admin-based role) sees just those parts.
  if (!can(user, 'settings.manage'))
    return (
      <>
        <PageHead eyebrow={user.org?.name ?? 'Academy'} title="Settings" />
        <SubscriptionCard />
        {can(user, 'roles.manage') && <Roles />}
        {can(user, 'backups.manage') && <Backups schedule={null} />}
      </>
    )
  return <FullSettings />
}

function FullSettings() {
  const { data, error, loading, reload } = useApi('/config')
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (loading || !data) return <Spinner />
  return <SettingsForm initial={data.config} />
}

function SettingsForm({ initial }) {
  const toast = useToast()
  const { user, refresh } = useAuth()
  const [cfg, setCfg] = useState(() => structuredClone(initial))
  const [busy, setBusy] = useState(false)
  const set = (patch) => setCfg((c) => ({ ...c, ...patch }))
  const setRole = (role, key, v) => setCfg((c) => ({ ...c, roleWeights: { ...c.roleWeights, [role]: { ...c.roleWeights[role], [key]: v } } }))
  const badRoles = ROLE_ROWS.filter(([r]) => sum(cfg.roleWeights[r]) !== 100)
  const badDisc = sum(cfg.disciplineWeights) !== 100
  const badFace = cfg.face.reviewMatch >= cfg.face.autoMatch
  const setFace = (patch) => setCfg((c) => ({ ...c, face: { ...c.face, ...patch } }))
  const setNotif = (patch) => setCfg((c) => ({ ...c, notifications: { ...c.notifications, ...patch } }))
  const setAuth = (patch) => setCfg((c) => ({ ...c, auth: { ...c.auth, ...patch } }))
  const setMsg = (patch) => setCfg((c) => ({ ...c, messaging: { ...c.messaging, ...patch } }))
  const [words, setWords] = useState(() => initial.messaging.blockedWords.join(', '))
  const social = useApi('/auth/options')

  async function save() {
    setBusy(true)
    try {
      const res = await api('/config', { method: 'PUT', body: { ...cfg, messaging: { ...cfg.messaging, blockedWords: words.split(',') } } })
      setCfg(res.config)
      toast('Settings saved · all scores recalculated')
      refresh()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHead eyebrow={user.org?.name ?? 'Academy'} title="Settings">
        <button className="btn primary" disabled={busy || badRoles.length > 0 || badDisc || badFace} onClick={save}>
          <Save size={16} /> {busy ? 'Saving…' : 'Save changes'}
        </button>
      </PageHead>

      <SubscriptionCard />

      <div className="grid g-2 mb">
        <div className="card stack">
          <h3>Academy</h3>
          <div className="field">
            <label htmlFor="acad">Academy name</label>
            <input id="acad" className="input" value={cfg.academyName} onChange={(e) => set({ academyName: e.target.value })} />
          </div>
          <div className="grid g-2" style={{ gap: 12 }}>
            {[
              ['windowDays', 'Rolling window (days)', 7, 180],
              ['formalWeight', 'Formal assessment weight', 1, 5],
              ['minSessionsForRanking', 'Min sessions to rank', 1, 50],
              ['improvementThreshold', '“Most improved” threshold (pts)', 1, 50],
              ['editLockHours', 'Evaluation edit window (h)', 1, 720],
              ['attendanceLockHours', 'Attendance edit window (h)', 1, 720],
            ].map(([k, label, min, max]) => (
              <div key={k} className="field">
                <label htmlFor={k}>{label}</label>
                <input id={k} type="number" className="input" min={min} max={max} value={cfg[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} />
              </div>
            ))}
          </div>
          <label className="row small" style={{ gap: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={cfg.allowStudentUploads} onChange={(e) => set({ allowStudentUploads: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
            Allow players to upload their own practice videos
          </label>
        </div>

        <div className="card stack">
          <h3>Ranking visibility for players & parents</h3>
          {VISIBILITY.map(([v, label, desc]) => (
            <label key={v} className="list-item" style={{ cursor: 'pointer', border: `1px solid ${cfg.rankingVisibility === v ? 'rgba(200,255,46,.45)' : 'var(--line)'}`, background: cfg.rankingVisibility === v ? 'rgba(200,255,46,.06)' : undefined }}>
              <input type="radio" name="vis" checked={cfg.rankingVisibility === v} onChange={() => set({ rankingVisibility: v })} style={{ accentColor: '#c8ff2e' }} />
              <div>
                <b>{label}</b>
                <div className="tiny muted">{desc}</div>
              </div>
            </label>
          ))}
          <div className="divider" style={{ margin: '4px 0' }} />
          <h3>Needs-attention rules</h3>
          <div className="row wrap small" style={{ gap: 14 }}>
            <span className="row">Overall below <NumberInput label="Overall below" value={cfg.needsAttention.overallBelow} onChange={(v) => set({ needsAttention: { ...cfg.needsAttention, overallBelow: v } })} />%</span>
            <span className="row">Drop over <NumberInput label="Decline above" value={cfg.needsAttention.declineAbove} onChange={(v) => set({ needsAttention: { ...cfg.needsAttention, declineAbove: v } })} />pts</span>
            <span className="row">Attendance below <NumberInput label="Attendance below" value={cfg.needsAttention.attendanceBelow} onChange={(v) => set({ needsAttention: { ...cfg.needsAttention, attendanceBelow: v } })} />%</span>
          </div>
          <div className="label" style={{ marginTop: 6 }}>Coach calibration (§8.7)</div>
          <div className="row wrap small" style={{ gap: 14 }}>
            <span className="row">Flag coaches ±<NumberInput label="Calibration flag points" min={1} max={30} value={cfg.calibration.flagPoints} onChange={(v) => set({ calibration: { ...cfg.calibration, flagPoints: v } })} />pts from colleagues</span>
            <span className="row">over the last <NumberInput label="Calibration window days" min={14} max={365} value={cfg.calibration.windowDays} onChange={(v) => set({ calibration: { ...cfg.calibration, windowDays: v } })} />days</span>
            <span className="row">Unlock approved edits for <NumberInput label="Edit unlock hours" min={1} max={168} value={cfg.editUnlockHours} onChange={(v) => set({ editUnlockHours: v })} />h</span>
          </div>
        </div>
      </div>

      <div className="grid g-2 mb">
        <div className="card stack">
          <h3>
            <ScanFace size={18} color="var(--lime)" /> Attendance & face check-in
          </h3>
          <div className="row wrap small" style={{ gap: 14 }}>
            <span className="row">Late after <NumberInput label="Late grace minutes" max={120} value={cfg.lateGraceMinutes} onChange={(v) => set({ lateGraceMinutes: v })} />min</span>
            <span className="row">Alert after <NumberInput label="Consecutive absences" min={1} max={20} value={cfg.absenceAlert.consecutive} onChange={(v) => set({ absenceAlert: { ...cfg.absenceAlert, consecutive: v } })} />absences in a row</span>
            <span className="row">Weekly alert below <NumberInput label="Attendance alert below" value={cfg.absenceAlert.belowPct} onChange={(v) => set({ absenceAlert: { ...cfg.absenceAlert, belowPct: v } })} />%</span>
          </div>
          <div className="divider" style={{ margin: '4px 0' }} />
          <label className="row small" style={{ gap: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={cfg.face.enabled} onChange={(e) => setFace({ enabled: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
            Enable face-recognition check-in (needs parent consent per player)
          </label>
          <div className="row wrap small" style={{ gap: 14, opacity: cfg.face.enabled ? 1 : 0.5 }}>
            <span className="row">Auto-mark at <NumberInput label="Auto-match similarity" min={30} max={99} value={Math.round(cfg.face.autoMatch * 100)} onChange={(v) => setFace({ autoMatch: v / 100 })} />%</span>
            <span className="row">Coach confirms from <NumberInput label="Review similarity" min={20} max={99} value={Math.round(cfg.face.reviewMatch * 100)} onChange={(v) => setFace({ reviewMatch: v / 100 })} />%</span>
            <span className="row">Min liveness <NumberInput label="Minimum liveness" value={Math.round(cfg.face.minLiveness * 100)} onChange={(v) => setFace({ minLiveness: v / 100 })} />%</span>
            <span className="row">Delete unused templates after <NumberInput label="Template retention days" min={7} max={730} value={cfg.face.inactivityDeleteDays} onChange={(v) => setFace({ inactivityDeleteDays: v })} />days</span>
            <span className="row">Kiosk min liveness <NumberInput label="Kiosk minimum liveness" value={Math.round(cfg.face.kioskMinLiveness * 100)} onChange={(v) => setFace({ kioskMinLiveness: v / 100 })} />%</span>
            <span className="row">Accept offline scans up to <NumberInput label="Offline scan window hours" min={1} max={72} value={cfg.face.offlineMaxHours} onChange={(v) => setFace({ offlineMaxHours: v })} />h old</span>
          </div>
          {badFace && <div className="tiny" style={{ color: 'var(--red)' }}>The confirm threshold must be lower than the auto-mark threshold.</div>}
          <div className="tiny muted">Higher auto-mark means fewer wrong check-ins but more coach confirmations.</div>
        </div>

        <div className="card stack">
          <h3>
            <BellRing size={18} color="var(--amber)" /> Notifications
          </h3>
          <div className="grid g-2" style={{ gap: 8 }}>
            {CHANNELS.map(([k, label, desc]) => (
              <label key={k} className="list-item" style={{ cursor: 'pointer', border: `1px solid ${cfg.notifications[k] ? 'rgba(200,255,46,.45)' : 'var(--line)'}` }}>
                <input type="checkbox" checked={cfg.notifications[k]} onChange={(e) => setNotif({ [k]: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
                <div>
                  <b>{label}</b>
                  <div className="tiny muted">{desc}</div>
                </div>
              </label>
            ))}
          </div>
          <div className="row wrap small" style={{ gap: 14 }}>
            <span className="row">Report cards on day <NumberInput label="Monthly report day" min={1} max={28} value={cfg.notifications.monthlyReportDay} onChange={(v) => setNotif({ monthlyReportDay: v })} />of the month</span>
            <span className="row">Remind coaches at <NumberInput label="Evaluation reminder hour" max={23} value={cfg.notifications.evaluationReminderHour} onChange={(v) => setNotif({ evaluationReminderHour: v })} />:00</span>
          </div>
          <div className="tiny muted">SMS and WhatsApp need a provider account (e.g. MSG91, Gupshup). Until one is connected, messages are logged, not sent.</div>
        </div>
      </div>

      <div className="grid g-2 mb">
        <div className="card stack">
          <h3>
            <KeyRound size={18} color="var(--lime)" /> Sign-in & security
          </h3>
          <label className="row small" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={cfg.auth.otpLogin} onChange={(e) => setAuth({ otpLogin: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
            Allow sign-in with mobile number + SMS code
          </label>
          <span className="row small" style={{ opacity: cfg.auth.otpLogin ? 1 : 0.5 }}>
            Codes expire after <NumberInput label="SMS code minutes" min={2} max={15} value={cfg.auth.otpMinutes} onChange={(v) => setAuth({ otpMinutes: v })} />minutes
          </span>
          {hasFeature(user, 'social_login') && (
            <>
          <label className="row small" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={cfg.auth.socialLogin} onChange={(e) => setAuth({ socialLogin: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
            Allow sign-in with Google or Apple
          </label>
          <div className="tiny muted" style={{ marginTop: -6 }}>
            {social.data
              ? social.data.social.google || social.data.social.apple || !cfg.auth.socialLogin
                ? `Set up: ${[social.data.social.google && 'Google', social.data.social.apple && 'Apple'].filter(Boolean).join(' and ') || 'switched off'}. Only people who already have an account can sign in this way.`
                : 'Not set up yet: add GOOGLE_CLIENT_ID and/or APPLE_CLIENT_ID to the server settings (see README).'
              : null}
          </div>
            </>
          )}
          <label className="row small" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={cfg.auth.requireAdminMfa} onChange={(e) => setAuth({ requireAdminMfa: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
            Require two-step sign-in (authenticator app) for Admins
          </label>
          <div className="tiny muted">Admins without it are asked to set it up at their next visit. Turn it on for your own account first, in Account & security.</div>
        </div>

        <div className="card stack">
          <h3>
            <MessagesSquare size={18} color="var(--cyan)" /> Parent ↔ coach messages
          </h3>
          <label className="row small" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={cfg.messaging.enabled} onChange={(e) => setMsg({ enabled: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
            Parents can message their child’s coaches
          </label>
          <label className="row small" style={{ cursor: 'pointer', opacity: cfg.messaging.enabled ? 1 : 0.5 }}>
            <input type="checkbox" checked={cfg.messaging.holdContactDetails} onChange={(e) => setMsg({ holdContactDetails: e.target.checked })} style={{ accentColor: '#c8ff2e', width: 16, height: 16 }} />
            Hold messages with phone numbers, emails or links for an Admin to check
          </label>
          <div className="field">
            <label htmlFor="blocked">Always hold messages containing (comma-separated)</label>
            <input id="blocked" className="input" value={words} onChange={(e) => setWords(e.target.value)} />
          </div>
        </div>
      </div>

      {can(user, 'roles.manage') && <Roles />}

      {can(user, 'backups.manage') && <Backups schedule={cfg.backup} setSchedule={(patch) => setCfg((c) => ({ ...c, backup: { ...c.backup, ...patch } }))} />}

      <div className="card pad-0 mb">
        <div className="card-head" style={{ padding: '18px 20px 0' }}>
          <h3>
            <SlidersHorizontal size={18} color="var(--lime)" /> Overall score weights by playing role
          </h3>
          <span className="small muted">Each row must total 100%</span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Role</th>
                {CAT_KEYS.map((k) => (
                  <th key={k} style={{ color: CATS[k].hex }}>{CATS[k].label}</th>
                ))}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_ROWS.map(([role, label]) => {
                const total = sum(cfg.roleWeights[role])
                return (
                  <tr key={role}>
                    <td><b>{label}</b></td>
                    {CAT_KEYS.map((k) => (
                      <td key={k}>
                        <NumberInput label={`${label} ${k}`} value={cfg.roleWeights[role][k]} onChange={(v) => setRole(role, k, v)} />
                      </td>
                    ))}
                    <td>
                      <span className={`pill ${total === 100 ? 'lime' : 'red'}`}>{total}%</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3 style={{ color: CATS.discipline.hex }}>Discipline & consistency score</h3>
          <span className={`pill ${badDisc ? 'red' : 'lime'}`}>{sum(cfg.disciplineWeights)}%</span>
        </div>
        <div className="row wrap" style={{ gap: 18 }}>
          {DISC_KEYS.map(([k, label]) => (
            <span key={k} className="row small">
              {label}
              <NumberInput label={label} value={cfg.disciplineWeights[k]} onChange={(v) => set({ disciplineWeights: { ...cfg.disciplineWeights, [k]: v } })} />%
            </span>
          ))}
        </div>
      </div>
    </>
  )
}
