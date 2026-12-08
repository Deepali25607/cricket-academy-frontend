import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, CircleCheck, CircleX, Clock, CloudOff, LogIn, LogOut, ScanFace, ShieldCheck, ShieldOff, TriangleAlert, UserRoundSearch, Users } from 'lucide-react'
import { api } from '../lib/api.js'
import { enqueue, isNetworkError } from '../lib/offline.js'
import { useToast } from '../lib/toast.jsx'
import { MODEL_VERSION, analyze, analyzeAll, deviceId, loadHuman, startCamera } from '../lib/face.js'
import { fmtDate } from '../lib/format.js'
import { Avatar, Modal } from './ui.jsx'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const FACE_STATUS = {
  enrolled: { label: 'Face enrolled', cls: 'lime', icon: ShieldCheck },
  not_enrolled: { label: 'Not enrolled', cls: '', icon: ScanFace },
  consent_pending: { label: 'Consent pending', cls: 'amber', icon: ShieldOff },
  consent_withdrawn: { label: 'Consent withdrawn', cls: 'red', icon: ShieldOff },
}

export function FaceStatusPill({ status }) {
  const s = FACE_STATUS[status]
  if (!s) return null
  return (
    <span className={`pill ${s.cls}`}>
      <s.icon size={12} /> {s.label}
    </span>
  )
}

/**
 * Camera + model lifecycle. Calls onFrame(result) for each analysed frame while `active`.
 * Returns the video ref and a status line for the UI.
 */
// eslint-disable-next-line react/only-export-components
export function useFaceCamera(active, onFrame, { interval = 450 } = {}) {
  const video = useRef(null)
  const frameCb = useRef(onFrame)
  const activeRef = useRef(active)
  const [phase, setPhase] = useState('loading') // loading | ready | error
  const [error, setError] = useState(null)
  const [hint, setHint] = useState({ message: 'Loading face models…' })

  useEffect(() => {
    frameCb.current = onFrame
  }, [onFrame])

  useEffect(() => {
    let alive = true
    let stop = () => {}
    ;(async () => {
      try {
        // A camera still held by the previous screen, or waking from sleep on a kiosk, can fail briefly: retry.
        const openCamera = async (tries = 4) => {
          try {
            return await startCamera(video.current)
          } catch (e) {
            if (tries <= 1 || !alive || e.name === 'NotAllowedError') throw e
            await sleep(1500)
            return openCamera(tries - 1)
          }
        }
        const [human, stopCam] = await Promise.all([loadHuman(), openCamera()])
        stop = stopCam
        if (!alive) return stopCam()
        setPhase('ready')
        while (alive) {
          if (activeRef.current) {
            const r = await analyze(human, video.current).catch(() => ({ ok: false, message: 'Hold still…' }))
            if (!alive) break
            setHint(r)
            await frameCb.current?.(r)
          }
          await sleep(interval)
        }
      } catch (e) {
        if (!alive) return
        setPhase('error')
        setError(e.name === 'NotAllowedError' ? 'Camera permission was blocked. Allow camera access in the browser and try again.' : e.message || 'Camera unavailable')
      }
    })()
    return () => {
      alive = false
      stop()
    }
  }, [interval])

  useEffect(() => {
    activeRef.current = active
  }, [active])

  return { video, phase, error, hint }
}

export function CameraBox({ cam, flash, children, hideReticle, message }) {
  const { hint, phase } = cam
  const ring = phase !== 'ready' ? '' : hint.ok ? 'ready' : hint.tone === 'bad' ? 'bad' : ''
  return (
    <div className="cam">
      <video ref={cam.video} playsInline muted aria-label="Camera preview" />
      {!hideReticle && <div className={`reticle ${ring}`} />}
      {flash && <div key={flash.key} className="cam-flash" style={{ background: flash.color }} />}
      <div className="cam-msg" role="status">
        {phase === 'loading' ? 'Loading face models… (first time only)' : phase === 'error' ? 'Camera unavailable' : message ?? hint.message}
      </div>
      {children}
    </div>
  )
}

/* ---------- Enrollment (FR-L01, FR-L03) ---------- */

const PROMPTS = ['Look straight at the camera', 'Turn your head slightly left', 'Turn your head slightly right', 'Chin up a little', 'Big smile!']
const TARGET = 4

