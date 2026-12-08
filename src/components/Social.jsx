import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { useT } from '../lib/i18n.jsx'

/**
 * "Continue with Google / Apple". Each button gets an ID token from the provider in the browser and
 * hands it, with our one-time nonce, to `onToken(provider, idToken, nonceToken)`. The server verifies it.
 * Buttons only appear for providers the academy has configured.
 */

const scripts = new Map()
function loadScript(src) {
  if (!scripts.has(src)) {
    scripts.set(
      src,
      new Promise((resolve, reject) => {
        const s = document.createElement('script')
        s.src = src
        s.async = true
        s.onload = resolve
        s.onerror = () => {
          scripts.delete(src)
          reject(new Error('Could not reach the sign-in service. Check your connection.'))
        }
        document.head.appendChild(s)
      })
    )
  }
  return scripts.get(src)
}

const getNonce = () => api('/auth/oauth/nonce')

/** Google's own button (Google Identity Services), re-armed with a fresh nonce after each use. */
export function GoogleButton({ clientId, onToken, onError, text = 'continue_with' }) {
  const box = useRef(null)
  const [round, setRound] = useState(0)
  const cb = useRef({ onToken, onError })
  useEffect(() => {
    cb.current = { onToken, onError }
  })

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        await loadScript('https://accounts.google.com/gsi/client')
        const { nonce, nonceToken } = await getNonce()
        if (!alive || !box.current) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce,
          ux_mode: 'popup',
          auto_select: false,
          callback: (r) => {
            setRound((n) => n + 1)
            cb.current.onToken('google', r.credential, nonceToken)
          },
        })
        window.google.accounts.id.renderButton(box.current, {
          theme: 'filled_black',
          shape: 'pill',
          size: 'large',
          text,
          width: Math.min(box.current.offsetWidth || 400, 400),
          logo_alignment: 'center',
        })
      } catch (err) {
        if (alive) cb.current.onError?.(err.message)
      }
    })()
    return () => {
      alive = false
    }
  }, [clientId, text, round])

  return <div ref={box} className="social-google" />
}

function AppleLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 814 1000" aria-hidden fill="currentColor">
      <path d="M788 341c-6 4-108 62-108 190 0 148 130 200 134 201-1 3-21 72-69 142-43 62-88 124-156 124s-86-40-164-40c-77 0-104 41-166 41s-106-57-156-127C45 790 0 667 0 550c0-188 122-288 243-288 64 0 117 42 157 42 38 0 98-45 171-45 28 0 128 3 194 97zM555 165c30-36 52-86 52-136 0-7-1-14-2-19-49 2-108 33-143 74-28 32-54 82-54 133 0 8 1 15 2 18 3 0 8 1 13 1 45 0 101-30 132-71z" />
    </svg>
  )
}

/** Sign in with Apple (web, popup mode). */
export function AppleButton({ clientId, redirectUri, onToken, onError, label }) {
  const { t } = useT()
  const [busy, setBusy] = useState(false)

  async function go() {
    setBusy(true)
    try {
      await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js')
      const { nonce, nonceToken } = await getNonce()
      window.AppleID.auth.init({ clientId, scope: 'email', redirectURI: redirectUri || window.location.origin + '/', usePopup: true, nonce })
      const r = await window.AppleID.auth.signIn()
      await onToken('apple', r.authorization.id_token, nonceToken)
    } catch (err) {
      // Closing the popup is not an error worth showing.
      if (err?.error !== 'popup_closed_by_user' && err?.error !== 'user_cancelled_authorize') onError?.(err?.message || t('Sign-in with Apple did not finish. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" className="btn social-apple" disabled={busy} onClick={go}>
      <AppleLogo /> {label ?? t('Continue with Apple')}
    </button>
  )
}

/** Both buttons, for whichever providers are configured. Renders nothing when none are. */
export function SocialButtons({ social, onToken, onError, googleText, appleLabel }) {
  if (!social?.google && !social?.apple) return null
  return (
    <div className="stack" style={{ gap: 10 }}>
      {social.google && <GoogleButton clientId={social.google.clientId} onToken={onToken} onError={onError} text={googleText} />}
      {social.apple && <AppleButton clientId={social.apple.clientId} redirectUri={social.apple.redirectUri} onToken={onToken} onError={onError} label={appleLabel} />}
    </div>
  )
}
