import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.js'

/** GET a resource; ignores stale responses when `path` changes. Pass null to skip. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path })
  const seq = useRef(0)

  const load = useCallback(
    async (quiet = false) => {
      if (!path) return
      const id = ++seq.current
      if (!quiet) setState((s) => ({ ...s, loading: true, error: null }))
      try {
        const data = await api(path)
        if (id === seq.current) setState({ data, error: null, loading: false })
      } catch (error) {
        if (id === seq.current) setState((s) => ({ data: quiet ? s.data : null, error, loading: false }))
      }
    },
    [path],
  )

  useEffect(() => {
    load()
  }, [load])

  // After offline changes sync, refresh quietly so screens show the server's view.
  useEffect(() => {
    const onSynced = () => load(true)
    window.addEventListener('offline:synced', onSynced)
    return () => window.removeEventListener('offline:synced', onSynced)
  }, [load])

  return { ...state, reload: load }
}
