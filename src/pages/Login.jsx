import { LanguageSwitch, useT } from '../lib/i18n.jsx'
import { useEffect, useState } from 'react'
import { Activity, ArrowLeft, BarChart3, Building2, Crown, GraduationCap, KeyRound, Shield, ShieldCheck, Smartphone, Users, Zap } from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { api } from '../lib/api.js'
import { BrandMark } from '../components/Layout.jsx'
import { Seg } from '../components/ui.jsx'
import { SocialButtons } from '../components/Social.jsx'

const DEMOS = [
  { role: 'Player', email: 'student@academy.test', icon: Zap },
  { role: 'Parent', email: 'parent@academy.test', icon: Users },
  { role: 'Coach', email: 'coach@academy.test', icon: Activity },
  { role: 'Admin', email: 'admin@academy.test', icon: Shield },
  { role: 'Manager', email: 'manager@academy.test', icon: BarChart3 },
  { role: 'Super Admin', email: 'superadmin@academy.test', icon: Crown },
]
// Other demo academies: one on a Standard trial, one whose Basic plan has lapsed.
const MORE_DEMOS = [
  { role: 'Eden Strikers (trial)', email: 'admin@edenstrikers.test' },
  { role: "Lord's Juniors (lapsed)", email: 'admin@lordsjuniors.test' },
]
const DEMO_PASSWORD = 'Cricket@123'
const SHOW_DEMOS = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_LOGINS === 'true'

const digits = (v, n) => v.replace(/\D/g, '').slice(0, n)

/** Six boxes feel like a code entry; one input keeps paste and SMS autofill working. */
function CodeInput({ value, onChange, autoFocus, label }) {
  return (
    <input
      className="input code-input"
      inputMode="numeric"
      autoComplete="one-time-code"
      aria-label={label}
      placeholder="••••••"
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(digits(e.target.value, 6))}
    />
  )
}

/** Second step after the password or SMS code, for accounts with two-step sign-in (§12). */
function MfaStep({ mfaToken, onBack }) {
  const { verifyMfa } = useAuth()
  const { t } = useT()
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await verifyMfa(mfaToken, code)
    } catch (err) {
      setError(err.status === 401 && /timed out/.test(err.message) ? t('Your sign-in timed out. Start again.') : err.message)
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="mfa-badge">
        <KeyRound size={22} />
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        {recovery ? t('Enter one of the recovery codes you saved when you turned on two-step sign-in.') : t('Open your authenticator app and enter the 6-digit code for Cover Drive.')}
      </p>
      {recovery ? (
        <input className="input" aria-label={t('Recovery code')} placeholder="abcde-12345" autoFocus value={code} onChange={(e) => setCode(e.target.value.slice(0, 12))} />
      ) : (
        <CodeInput value={code} onChange={setCode} autoFocus label={t('Authenticator code')} />
      )}
      {error && <div className="alert err small" role="alert">{error}</div>}
      <button className="btn primary" disabled={busy || (!recovery && code.length !== 6) || (recovery && code.length < 10)} style={{ padding: '13px 16px' }}>
        {busy ? t('Checking…') : t('Verify')}
      </button>
      <div className="row between">
        <button type="button" className="btn ghost sm" onClick={onBack}>
          <ArrowLeft size={14} /> {t('Back')}
        </button>
        <button type="button" className="btn ghost sm" onClick={() => { setRecovery((r) => !r); setCode(''); setError('') }}>
          {recovery ? t('Use authenticator app') : t('Use a recovery code')}
        </button>
      </div>
    </form>
  )
}

