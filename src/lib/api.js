import { cacheGet, cachePut, enqueue } from './offline.js'

const TOKEN_KEY = 'cd_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Sign-in steps answer 401 for a wrong code; that must not sign anyone out.
const SIGN_IN = /^\/auth\/(login|otp|mfa\/verify|oauth)/

function handleUnauthorized(path, status, code) {
  if (status === 401 && !SIGN_IN.test(path)) {
    setToken(null)
    window.dispatchEvent(new Event('auth:logout'))
  }
  // The academy now requires two-step sign-in for this admin: show the setup screen.
  if (status === 403 && code === 'mfa_setup_required') window.dispatchEvent(new Event('auth:mfa-required'))
  // The academy's subscription has lapsed or been suspended: show the lock screen.
  if (status === 402 && code === 'subscription_inactive') window.dispatchEvent(new Event('auth:subscription'))
}

/** Cache key per academy and user, so one device shared by two people never mixes their data. */
function cacheKey(path) {
  try {
    const p = JSON.parse(atob(getToken().split('.')[0].replace(/-/g, '+').replace(/_/g, '/')))
    if (p.uid == null) return null
    return `${p.o ?? 0}:${p.uid}:${path}`
  } catch {
    return null
  }
}
const CACHEABLE = (path) => !/^\/(auth|reports)\b/.test(path)

/**
 * JSON API call. Offline behaviour (FR-C05):
 * - GETs fall back to the last good response saved on this device.
 * - Writes passed an `offline` descriptor are queued when there's no connection and resolve
 *   with { queued: true }; they sync automatically when the device is back online.
 */
export async function api(path, { method = 'GET', body, offline } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.authorization = `Bearer ${token}`
  if (body !== undefined) headers['content-type'] = 'application/json'

  const queue = async () => {
    await enqueue({ ...offline, path, method, body })
    return { queued: true }
  }
  if (offline && navigator.onLine === false) return queue()

  let res
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    if (offline) return queue()
    if (method === 'GET' && CACHEABLE(path)) {
      const hit = await cacheGet(cacheKey(path))
      if (hit) return { ...hit.value, _cachedAt: hit.at }
    }
    throw new ApiError('Cannot reach the server. Check your connection.', 0)
  }
  const data = await res.json().catch(() => ({}))
  handleUnauthorized(path, res.status, data.code)
  // Extra fields (e.g. the academies to choose from at sign-in) travel on the error.
  if (!res.ok) throw Object.assign(new ApiError(data.error || `Request failed (${res.status})`, res.status, data.code), { academies: data.academies })
  if (method === 'GET' && CACHEABLE(path) && cacheKey(path)) cachePut(cacheKey(path), data)
  return data
}

/** Download an authenticated file (PDF / Excel) and hand it to the browser as a normal download. */
export async function download(path) {
  const token = getToken()
  let res
  try {
    res = await fetch(`/api${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection.', 0)
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    handleUnauthorized(path, res.status, data.code)
    throw new ApiError(data.error || `Download failed (${res.status})`, res.status, data.code)
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] || 'download'
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return name
}

/** Multipart upload with progress (XHR, since fetch has no upload progress). */
export function upload(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api${path}`)
    const token = getToken()
    if (token) xhr.setRequestHeader('authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => {
      let data = {}
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        /* non-JSON response */
      }
      handleUnauthorized(path, xhr.status, data.code)
      if (xhr.status >= 200 && xhr.status < 300) resolve(data)
      else reject(new ApiError(data.error || `Upload failed (${xhr.status})`, xhr.status, data.code))
    }
    xhr.onerror = () => reject(new ApiError('Upload interrupted. Check your connection and try again.', 0))
    xhr.send(formData)
  })
}
