import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from './api.js'
import { clearOffline, queued } from './offline.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!getToken())

  const refresh = useCallback(async () => {
    if (!getToken()) return setReady(true)
    try {
      const { user } = await api('/auth/me')
      setUser(user)
    } catch {
      setToken(null)
      setUser(null)
    } finally {
      setReady(true)
    }
  }, [])

  // Restore the session from a stored token on first load.
  useEffect(() => {
    let alive = true
    if (getToken()) {
      api('/auth/me')
        .then(({ user }) => alive && setUser(user))
        .catch(() => setToken(null))
        .finally(() => alive && setReady(true))
    }
    const onLogout = () => setUser(null)
    const onMfaRequired = () => setUser((u) => (u ? { ...u, mfaSetupRequired: true } : u))
    window.addEventListener('auth:logout', onLogout)
    window.addEventListener('auth:mfa-required', onMfaRequired)
    return () => {
      alive = false
      window.removeEventListener('auth:logout', onLogout)
      window.removeEventListener('auth:mfa-required', onMfaRequired)
    }
  }, [])

  // The academy's subscription lapsed while signed in: reload the session so the lock screen shows.
  useEffect(() => {
    const onSubscription = () => refresh()
    window.addEventListener('auth:subscription', onSubscription)
    return () => window.removeEventListener('auth:subscription', onSubscription)
  }, [refresh])

  /** Signed in, or a second step is needed: returns { mfaRequired, mfaToken } in that case. */
  const finish = useCallback((data) => {
    if (data.mfaRequired) return data
    setToken(data.token)
    setUser(data.user)
    return data
  }, [])

  /** `academy`: the academy's web address, when the same email is used in more than one academy. */
  const login = useCallback(
    async (email, password, academy) => finish(await api('/auth/login', { method: 'POST', body: { email, password, ...(academy ? { academy } : {}) } })),
    [finish]
  )
  const verifyOtp = useCallback(
    async (mobile, code) => finish(await api('/auth/otp/verify', { method: 'POST', body: { mobile, code } })),
    [finish]
  )
  const verifyMfa = useCallback(
    async (mfaToken, code) => finish(await api('/auth/mfa/verify', { method: 'POST', body: { mfaToken, code } })),
    [finish]
  )

  const loginWithProvider = useCallback(
    async (provider, idToken, nonceToken) => finish(await api(`/auth/oauth/${provider}`, { method: 'POST', body: { idToken, nonceToken } })),
    [finish]
  )

  const logout = useCallback(async () => {
    // Offline data belongs to this user: unsynced work would otherwise be replayed as the next person.
    const pending = (await queued().catch(() => [])).length
    if (pending && !window.confirm(`${pending} offline change${pending === 1 ? ' has' : 's have'} not synced yet and will be lost if you sign out. Sign out anyway?`)) return
    await clearOffline()
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, ready, login, verifyOtp, verifyMfa, loginWithProvider, logout, refresh }),
    [user, ready, login, verifyOtp, verifyMfa, loginWithProvider, logout, refresh]
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export const useAuth = () => useContext(AuthContext)
