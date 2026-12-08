/**
 * Offline mode (FR-C05, NFR-14, FR-L18).
 *
 * - `queue`: writes made without a connection (attendance, evaluations, face scans) wait here in
 *   IndexedDB and are replayed in order when the device is back online. The server applies its
 *   normal rules on replay (locks, duplicates), so a stale write can still be refused.
 * - `cache`: the last good response of each GET, so screens a coach opened earlier still load
 *   at the nets with no signal. Cleared on sign-out because it holds the user's data.
 *
 * Face scans queued offline contain a numeric embedding (no photo). They are deleted as soon as they
 * sync, and dropped unsent after MAX_AGE_H, matching the server's offline window.
 */

const DB_NAME = 'cd_offline'
const MAX_AGE_H = 24
let dbPromise = null

function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'id', autoIncrement: true })
      if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

async function run(store, mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const req = fn(tx.objectStore(store))
    tx.oncomplete = () => resolve(req?.result)
    tx.onerror = () => reject(tx.error)
  })
}

const changed = () => window.dispatchEvent(new Event('offline:queue'))

/* ---------- write queue ---------- */

export async function enqueue(item) {
  await run('queue', 'readwrite', (s) => s.add({ ...item, createdAt: new Date().toISOString() }))
  changed()
}

export async function queued() {
  const items = (await run('queue', 'readonly', (s) => s.getAll())) ?? []
  const cutoff = Date.now() - MAX_AGE_H * 3600000
  const stale = items.filter((i) => Date.parse(i.createdAt) < cutoff)
  if (stale.length) {
    await run('queue', 'readwrite', (s) => stale.forEach((i) => s.delete(i.id)))
    changed()
  }
  return items.filter((i) => Date.parse(i.createdAt) >= cutoff)
}

const remove = (id) => run('queue', 'readwrite', (s) => s.delete(id))

export const isNetworkError = (e) => e?.status === 0

let flushing = null
/**
 * Replay the queue in order. Stops at the first network failure (still offline) and keeps the rest.
 * Server refusals (4xx) are dropped from the queue and reported, since retrying would fail again.
 */
export function flush(send) {
  flushing ??= (async () => {
    const results = []
    try {
      for (const item of await queued()) {
        try {
          const data = await send(item.path, { method: item.method, body: item.body })
          await remove(item.id)
          results.push({ item, ok: true, data })
        } catch (e) {
          if (isNetworkError(e)) break
          await remove(item.id)
          results.push({ item, ok: false, error: e.message })
        }
      }
    } finally {
      flushing = null
      changed()
    }
    if (results.length) window.dispatchEvent(new CustomEvent('offline:synced', { detail: results }))
    return results
  })()
  return flushing
}

/* ---------- read cache ---------- */

export const cachePut = (key, value) => run('cache', 'readwrite', (s) => s.put({ value, at: Date.now() }, key)).catch(() => {})
export const cacheGet = (key) => run('cache', 'readonly', (s) => s.get(key)).catch(() => null)

export async function clearOffline() {
  await run('cache', 'readwrite', (s) => s.clear()).catch(() => {})
  await run('queue', 'readwrite', (s) => s.clear()).catch(() => {})
  changed()
}

/** Apply this session's queued writes on top of server data so the screen shows what the coach did. */
export function overlaySession(data, items) {
  const mine = items.filter((i) => i.sessionId === data.session.id)
  if (!mine.length) return data
  const students = data.students.map((s) => ({ ...s, evaluations: { ...s.evaluations } }))
  const byId = new Map(students.map((s) => [s.id, s]))
  for (const i of mine) {
    if (i.kind === 'attendance') {
      for (const r of i.body.records) {
        const s = byId.get(r.studentId)
        if (s) s.attendance = { ...(s.attendance ?? {}), status: r.status, reason: r.reason, method: s.attendance?.method ?? 'manual', pending: true }
      }
    }
    if (i.kind === 'evaluation') {
      for (const e of i.body.entries) {
        const s = byId.get(e.studentId)
        if (s) s.evaluations[i.body.discipline] = { ...(s.evaluations[i.body.discipline] ?? {}), ...e, assessment_type: i.body.assessmentType, pending: true }
      }
    }
  }
  return { ...data, students, pendingWrites: mine.length }
}
