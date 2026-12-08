/**
 * On-device face analysis (Module L). Photos never leave the device: only the numeric
 * embedding and a liveness score are sent to the API, which matches server-side.
 * The Human library and its models (~11 MB) are loaded lazily, only on face screens.
 */

export const MODEL_VERSION = 'human-faceres-3.3'

const CONFIG = {
  modelBasePath: '/models/',
  backend: 'webgl',
  debug: false,
  cacheSensitivity: 0,
  filter: { enabled: true, equalization: false },
  face: {
    enabled: true,
    detector: { rotation: false, maxDetected: 3, minConfidence: 0.5, return: false },
    mesh: { enabled: true },
    attention: { enabled: false },
    iris: { enabled: false },
    description: { enabled: true },
    emotion: { enabled: false },
    antispoof: { enabled: true },
    liveness: { enabled: true },
  },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  gesture: { enabled: false },
  segmentation: { enabled: false },
}

let humanPromise = null

export function loadHuman() {
  humanPromise ??= (async () => {
    const { default: Human } = await import('@vladmandic/human')
    const human = new Human(CONFIG)
    await human.load()
    await human.warmup()
    return human
  })().catch((err) => {
    humanPromise = null
    throw err
  })
  return humanPromise
}

export function cameraSupported() {
  return !!navigator.mediaDevices?.getUserMedia
}

export async function startCamera(video, facingMode = 'user') {
  if (!cameraSupported()) throw new Error('This browser can’t use the camera here. Open the app over HTTPS.')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } } })
  video.srcObject = stream
  await video.play().catch(() => {})
  return () => stream.getTracks().forEach((t) => t.stop())
}

/** Stable per-device id so attendance can be traced to the scanning phone (FR-L24). */
export function deviceId() {
  let id = localStorage.getItem('cd_device')
  if (!id) {
    id = crypto.randomUUID?.() ?? `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
    localStorage.setItem('cd_device', id)
  }
  return id
}

/**
 * Analyse one frame and apply capture-quality checks (FR-L03).
 * Returns { ok, message, embedding?, liveness? } — message is a short coaching hint.
 */
export async function analyze(human, video, { minLiveness = 0.5 } = {}) {
  if (!video.videoWidth) return { ok: false, message: 'Starting camera…' }
  const res = await human.detect(video)
  const faces = res.face ?? []
  if (!faces.length) return { ok: false, message: 'Position the face inside the oval' }
  if (faces.length > 1) return { ok: false, message: 'Only one person in frame, please', tone: 'bad' }
  const f = faces[0]
  const width = f.box[2] / video.videoWidth
  if (width < 0.18) return { ok: false, message: 'Move a little closer', tone: 'bad' }
  if (width > 0.75) return { ok: false, message: 'Move back a little', tone: 'bad' }
  const a = f.rotation?.angle
  if (a && (Math.abs(a.yaw) > 0.4 || Math.abs(a.pitch) > 0.4)) return { ok: false, message: 'Look straight at the camera', tone: 'bad' }
  if (f.faceScore < 0.75 || f.boxScore < 0.6) return { ok: false, message: 'Hold still — more light helps', tone: 'bad' }
  if (!f.embedding?.length) return { ok: false, message: 'Hold still…' }
  const liveness = Math.min(f.real ?? 0, f.live ?? 0)
  if (liveness < minLiveness) return { ok: false, live: false, liveness, message: 'Can’t confirm a live face — no photos or screens', tone: 'bad', embedding: Array.from(f.embedding) }
  return { ok: true, message: 'Got it', embedding: Array.from(f.embedding), liveness }
}

/**
 * Group scan (FR-L09): every usable face in one frame. Small, turned or blurry faces are skipped
 * (and counted) rather than sent, so a coach can re-scan just those players.
 * Returns { faces: [{ embedding, liveness, box }], skipped }.
 */
export async function analyzeAll(human, video, { max = 8 } = {}) {
  if (!video.videoWidth) return { faces: [], skipped: 0 }
  const res = await human.detect(video, { face: { detector: { maxDetected: max } } })
  const faces = []
  let skipped = 0
  for (const f of res.face ?? []) {
    const width = f.box[2] / video.videoWidth
    const a = f.rotation?.angle
    const usable = width >= 0.08 && f.faceScore >= 0.7 && f.embedding?.length && !(a && (Math.abs(a.yaw) > 0.5 || Math.abs(a.pitch) > 0.5))
    if (!usable) {
      skipped++
      continue
    }
    faces.push({
      embedding: Array.from(f.embedding),
      liveness: Math.min(f.real ?? 0, f.live ?? 0),
      box: f.box.map((v, i) => v / (i % 2 ? video.videoHeight : video.videoWidth)),
    })
  }
  return { faces, skipped }
}
