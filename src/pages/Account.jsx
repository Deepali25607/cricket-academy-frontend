import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Copy, Download, KeyRound, Link2, LockKeyhole, LogOut, ShieldAlert, ShieldCheck, Smartphone, Unlink } from 'lucide-react'
import { api, setToken } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { hasFeature } from '../lib/perm.js'
import { useToast } from '../lib/toast.jsx'
import { useT } from '../lib/i18n.jsx'
import { ROLE_LABEL, fmtDate } from '../lib/format.js'
import { Avatar, Modal, PageHead, Spinner } from '../components/ui.jsx'
import { AppleButton, GoogleButton } from '../components/Social.jsx'
import { BrandMark } from '../components/Layout.jsx'

/** Scannable otpauth:// QR, drawn on the device; the secret never leaves the browser in an image request. */
function Qr({ text }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let alive = true
    QRCode.toDataURL(text, { margin: 1, width: 220, color: { dark: '#0b1210', light: '#ffffff' } }).then((u) => alive && setSrc(u))
    return () => {
      alive = false
    }
  }, [text])
  return src ? <img src={src} width={200} height={200} alt="QR code for your authenticator app" className="qr" /> : <div className="qr" />
}

function RecoveryCodes({ codes, onDone }) {
  const { t } = useT()
  const toast = useToast()
  const text = codes.join('\n')
  const save = () => {
    const url = URL.createObjectURL(new Blob([`Cover Drive recovery codes\nEach code works once.\n\n${text}\n`], { type: 'text/plain' }))
    Object.assign(document.createElement('a'), { href: url, download: 'cover-drive-recovery-codes.txt' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  return (
    <div className="stack">
      <div className="alert">
        <ShieldAlert size={18} color="var(--amber)" />
        <span className="small">{t('Save these recovery codes somewhere safe. Each one works once if you lose your phone. They will not be shown again.')}</span>
      </div>
      <div className="code-grid">
        {codes.map((c) => (
          <code key={c}>{c}</code>
        ))}
      </div>
      <div className="row wrap">
        <button className="btn sm" onClick={() => navigator.clipboard?.writeText(text).then(() => toast(t('Copied')))}>
          <Copy size={14} /> {t('Copy')}
        </button>
        <button className="btn sm" onClick={save}>
          <Download size={14} /> {t('Download')}
        </button>
        <button className="btn primary sm" style={{ marginLeft: 'auto' }} onClick={onDone}>
          {t('I have saved them')}
        </button>
      </div>
    </div>
  )
}

/** Turn on two-step sign-in: scan, confirm a code, save recovery codes. */
export function MfaSetup({ onDone }) {
  const { t } = useT()
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/auth/mfa/setup', { method: 'POST' })
      .then(setSetup)
      .catch((e) => setError(e.message))
  }, [])

  async function enable(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api('/auth/mfa/enable', { method: 'POST', body: { code } })
      setCodes(r.recoveryCodes)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (codes) return <RecoveryCodes codes={codes} onDone={onDone} />
  if (!setup) return error ? <div className="alert err small">{error}</div> : <Spinner />
  return (
    <form className="stack" onSubmit={enable}>
      <ol className="steps small">
        <li>{t('Install an authenticator app such as Google Authenticator, Microsoft Authenticator or Authy.')}</li>
        <li>{t('Scan this QR code with the app.')}</li>
        <li>{t('Type the 6-digit code the app shows.')}</li>
      </ol>
      <div className="row wrap" style={{ gap: 18, alignItems: 'center' }}>
        <Qr text={setup.uri} />
        <div className="grow" style={{ minWidth: 180 }}>
          <div className="tiny muted">{t("Can't scan? Enter this key:")}</div>
          <code className="secret">{setup.secret.match(/.{1,4}/g).join(' ')}</code>
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="mfa-code">{t('6-digit code')}</label>
            <input id="mfa-code" className="input code-input" inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </div>
        </div>
      </div>
      {error && <div className="alert err small" role="alert">{error}</div>}
      <button className="btn primary" disabled={busy || code.length !== 6}>
        <ShieldCheck size={16} /> {busy ? t('Checking…') : t('Turn on two-step sign-in')}
      </button>
    </form>
  )
}

function TwoStepCard() {
  const { t } = useT()
  const toast = useToast()
  const { data, reload } = useApi('/auth/mfa')
  const [open, setOpen] = useState(false)
  const [disabling, setDisabling] = useState(false)
  const [password, setPassword] = useState('')

  if (!data) return null
  if (!data.allowed) return null

  async function disable(e) {
    e.preventDefault()
    try {
      await api('/auth/mfa/disable', { method: 'POST', body: { password } })
      toast(t('Two-step sign-in is off'))
      setDisabling(false)
      setPassword('')
      reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <KeyRound size={18} color="var(--lime)" /> {t('Two-step sign-in')}
        </h3>
        <span className={`pill ${data.enabled ? 'lime' : 'amber'}`}>{data.enabled ? t('On') : t('Off')}</span>
      </div>
      <p className="small muted" style={{ marginTop: 0 }}>
        {t('After your password or SMS code, you also enter a code from an authenticator app. Someone who learns your password still cannot get in.')}
      </p>
      {data.enabled ? (
        <div className="row wrap between">
          <span className="small">
            {t('On since')} {fmtDate(data.enabledAt.slice(0, 10))} · {data.recoveryLeft} {t('recovery codes left')}
          </span>
          {data.required ? (
            <span className="tiny muted">{t('Required for admins by your academy')}</span>
          ) : (
            <button className="btn ghost sm" onClick={() => setDisabling(true)}>
              {t('Turn off')}
            </button>
          )}
        </div>
      ) : (
        <button className="btn primary sm" onClick={() => setOpen(true)}>
          <Smartphone size={15} /> {t('Set up')}
        </button>
      )}
      {open && (
        <Modal title={t('Set up two-step sign-in')} onClose={() => { setOpen(false); reload(true) }} width={560}>
          <MfaSetup onDone={() => { setOpen(false); toast(t('Two-step sign-in is on')); reload(true) }} />
        </Modal>
      )}
      {disabling && (
        <Modal title={t('Turn off two-step sign-in')} onClose={() => setDisabling(false)} width={420}>
          <form className="stack" onSubmit={disable}>
            <div className="field">
              <label htmlFor="pw-off">{t('Confirm your password')}</label>
              <input id="pw-off" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button className="btn danger">{t('Turn off')}</button>
          </form>
        </Modal>
      )}
    </div>
  )
}

/** Connect Google or Apple so either can be used to sign in (needed for Apple's "Hide my email"). */
function ConnectedCard() {
  const { t } = useT()
  const toast = useToast()
  const { data, reload } = useApi('/auth/oauth/links')
  if (!data || !data.enabled || (!data.providers.google && !data.providers.apple)) return null
  const linked = (p) => data.links.find((l) => l.provider === p)

  async function link(provider, idToken, nonceToken) {
    try {
      await api(`/auth/oauth/${provider}/link`, { method: 'POST', body: { idToken, nonceToken } })
      toast(provider === 'google' ? t('Google connected') : t('Apple connected'))
      reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }
  async function unlink(provider) {
    try {
      await api(`/auth/oauth/${provider}`, { method: 'DELETE' })
      toast(t('Disconnected'))
      reload(true)
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  const rows = [
    ['google', 'Google', data.providers.google],
    ['apple', 'Apple', data.providers.apple],
  ].filter(([, , cfg]) => cfg)

  return (
    <div className="card">
      <div className="card-head">
        <h3>
          <Link2 size={18} color="var(--cyan)" /> {t('Connected accounts')}
        </h3>
      </div>
      <p className="small muted" style={{ marginTop: 0 }}>
        {t('Sign in with Google or Apple instead of a password. Google and Apple accounts using your academy email connect on first use; connect others here.')}
      </p>
      <div className="stack" style={{ gap: 12 }}>
        {rows.map(([key, label, cfg]) => {
          const l = linked(key)
          return (
            <div key={key} className="row between wrap" style={{ gap: 10 }}>
              <div>
                <b>{label}</b>
                <div className="tiny muted">{l ? `${l.email ?? t('Connected')}${l.last_used_at ? ` · ${t('last used')} ${fmtDate(l.last_used_at.slice(0, 10))}` : ''}` : t('Not connected')}</div>
              </div>
              {l ? (
                <button className="btn ghost sm" onClick={() => unlink(key)}>
                  <Unlink size={14} /> {t('Disconnect')}
                </button>
              ) : key === 'google' ? (
                <div style={{ width: 240 }}>
                  <GoogleButton clientId={cfg.clientId} onToken={link} onError={(m) => toast(m, 'err')} text="continue_with" />
                </div>
              ) : (
                <div style={{ width: 240 }}>
                  <AppleButton clientId={cfg.clientId} redirectUri={cfg.redirectUri} onToken={link} onError={(m) => toast(m, 'err')} label={t('Connect Apple')} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PasswordCard() {
  const { t } = useT()
  const toast = useToast()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    if (form.newPassword !== form.confirm) return toast(t('The new passwords do not match'), 'err')
    setBusy(true)
    try {
      // Other devices are signed out; keep this one signed in with the fresh session.
      const r = await api('/auth/change-password', { method: 'POST', body: form })
      if (r.token) setToken(r.token)
      toast(t('Password changed'))
      setForm({ currentPassword: '', newPassword: '', confirm: '' })
    } catch (err) {
      toast(err.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <div className="card-head" style={{ marginBottom: 0 }}>
        <h3>
          <LockKeyhole size={18} color="var(--cyan)" /> {t('Password')}
        </h3>
      </div>
      <div className="field">
        <label htmlFor="cp">{t('Current password')}</label>
        <input id="cp" type="password" className="input" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} required />
      </div>
      <div className="grid g-2" style={{ gap: 12 }}>
        <div className="field">
          <label htmlFor="np">{t('New password')}</label>
          <input id="np" type="password" className="input" autoComplete="new-password" minLength={8} value={form.newPassword} onChange={set('newPassword')} required />
        </div>
        <div className="field">
          <label htmlFor="np2">{t('Repeat new password')}</label>
          <input id="np2" type="password" className="input" autoComplete="new-password" minLength={8} value={form.confirm} onChange={set('confirm')} required />
        </div>
      </div>
      <button className="btn" disabled={busy} style={{ alignSelf: 'flex-start' }}>
        {t('Change password')}
      </button>
    </form>
  )
}

export default function Account() {
  const { user } = useAuth()
  const { t } = useT()
  return (
    <div className="stack" style={{ gap: 18, maxWidth: 760 }}>
      <PageHead eyebrow={t('Account')} title={t('Account & security')} />
      <div className="card row" style={{ gap: 16 }}>
        <Avatar name={user.name} size={56} />
        <div className="grow">
          <div style={{ fontWeight: 800, fontSize: 18 }}>{user.name}</div>
          <div className="small muted">
            {ROLE_LABEL[user.role]}
            {user.isHeadCoach && ` · ${t('Head Coach')}`}
            {user.branchName && ` · ${user.branchName}`}
          </div>
          <div className="tiny faint" style={{ marginTop: 4 }}>
            {user.email}
            {user.mobile && ` · +91 ${user.mobile.slice(-10).replace(/(\d{5})(\d{5})/, '$1 $2')}`}
          </div>
        </div>
      </div>
      <TwoStepCard />
      {hasFeature(user, 'social_login') && <ConnectedCard />}
      <PasswordCard />
    </div>
  )
}

/** Full-screen gate when the academy requires two-step sign-in and this admin has not set it up. */
export function MfaRequiredScreen() {
  const { refresh, logout } = useAuth()
  const { t } = useT()
  return (
    <div className="center" style={{ minHeight: '100vh', padding: 20 }}>
      <div className="card" style={{ width: 'min(620px, 100%)' }}>
        <div className="row" style={{ marginBottom: 12 }}>
          <BrandMark size={34} />
          <div className="grow">
            <div className="eyebrow">{t('Security')}</div>
            <h2 style={{ margin: 0 }}>{t('Set up two-step sign-in to continue')}</h2>
          </div>
          <button className="btn ghost icon" onClick={logout} aria-label={t('Sign out')}>
            <LogOut size={18} />
          </button>
        </div>
        <p className="small muted">{t('Your academy requires admins to use an authenticator app when signing in. It takes about a minute.')}</p>
        <MfaSetup onDone={refresh} />
      </div>
    </div>
  )
}