/** Mobile number + one-time SMS code (FR-A02). */
function OtpForm({ onMfa }) {
  const { verifyOtp } = useAuth()
  const { t } = useT()
  const [mobile, setMobile] = useState('')
  const [sent, setSent] = useState(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(e) {
    e?.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api('/auth/otp/request', { method: 'POST', body: { mobile } })
      setSent(r)
      setCode('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function verify(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await verifyOtp(mobile, code)
      if (r.mfaRequired) onMfa(r.mfaToken)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (!sent) {
    return (
      <form className="stack" onSubmit={send}>
        <div className="field">
          <label htmlFor="mobile">{t('Mobile number')}</label>
          <div className="phone-input">
            <span>+91</span>
            <input id="mobile" className="input" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/[^\d\s]/g, '').slice(0, 14))} required />
          </div>
        </div>
        {error && <div className="alert err small" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy || mobile.replace(/\D/g, '').length < 10} style={{ padding: '13px 16px', marginTop: 4 }}>
          {busy ? t('Sending…') : `${t('Send code')} →`}
        </button>
        <p className="tiny faint" style={{ margin: 0 }}>{t('We send a 6-digit code by SMS. Standard SMS rates may apply.')}</p>
      </form>
    )
  }
  return (
    <form className="stack" onSubmit={verify}>
      <p className="muted small" style={{ margin: 0 }}>
        {sent.message} <b>+91 {mobile}</b>
      </p>
      {sent.devCode && (
        <div className="alert small" style={{ borderStyle: 'dashed' }}>
          {t('Demo mode (no SMS gateway yet): your code is')} <b className="num" style={{ letterSpacing: 2 }}>{sent.devCode}</b>
        </div>
      )}
      <CodeInput value={code} onChange={setCode} autoFocus label={t('6-digit code')} />
      {error && <div className="alert err small" role="alert">{error}</div>}
      <button className="btn primary" disabled={busy || code.length !== 6} style={{ padding: '13px 16px' }}>
        {busy ? t('Signing in…') : `${t('Take guard')} →`}
      </button>
      <div className="row between">
        <button type="button" className="btn ghost sm" onClick={() => { setSent(null); setError('') }}>
          <ArrowLeft size={14} /> {t('Change number')}
        </button>
        <button type="button" className="btn ghost sm" disabled={busy} onClick={send}>
          {t('Resend code')}
        </button>
      </div>
    </form>
  )
}

