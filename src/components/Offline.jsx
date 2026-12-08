import { useCallback, useEffect, useState } from 'react'
import { CloudOff, RefreshCw } from 'lucide-react'
import { api } from '../lib/api.js'
import { flush, queued } from '../lib/offline.js'
import { useT } from '../lib/i18n.jsx'
import { useToast } from '../lib/toast.jsx'

/** Connection + sync status strip (FR-C05). Replays queued writes as soon as the device is online. */
export default function OfflineBar() {
  const { t } = useT()
  const toast = useToast()
  const [online, setOnline] = useState(navigator.onLine)
  const [count, setCount] = useState(0)
  const [syncing, setSyncing] = useState(false)

  const refresh = useCallback(() => queued().then((q) => setCount(q.length)).catch(() => {}), [])

  const sync = useCallback(async () => {
    setSyncing(true)
    try {
      const results = await flush(api)
      const ok = results.filter((r) => r.ok).length
      const failed = results.filter((r) => !r.ok)
      if (ok) toast(`Synced ${ok} offline change${ok === 1 ? '' : 's'}`)
      for (const f of failed) toast(`${f.item.label ?? 'A change'} couldn’t sync: ${f.error}`, 'err')
    } finally {
      setSyncing(false)
      refresh()
    }
  }, [toast, refresh])

  useEffect(() => {
    refresh()
    const up = () => {
      setOnline(true)
      sync()
    }
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    window.addEventListener('offline:queue', refresh)
    // Something may be waiting from a previous visit.
    if (navigator.onLine) queued().then((q) => q.length && sync()).catch(() => {})
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
      window.removeEventListener('offline:queue', refresh)
    }
  }, [refresh, sync])

  if (online && !count) return null
  return (
    <div className={`offline-bar ${online ? 'pending' : ''}`} role="status">
      <CloudOff size={18} />
      <div className="grow">
        <b>{online ? t('{n} change(s) waiting to sync', { n: count }) : t('You’re offline')}</b>
        <div className="tiny">
          {online ? '' : t('Changes are saved on this device and will sync automatically.')}
          {!online && count > 0 ? ` · ${t('{n} change(s) waiting to sync', { n: count })}` : ''}
        </div>
      </div>
      {online && count > 0 && (
        <button className="btn sm" onClick={sync} disabled={syncing}>
          <RefreshCw size={14} className={syncing ? 'spin' : ''} /> {syncing ? t('Syncing…') : t('Sync now')}
        </button>
      )}
    </div>
  )
}
