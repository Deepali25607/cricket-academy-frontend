import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleCheck, Clock, LogIn, LogOut, ScanFace, ShieldCheck, TriangleAlert, Unplug } from 'lucide-react'
import { CameraBox, fmtMinutes, useFaceCamera } from '../components/Face.jsx'
import { BrandMark } from '../components/Layout.jsx'
import { MODEL_VERSION } from '../lib/face.js'
import { LanguageSwitch, useT } from '../lib/i18n.jsx'
import { fmtTime } from '../lib/format.js'

/**
 * Kiosk mode (FR-L10): a tablet at the academy gate where players check themselves in and out.
 * It has no user account: an Admin pairs it once with a code, which only allows face check-in
 * for that branch. Borderline matches are never guessed on screen; the player sees their coach.
 */
const KEY = 'cd_kiosk'
const RESULT_MS = 3800

async function kioskApi(path, token, body) {
  const res = await fetch(`/api/kiosk${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-kiosk-token': token, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status })
  return data
}

export default function Kiosk() {
  const [token, setToken] = useState(() => new URLSearchParams(location.search).get('code') || localStorage.getItem(KEY))
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!token) return
    let alive = true
    const load = () =>
      kioskApi('/me', token)
        .then((d) => {
          if (!alive) return
          localStorage.setItem(KEY, token)
          // Don't leave the code in the address bar of a public screen.
          if (location.search) history.replaceState(null, '', '/kiosk')
          setInfo(d)
          setError(null)
        })
        .catch((e) => {
          if (!alive) return
          if (e.status === 401) {
            localStorage.removeItem(KEY)
            setToken(null)
            setInfo(null)
          }
          setError(e.message)
        })
    load()
    const t = setInterval(load, 60000) // sessions open and close through the day
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [token])

  return (
    <div className="kiosk">
      {!token ? <Pair onPaired={setToken} error={error} /> : info ? <KioskScreen token={token} info={info} /> : <div className="kiosk-center muted">{error ?? 'Connecting…'}</div>}
    </div>
  )
}

function Pair({ onPaired, error }) {
  const { t } = useT()
  const [code, setCode] = useState('')
  return (
    <div className="kiosk-center">
      <form
        className="card stack"
        style={{ width: 'min(440px, 92vw)', gap: 16, padding: 28 }}
        onSubmit={(e) => {
          e.preventDefault()
          if (code.trim()) onPaired(code.trim())
        }}
      >
        <div className="row" style={{ gap: 12 }}>
          <BrandMark size={44} />
          <div>
            <div className="display" style={{ fontSize: 30 }}>{t('Pair this kiosk')}</div>
            <div className="small muted">Admin → Manage → Kiosks → Pair a kiosk</div>
          </div>
        </div>
        {error && <div className="alert err small">{error}</div>}
        <div className="field">
          <label htmlFor="kc">{t('Pairing code')}</label>
          <input id="kc" className="input" autoFocus autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ck_…" />
        </div>
        <button className="btn primary" disabled={!code.trim()}>
          <Unplug size={16} /> {t('Pair kiosk')}
        </button>
        <LanguageSwitch />
      </form>
    </div>
  )
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(t)
  }, [])
  return now
}

function KioskScreen({ token, info }) {
  const { t } = useT()
  const now = useClock()
  const [mode, setMode] = useState('in')
  const [result, setResult] = useState(null)
  const [flash, setFlash] = useState(null)
  const busy = useRef(false)
  const until = useRef(0)
  const open = info.sessions.filter((s) => s.open)

  const onFrame = useCallback(
    async (r) => {
      if (!r.ok || busy.current || Date.now() < until.current) return
      busy.current = true
      try {
        const res = await kioskApi('/scan', token, { embedding: r.embedding, liveness: r.liveness, modelVersion: MODEL_VERSION, mode })
        until.current = Date.now() + RESULT_MS
        setResult({ ...res, key: Date.now() })
        const good = ['marked', 'checked_out'].includes(res.result)
        setFlash({ key: Date.now(), color: good ? 'rgba(200,255,46,0.4)' : 'rgba(255,176,32,0.35)' })
        if (navigator.vibrate) navigator.vibrate(good ? 80 : [40, 60, 40])
      } catch (e) {
        until.current = Date.now() + 2500
        setResult({ result: 'error', message: e.message, key: Date.now() })
      } finally {
        busy.current = false
      }
    },
    [token, mode],
  )

  const cam = useFaceCamera(open.length > 0, onFrame, { interval: 400 })

  useEffect(() => {
    if (!result) return
    const tm = setTimeout(() => setResult(null), RESULT_MS)
    return () => clearTimeout(tm)
  }, [result])

  const view = result && describe(result, t)

  return (
    <div className="kiosk-grid">
      <header className="kiosk-head">
        <div className="row" style={{ gap: 12 }}>
          <BrandMark size={40} />
          <div>
            <div className="display" style={{ fontSize: 26, lineHeight: 1 }}>{info.academyName}</div>
            <div className="small muted">
              {t('Self check-in')} · {info.kiosk.branch ?? info.kiosk.label}
            </div>
          </div>
        </div>
        <div className="row" style={{ gap: 14 }}>
          <LanguageSwitch compact />
          <div className="num" style={{ fontSize: 34 }}>{now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</div>
        </div>
      </header>

      <div className="kiosk-main">
        <div className="seg kiosk-mode" role="tablist" aria-label="Check in or out">
          <button role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => setMode('in')}>
            <LogIn size={20} /> {t('Check in')}
          </button>
          <button role="tab" aria-selected={mode === 'out'} className={mode === 'out' ? 'on' : ''} onClick={() => setMode('out')}>
            <LogOut size={20} /> {t('Check out')}
          </button>
        </div>

        <div className="kiosk-cam">
          {cam.error ? (
            <div className="alert err">{cam.error}</div>
          ) : (
            <CameraBox cam={cam} flash={flash} message={!open.length ? t('No session is open right now.') : cam.hint.ok ? t('Look at the camera') : t('Step up to the camera')}>
              {view && (
                <div className={`kiosk-result ${view.tone}`} key={result.key} role="status" aria-live="assertive">
                  <view.icon size={54} />
                  <div className="display" style={{ fontSize: 'clamp(30px, 5vw, 48px)', lineHeight: 1.05 }}>{view.title}</div>
                  {view.sub && <div style={{ fontSize: 18, opacity: 0.85 }}>{view.sub}</div>}
                </div>
              )}
            </CameraBox>
          )}
        </div>

        <div className="tiny faint" style={{ textAlign: 'center' }}>
          <ShieldCheck size={12} /> {t('Faces are analysed on this tablet. No photos are stored.')}
        </div>
      </div>

      <aside className="kiosk-side card">
        <h3 style={{ marginBottom: 10 }}>
          <Clock size={17} /> {t('Today’s sessions')}
        </h3>
        {info.sessions.length ? (
          <div className="stack" style={{ gap: 8 }}>
            {info.sessions.map((s) => (
              <div key={s.id} className="row between" style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', opacity: s.open ? 1 : 0.55 }}>
                <div>
                  <b>{s.batch_name}</b>
                  <div className="tiny muted">
                    {fmtTime(s.start_time)} – {fmtTime(s.end_time)}
                  </div>
                </div>
                {s.open && <span className="pill lime">{t('Open now')}</span>}
              </div>
            ))}
          </div>
        ) : (
          <div className="small muted">{t('No session is open right now.')}</div>
        )}
      </aside>
    </div>
  )
}

function describe(r, t) {
  const name = r.name ?? ''
  switch (r.result) {
    case 'marked':
      return { tone: 'ok', icon: CircleCheck, title: t('Welcome, {name}!', { name }), sub: t(r.status === 'late' ? 'You’re in for {batch} (late)' : 'You’re in for {batch}', { batch: r.batch }) }
    case 'duplicate':
      return { tone: 'ok', icon: CircleCheck, title: name ? `${name} ✓` : '✓', sub: t('Already checked in') }
    case 'checked_out':
      return { tone: 'ok', icon: CircleCheck, title: t('Well played, {name}!', { name }), sub: t('Practice time: {time}', { time: fmtMinutes(r.minutes) }) }
    case 'already_out':
      return { tone: 'ok', icon: CircleCheck, title: name, sub: t('Checked out already') }
    case 'too_soon':
      return { tone: 'warn', icon: Clock, title: name, sub: t('You just checked in. Check out after practice.') }
    case 'not_checked_in':
      return { tone: 'warn', icon: TriangleAlert, title: name, sub: t('You haven’t checked in today.') }
    case 'liveness_failed':
      return { tone: 'warn', icon: ScanFace, title: t('Look at the camera'), sub: t('Look straight at the camera and hold still.') }
    case 'no_session':
      return { tone: 'warn', icon: Clock, title: name || t('No session is open right now.'), sub: name ? t('Your batch has no session open right now.') : null }
    case 'error':
      return { tone: 'warn', icon: TriangleAlert, title: r.message, sub: null }
    default:
      return { tone: 'warn', icon: TriangleAlert, title: t('Not recognised'), sub: t('Please check in with your coach') }
  }
}