export default function Login() {
  const { login, loginWithProvider } = useAuth()
  const { t } = useT()
  const [mode, setMode] = useState('email')
  const [social, setSocial] = useState(null)

  // Google / Apple buttons appear only when the academy has set them up.
  useEffect(() => {
    let alive = true
    api('/auth/options')
      .then((o) => alive && setSocial(o.social))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  async function withProvider(provider, idToken, nonceToken) {
    setBusy(true)
    setError('')
    try {
      const r = await loginWithProvider(provider, idToken, nonceToken)
      if (r.mfaRequired) {
        setMfaToken(r.mfaToken)
        setBusy(false)
      }
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [mfaToken, setMfaToken] = useState(null)
  // The same email and password open accounts in more than one academy: ask which one.
  const [choice, setChoice] = useState(null)

  async function submit(e, creds, academy) {
    e?.preventDefault()
    setBusy(true)
    setError('')
    const c = creds ?? choice?.creds ?? { email, password }
    try {
      const r = await login(c.email, c.password, academy)
      setChoice(null)
      if (r.mfaRequired) {
        setMfaToken(r.mfaToken)
        setBusy(false)
      }
    } catch (err) {
      if (err.code === 'choose_academy') setChoice({ creds: c, academies: err.academies ?? [] })
      else setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <section className="login-art">
        <div className="row">
          <BrandMark size={44} />
          <div className="brand-name" style={{ fontSize: 28 }}>
            Cover <span>Drive</span>
          </div>
        </div>
        <div>
          <div className="login-headline">
            Every ball.
            <span>Every score.</span>
            Every gain.
          </div>
          <p className="muted" style={{ maxWidth: 440, marginTop: 20, fontSize: 16 }}>
            Record every session, get structured coach feedback, and watch your game grow — batting, bowling and fielding, all in one place.
          </p>
        </div>
        <div className="row wrap" style={{ gap: 18 }}>
          {['Live performance scores', 'Coach video feedback', 'Fair peer rankings'].map((t) => (
            <span key={t} className="row small muted">
              <ShieldCheck size={16} color="var(--lime)" /> {t}
            </span>
          ))}
        </div>
      </section>

      <section className="login-form">
        <div style={{ width: 'min(400px, 100%)' }}>
          <div className="eyebrow">{mfaToken ? t('Two-step sign-in') : 'Welcome back'}</div>
          <div className="row between" style={{ marginBottom: 20 }}>
            <h1 style={{ margin: 0 }}>{mfaToken ? t('One more step') : t('Sign in')}</h1>
            <LanguageSwitch compact />
          </div>
          {choice ? (
            <div className="stack">
              <p className="small muted" style={{ margin: 0 }}>{t('This email is used in more than one academy. Choose the academy to sign in to.')}</p>
              {choice.academies.map((a) => (
                <button key={a.slug} className="list-item" style={{ cursor: 'pointer', textAlign: 'left' }} disabled={busy} onClick={() => submit(null, null, a.slug)}>
                  <Building2 size={18} color="var(--lime)" />
                  <div className="grow">
                    <b>{a.name}</b>
                    <div className="tiny faint">{a.slug}</div>
                  </div>
                </button>
              ))}
              <button className="btn ghost" onClick={() => setChoice(null)}>{t('Back')}</button>
            </div>
          ) : mfaToken ? (
            <MfaStep mfaToken={mfaToken} onBack={() => { setMfaToken(null); setPassword('') }} />
          ) : (
          <>
          {(social?.google || social?.apple) && (
            <>
              <SocialButtons social={social} onToken={withProvider} onError={setError} />
              <div className="or-divider"><span>{t('or')}</span></div>
            </>
          )}
          <div style={{ marginBottom: 18 }}>
            <Seg
              label={t('Sign-in method')}
              value={mode}
              onChange={(m) => { setMode(m); setError('') }}
              options={[
                { value: 'email', label: <><ShieldCheck size={14} /> {t('Email')}</> },
                { value: 'mobile', label: <><Smartphone size={14} /> {t('Mobile code')}</> },
              ]}
            />
          </div>
          {mode === 'mobile' ? (
            <OtpForm onMfa={setMfaToken} />
          ) : (
          <form className="stack" onSubmit={submit}>
            <div className="field">
              <label htmlFor="email">{t('Email')}</label>
              <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="pw">{t('Password')}</label>
              <input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && (
              <div className="alert err small" role="alert">
                {error}
              </div>
            )}
            <button className="btn primary" disabled={busy} style={{ padding: '13px 16px', marginTop: 4 }}>
              {busy ? t('Signing in…') : `${t('Take guard')} →`}
            </button>
          </form>
          )}

          {SHOW_DEMOS && (
            <>
              <div className="divider" style={{ margin: '28px 0 16px' }} />
              <div className="row between" style={{ marginBottom: 10 }}>
                <span className="eyebrow" style={{ fontSize: 11 }}>
                  <GraduationCap size={13} style={{ verticalAlign: -2 }} /> Demo accounts
                </span>
                <span className="tiny faint">password {DEMO_PASSWORD}</span>
              </div>
              <div className="demo-grid">
                {DEMOS.map((d) => (
                  <button key={d.email} className="demo-btn" disabled={busy} onClick={() => submit(null, { email: d.email, password: DEMO_PASSWORD })}>
                    <d.icon size={18} />
                    {d.role}
                  </button>
                ))}
              </div>
              <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
                {MORE_DEMOS.map((d) => (
                  <button key={d.email} className="btn ghost sm" disabled={busy} onClick={() => submit(null, { email: d.email, password: DEMO_PASSWORD })}>
                    <Building2 size={13} /> {d.role}
                  </button>
                ))}
              </div>
              <p className="tiny faint" style={{ marginTop: 10 }}>
                Mobile code demo: parent 98000 00005 · coach 98000 00004 · player 98000 00006
              </p>
            </>
          )}
          </>
          )}
        </div>
      </section>
    </div>
  )
}