export function EnrollModal({ student, onClose, onDone }) {
  const toast = useToast()
  const [shots, setShots] = useState([])
  const [saving, setSaving] = useState(false)
  const [flash, setFlash] = useState(null)
  const last = useRef(0)

  const onFrame = useCallback(
    async (r) => {
      if (!r.ok || Date.now() - last.current < 900) return
      last.current = Date.now()
      setShots((s) => (s.length >= TARGET ? s : [...s, r.embedding]))
      setFlash({ key: Date.now(), color: 'rgba(200,255,46,0.35)' })
    },
    [],
  )
  const cam = useFaceCamera(shots.length < TARGET && !saving, onFrame)

  useEffect(() => {
    if (shots.length !== TARGET || saving) return
    let cancelled = false
    ;(async () => {
      setSaving(true)
      try {
        await api(`/face/enroll/${student.id}`, { method: 'POST', body: { embeddings: shots, modelVersion: MODEL_VERSION } })
        if (cancelled) return
        toast(`${student.name.split(' ')[0]} is enrolled for face check-in`)
        onDone()
      } catch (e) {
        if (cancelled) return
        toast(e.message, 'err')
        setShots([])
        setSaving(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [shots, saving, student, toast, onDone])

  return (
    <Modal title={`Enroll ${student.name}`} onClose={onClose} width={560}>
      <div className="stack" style={{ gap: 14 }}>
        {cam.error ? (
          <div className="alert err small">{cam.error}</div>
        ) : (
          <CameraBox cam={cam} flash={flash} />
        )}
        <div className="shots" aria-label={`${shots.length} of ${TARGET} captures`}>
          {Array.from({ length: TARGET }, (_, i) => (
            <i key={i} className={i < shots.length ? 'on' : ''} />
          ))}
        </div>
        <div style={{ textAlign: 'center' }}>
          <div className="display" style={{ fontSize: 26 }}>{saving ? 'Saving template…' : PROMPTS[Math.min(shots.length, PROMPTS.length - 1)]}</div>
          <div className="small muted" style={{ marginTop: 4 }}>
            Captures happen automatically when the face is clear. Only the player in frame, good light, no cap or sunglasses.
          </div>
        </div>
        <div className="tiny faint" style={{ textAlign: 'center' }}>
          <ShieldCheck size={12} /> Images are analysed on this device and never uploaded. Only an encrypted numeric template is stored.
        </div>
      </div>
    </Modal>
  )
}

/* ---------- Face-scan attendance (FR-L08, L09, L11–L18) ---------- */

const RESULT_UI = {
  marked: { cls: 'ok', icon: CircleCheck, color: 'var(--lime)' },
  checked_out: { cls: 'ok', icon: LogOut, color: 'var(--cyan)' },
  duplicate: { cls: '', icon: CircleCheck, color: 'var(--muted)' },
  already_out: { cls: '', icon: CircleCheck, color: 'var(--muted)' },
  too_soon: { cls: '', icon: Clock, color: 'var(--muted)' },
  not_checked_in: { cls: 'warn', icon: TriangleAlert, color: 'var(--amber)' },
  confirm: { cls: 'warn', icon: UserRoundSearch, color: 'var(--amber)' },
  other_batch: { cls: 'warn', icon: TriangleAlert, color: 'var(--amber)' },
  queued: { cls: '', icon: CloudOff, color: 'var(--cyan)' },
  not_recognized: { cls: 'err', icon: CircleX, color: 'var(--red)' },
  liveness_failed: { cls: 'err', icon: ShieldOff, color: 'var(--red)' },
}

// eslint-disable-next-line react/only-export-components
export const fmtMinutes = (m) => (m == null ? '—' : m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`)

function describe(r) {
  const first = r.student?.name
  const pct = r.similarity != null ? ` · match ${Math.round(r.similarity * 100)}%` : ''
  switch (r.result) {
    case 'marked':
      return { title: `${first} checked in`, sub: `${r.status === 'late' ? 'Late' : 'On time'}${pct}${r.offline ? ' · scanned offline' : ''}` }
    case 'checked_out':
      return { title: `${first} checked out`, sub: `Practice time ${fmtMinutes(r.minutes)}${r.offline ? ' · scanned offline' : ''}` }
    case 'duplicate':
      return { title: `${first} is already checked in`, sub: 'No change made' }
    case 'already_out':
      return { title: `${first} already checked out`, sub: `Practice time ${fmtMinutes(r.minutes)}` }
    case 'too_soon':
      return { title: `${first} only just checked in`, sub: 'Check out after practice' }
    case 'not_checked_in':
      return { title: `${first} never checked in`, sub: 'Mark attendance first, then check out' }
    case 'confirm':
      return { title: `Is this ${first}?`, sub: `Possible match (${Math.round(r.similarity * 100)}%). Confirm before ${r.mode === 'out' ? 'checking out' : 'marking'}.` }
    case 'other_batch':
      return { title: `${first} isn’t in this batch`, sub: 'Mark as a guest for today’s session?' }
    case 'queued':
      return { title: r.title ?? 'Saved offline', sub: 'No signal. It will be matched as soon as the phone is back online.' }
    case 'liveness_failed':
      return { title: 'Live face not confirmed', sub: r.message || 'Ask the player to face the camera.' }
    default:
      return { title: 'Not recognised', sub: r.message || 'Mark this player manually.' }
  }
}

const DECISION_RESULTS = ['confirm', 'other_batch']

export function ScanPanel({ session, onMarked }) {
  const toast = useToast()
  const [mode, setMode] = useState('in') // in = check-in, out = check-out (FR-L15)
  const [capture, setCapture] = useState('single') // single | group (FR-L09)
  const [feed, setFeed] = useState([])
  const [pending, setPending] = useState([]) // results needing a coach decision, oldest first
  const [flash, setFlash] = useState(null)
  const [boxes, setBoxes] = useState(null)
  const [groupBusy, setGroupBusy] = useState(false)
  const cooldown = useRef(0)
  const busy = useRef(false)
  const dev = useRef(deviceId())

  const push = useCallback((r) => setFeed((f) => [{ ...r, key: `${Date.now()}${Math.random()}` }, ...f].slice(0, 10)), [])
  const flashFor = (result) =>
    setFlash({
      key: Date.now(),
      color: ['marked', 'checked_out'].includes(result) ? 'rgba(200,255,46,0.35)' : RESULT_UI[result]?.cls === 'err' ? 'rgba(255,77,109,0.3)' : 'rgba(255,176,32,0.3)',
    })

  /** Online: send now. No connection: keep it on the device with the capture time (FR-L18). */
  const send = useCallback(
    async (path, body, label) => {
      const capturedAt = new Date().toISOString()
      const queue = async () => {
        await enqueue({ kind: 'face-scan', sessionId: session.id, label, path, method: 'POST', body: { ...body, capturedAt } })
        return { result: 'queued', queued: true }
      }
      if (navigator.onLine === false) return queue()
      try {
        return await api(path, { method: 'POST', body })
      } catch (e) {
        if (isNetworkError(e)) return queue()
        throw e
      }
    },
    [session.id],
  )

  const handle = useCallback(
    (res, extra = {}) => {
      if (DECISION_RESULTS.includes(res.result)) setPending((p) => [...p, { ...res, ...extra }])
      else push({ ...res, ...extra })
      if (['marked', 'checked_out'].includes(res.result)) onMarked()
    },
    [push, onMarked],
  )

  const onFrame = useCallback(
    async (r) => {
      // A face must leave the frame (or 4 s pass) before the next scan, so one player isn't scanned twice.
      if (!r.embedding) {
        if (!r.message?.startsWith('Position')) return
        cooldown.current = Math.min(cooldown.current, Date.now() + 600)
        return
      }
      if (busy.current || Date.now() < cooldown.current) return
      busy.current = true
      try {
        const res = await send(
          `/sessions/${session.id}/face-scan`,
          { embedding: r.embedding, liveness: r.liveness ?? 0, modelVersion: MODEL_VERSION, deviceId: dev.current, mode },
          mode === 'out' ? 'A check-out scan' : 'A check-in scan',
        )
        cooldown.current = Date.now() + 4000
        flashFor(res.result)
        if (navigator.vibrate) navigator.vibrate(['marked', 'checked_out', 'queued'].includes(res.result) ? 60 : [40, 60, 40])
        handle(res)
      } catch (e) {
        cooldown.current = Date.now() + 3000
        toast(e.message, 'err')
      } finally {
        busy.current = false
      }
    },
    [session.id, mode, send, handle, toast],
  )

  const cam = useFaceCamera(capture === 'single' && !pending.length, onFrame, { interval: 350 })

  async function scanGroup() {
    setGroupBusy(true)
    setBoxes(null)
    try {
      const human = await loadHuman()
      const { faces, skipped } = await analyzeAll(human, cam.video.current, { max: 8 })
      if (!faces.length) {
        toast(skipped ? 'Faces are too small or turned away. Move closer and ask everyone to look at the camera.' : 'No faces found. Point the camera at the group.', 'err')
        return
      }
      const res = await send(
        `/sessions/${session.id}/face-scan-group`,
        { faces: faces.map(({ embedding, liveness }) => ({ embedding, liveness })), modelVersion: MODEL_VERSION, deviceId: dev.current, mode },
        `A group scan of ${faces.length}`,
      )
      if (res.queued) {
        push({ result: 'queued', title: `Group of ${faces.length} saved offline` })
        setBoxes(faces.map((f) => ({ box: f.box, tone: 'queued' })))
        return
      }
      setBoxes(faces.map((f, i) => ({ box: f.box, tone: res.results[i]?.result })))
      flashFor(res.summary.marked ? 'marked' : 'not_recognized')
      for (const r of res.results) if (r.result !== 'not_recognized' && r.result !== 'liveness_failed') handle(r, { group: true })
      const s = res.summary
      toast(
        [`${s.marked} ${mode === 'out' ? 'checked out' : 'checked in'}`, s.confirm && `${s.confirm} to confirm`, s.unknown && `${s.unknown} not recognised`, skipped && `${skipped} unclear`]
          .filter(Boolean)
          .join(' · '),
        s.marked || s.confirm ? 'ok' : 'err',
      )
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setGroupBusy(false)
    }
  }

  // Scans queued offline come back here once they sync.
  useEffect(() => {
    const onSynced = (e) => {
      let any = false
      for (const r of e.detail) {
        if (r.item.kind !== 'face-scan' || r.item.sessionId !== session.id) continue
        if (!r.ok) {
          push({ result: 'not_recognized', message: r.error })
          continue
        }
        const list = r.data.results ?? [r.data]
        for (const x of list) {
          if (x.result === 'not_recognized' || x.result === 'liveness_failed') continue
          any = true
          if (DECISION_RESULTS.includes(x.result)) setPending((p) => [...p, { ...x, capturedAt: r.item.body.capturedAt, group: !!r.data.results, offline: true }])
          else push({ ...x, offline: true })
        }
      }
      if (any) onMarked()
    }
    window.addEventListener('offline:synced', onSynced)
    return () => window.removeEventListener('offline:synced', onSynced)
  }, [session.id, push, onMarked])

  async function decide(accept) {
    const p = pending[0]
    setPending((list) => list.slice(1))
    cooldown.current = Date.now() + 2500
    try {
      const res = await api(`/sessions/${session.id}/face-confirm`, {
        method: 'POST',
        body: {
          studentId: p.student.id,
          accept,
          similarity: p.similarity,
          guest: p.result === 'other_batch',
          group: !!p.group,
          mode: p.mode ?? mode,
          capturedAt: p.capturedAt,
          deviceId: dev.current,
        },
      })
      if (res.result === 'rejected') push({ result: 'not_recognized', message: 'Rejected by coach. Mark manually.' })
      else push({ ...res, similarity: p.similarity })
      if (['marked', 'checked_out'].includes(res.result)) onMarked()
    } catch (e) {
      toast(e.message, 'err')
    }
  }

  const current = pending[0]
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <div className="seg" role="tablist" aria-label="Scan for">
          <button role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => setMode('in')}>
            <LogIn size={14} /> Check-in
          </button>
          <button role="tab" aria-selected={mode === 'out'} className={mode === 'out' ? 'on' : ''} onClick={() => setMode('out')}>
            <LogOut size={14} /> Check-out
          </button>
        </div>
        <div className="seg" role="tablist" aria-label="Capture">
          <button role="tab" aria-selected={capture === 'single'} className={capture === 'single' ? 'on' : ''} onClick={() => { setCapture('single'); setBoxes(null) }}>
            <ScanFace size={14} /> One by one
          </button>
          <button role="tab" aria-selected={capture === 'group'} className={capture === 'group' ? 'on' : ''} onClick={() => setCapture('group')}>
            <Users size={14} /> Group photo
          </button>
        </div>
      </div>
      <div className="grid g-2" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ gap: 10 }}>
          {cam.error ? (
            <div className="alert err small">{cam.error}</div>
          ) : (
            <CameraBox cam={cam} flash={flash} hideReticle={capture === 'group'} message={capture === 'group' ? (groupBusy ? 'Matching faces…' : 'Fit everyone in the frame, up to 8 players') : undefined}>
              {boxes?.map((b, i) => (
                <div
                  key={i}
                  className={`face-box ${b.tone ?? ''}`}
                  style={{ left: `${(1 - b.box[0] - b.box[2]) * 100}%`, top: `${b.box[1] * 100}%`, width: `${b.box[2] * 100}%`, height: `${b.box[3] * 100}%` }}
                />
              ))}
            </CameraBox>
          )}
          {capture === 'group' && !cam.error && (
            <button className="btn primary" disabled={groupBusy || cam.phase !== 'ready' || !!current} onClick={scanGroup}>
              <Camera size={16} /> {groupBusy ? 'Scanning…' : mode === 'out' ? 'Scan group out' : 'Scan group in'}
            </button>
          )}
          <div className="tiny faint">
            <ShieldCheck size={12} /> Faces are analysed on this phone; no photos are stored. Players without consent are marked manually.
          </div>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          {current && (
            <div className="scan-result warn" role="alertdialog" aria-label={describe(current).title}>
              <Avatar name={current.student.name} size={44} />
              <div className="grow">
                <b>{describe(current).title}</b>
                <div className="small muted">
                  {describe(current).sub}
                  {pending.length > 1 ? ` · ${pending.length - 1} more waiting` : ''}
                </div>
                <div className="row" style={{ gap: 8, marginTop: 10 }}>
                  <button className="btn primary sm" onClick={() => decide(true)}>
                    {current.result === 'other_batch' ? 'Mark as guest' : current.mode === 'out' ? 'Yes, check out' : 'Yes, check in'}
                  </button>
                  <button className="btn sm" onClick={() => decide(false)}>
                    {current.result === 'other_batch' ? 'Skip' : 'No'}
                  </button>
                </div>
              </div>
            </div>
          )}
          {!feed.length && !current && (
            <div className="empty" style={{ padding: 28 }}>
              <div className="ico">{mode === 'out' ? <LogOut size={24} /> : <ScanFace size={24} />}</div>
              <div style={{ fontWeight: 700, color: 'var(--text)' }}>{mode === 'out' ? 'Ready for check-out' : 'Ready to scan'}</div>
              <div className="small">
                {capture === 'group'
                  ? 'Line players up facing the camera and tap Scan. Confident matches are marked; you confirm the rest.'
                  : mode === 'out'
                    ? 'Players scan on the way out to record practice time.'
                    : 'Players step up one at a time. Matches are checked in instantly.'}
              </div>
            </div>
          )}
          {feed.map((r) => {
            const ui = RESULT_UI[r.result] ?? RESULT_UI.not_recognized
            const d = describe(r)
            return (
              <div key={r.key} className={`scan-result ${ui.cls}`}>
                {r.student ? <Avatar name={r.student.name} size={40} /> : <ui.icon size={30} color={ui.color} />}
                <div className="grow">
                  <b>{d.title}</b>
                  <div className="small muted">{d.sub}</div>
                </div>
                <ui.icon size={20} color={ui.color} />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ---------- Parent consent (FR-L02, FR-L06) ---------- */

export function ConsentModal({ child, status, onClose, onChanged }) {
  const toast = useToast()
  const [text, setText] = useState(null)
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const given = status?.status === 'enrolled' || status?.status === 'not_enrolled'

  useEffect(() => {
    api('/face/consent-text').then(setText).catch((e) => toast(e.message, 'err'))
  }, [toast])

  async function submit(action) {
    setBusy(true)
    try {
      await api(`/face/consent/${child.id}`, { method: 'POST', body: { action, acknowledged: ack, version: text?.version } })
      toast(action === 'given' ? 'Thank you — consent recorded' : 'Consent withdrawn. Any face template has been deleted.')
      onChanged()
      onClose()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Face check-in for ${child.name.split(' ')[0]}`} onClose={onClose} width={560}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="row" style={{ gap: 10 }}>
          <FaceStatusPill status={status?.status} />
          {status?.consentAt && <span className="tiny muted">Consent given {fmtDate(status.consentAt, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
        </div>
        <div className="consent-text">
          {text ? text.text.map((p, i) => <p key={i}>{p}</p>) : <p className="muted">Loading…</p>}
        </div>
        {given ? (
          <div className="row between wrap" style={{ gap: 10 }}>
            <span className="small muted">You can withdraw at any time. The template is deleted immediately.</span>
            <button className="btn danger" disabled={busy} onClick={() => submit('withdrawn')}>
              <ShieldOff size={16} /> Withdraw consent
            </button>
          </div>
        ) : (
          <>
            <label className="row small" style={{ gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} style={{ accentColor: '#c8ff2e', width: 18, height: 18, marginTop: 2 }} />
              <span>I am {child.name.split(' ')[0]}’s parent or guardian. I have read the notice above and agree to face recognition for attendance.</span>
            </label>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn ghost" onClick={onClose}>Not now</button>
              <button className="btn primary" disabled={!ack || busy || !text} onClick={() => submit('given')}>
                <ShieldCheck size={16} /> I agree
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
