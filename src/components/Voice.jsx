import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'
import { SPEECH_LANG, useT } from '../lib/i18n.jsx'
import { useAuth } from '../lib/auth.jsx'
import { hasFeature } from '../lib/perm.js'

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

/**
 * Voice-to-text for coach comments (FR-D11). Uses the browser's speech recognition
 * (Chrome, Edge, Safari; Indian English, Hindi or Bengali follows the app language). Hidden where unsupported.
 * Speech may be processed by the browser vendor's service; nothing is sent to our server until saved.
 */
export function MicButton({ value, onChange, disabled, size = 15 }) {
  const { t, lang } = useT()
  const [listening, setListening] = useState(false)
  const rec = useRef(null)
  const base = useRef('')

  useEffect(() => () => rec.current?.abort(), [])

  const { user } = useAuth() ?? {}
  if (!Recognition || !hasFeature(user, 'voice')) return null

  function start() {
    const r = new Recognition()
    r.lang = SPEECH_LANG[lang] ?? 'en-IN'
    r.interimResults = true
    r.continuous = true
    base.current = value ? `${value.trimEnd()} ` : ''
    r.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
      onChange((base.current + text).slice(0, 2000))
    }
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)
    rec.current = r
    r.start()
    setListening(true)
  }

  return (
    <button
      type="button"
      className={`btn ghost icon mic ${listening ? 'on' : ''}`}
      disabled={disabled}
      onClick={() => (listening ? rec.current?.stop() : start())}
      aria-pressed={listening}
      aria-label={listening ? t('Stop dictation') : t('Dictate')}
      title={listening ? t('Stop dictation') : t('Dictate')}
    >
      {listening ? <MicOff size={size} /> : <Mic size={size} />}
    </button>
  )
}

/** A textarea with a dictation button in its corner. */
export function VoiceTextarea({ value, onChange, disabled, className = 'input', ...props }) {
  return (
    <div className="voice-wrap">
      <textarea className={className} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} {...props} />
      <MicButton value={value} onChange={onChange} disabled={disabled} />
    </div>
  )
}
