import { useCallback, useEffect, useRef, useState } from 'react'
import { Columns2, Eraser, MessageSquare, Pause, PenLine, Play, Plus, RotateCcw, SkipBack, SkipForward, ThumbsUp, Trash2, Wrench } from 'lucide-react'
import { api } from '../lib/api.js'
import { useToast } from '../lib/toast.jsx'
import { useT } from '../lib/i18n.jsx'
import { cap, fmtDate } from '../lib/format.js'
import { Modal } from './ui.jsx'

/**
 * Video review (FR-C07, FR-C08, FR-F03): timestamped coach notes with freehand drawing on the frame,
 * slow motion and frame stepping, and side-by-side comparison of two clips with synced playback.
 */

const KINDS = {
  note: { label: 'Note', icon: MessageSquare, color: '#22d3ee' },
  good: { label: 'Good', icon: ThumbsUp, color: '#c8ff2e' },
  fix: { label: 'Work on', icon: Wrench, color: '#ffb020' },
}
const SPEEDS = [0.25, 0.5, 1]
const FRAME = 1 / 30

const fmtT = (t) => {
  const m = Math.floor(t / 60)
  const s = t - m * 60
  return `${m}:${s.toFixed(1).padStart(4, '0')}`
}

/** Strokes are stored in 0–1 coordinates of the video frame, so they line up at any screen size. */
function paint(canvas, strokes, live) {
  if (!canvas) return
  const { width: w, height: h } = canvas.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr)
  if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of [...strokes, ...(live ? [live] : [])]) {
    ctx.strokeStyle = s.c
    ctx.lineWidth = 4
    ctx.shadowColor = s.c
    ctx.shadowBlur = 8
    ctx.beginPath()
    s.p.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)))
    ctx.stroke()
  }
}

/** Player with a drawing layer whose box matches the video frame exactly. */
function Stage({ src, videoRef, strokes, drawing, onStroke, color, onTime, onMeta }) {
  const canvas = useRef(null)
  const live = useRef(null)
  const [ratio, setRatio] = useState(16 / 9)

  useEffect(() => {
    paint(canvas.current, strokes, null)
  }, [strokes, ratio])

  useEffect(() => {
    const onResize = () => paint(canvas.current, strokes, null)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [strokes])

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect()
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]
  }

  return (
    <div className="vr-stage" style={{ aspectRatio: ratio }}>
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => {
          if (e.target.videoWidth) setRatio(e.target.videoWidth / e.target.videoHeight)
          onMeta?.(e.target)
        }}
        onTimeUpdate={(e) => onTime?.(e.target.currentTime)}
        onSeeked={(e) => onTime?.(e.target.currentTime)}
        onClick={(e) => !drawing && (e.target.paused ? e.target.play() : e.target.pause())}
      />
      <canvas
        ref={canvas}
        className={drawing ? 'drawing' : ''}
        onPointerDown={(e) => {
          if (!drawing) return
          e.currentTarget.setPointerCapture(e.pointerId)
          live.current = { c: color, p: [point(e)] }
        }}
        onPointerMove={(e) => {
          if (!drawing || !live.current) return
          live.current.p.push(point(e))
          paint(canvas.current, strokes, live.current)
        }}
        onPointerUp={() => {
          if (live.current?.p.length > 1) onStroke(live.current)
          live.current = null
        }}
      />
    </div>
  )
}

function Transport({ videoRef, playing, speed, setSpeed }) {
  const v = () => videoRef.current
  const step = (d) => {
    v().pause()
    v().currentTime = Math.max(0, v().currentTime + d)
  }
  return (
    <div className="row wrap" style={{ gap: 6 }}>
      <button className="btn sm icon" onClick={() => step(-FRAME)} aria-label="Back one frame" title="Back one frame">
        <SkipBack size={15} />
      </button>
      <button className="btn primary sm" onClick={() => (v().paused ? v().play() : v().pause())} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? <Pause size={15} /> : <Play size={15} />}
      </button>
      <button className="btn sm icon" onClick={() => step(FRAME)} aria-label="Forward one frame" title="Forward one frame">
        <SkipForward size={15} />
      </button>
      <div className="seg" role="radiogroup" aria-label="Playback speed">
        {SPEEDS.map((s) => (
          <button key={s} role="radio" aria-checked={speed === s} className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>
    </div>
  )
}

function usePlayback(videoRef) {
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeedState] = useState(1)
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const on = () => setPlaying(true)
    const off = () => setPlaying(false)
    v.addEventListener('play', on)
    v.addEventListener('pause', off)
    v.addEventListener('ended', off)
    return () => {
      v.removeEventListener('play', on)
      v.removeEventListener('pause', off)
      v.removeEventListener('ended', off)
    }
  }, [videoRef])
  const setSpeed = (s) => {
    setSpeedState(s)
    if (videoRef.current) videoRef.current.playbackRate = s
  }
  return { playing, speed, setSpeed }
}

export function VideoReviewModal({ video, videos, onClose, onChanged }) {
  const toast = useToast()
  const { t } = useT()
  const videoRef = useRef(null)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [notes, setNotes] = useState(null)
  const [canAnnotate, setCanAnnotate] = useState(false)
  const [draft, setDraft] = useState(null) // { t, kind, text, strokes }
  const [comparing, setComparing] = useState(false)
  const { playing, speed, setSpeed } = usePlayback(videoRef)

  const load = useCallback(
    () =>
      api(`/videos/${video.id}/annotations`)
        .then((d) => {
          setNotes(d.annotations)
          setCanAnnotate(d.canAnnotate)
        })
        .catch((e) => toast(e.message, 'err')),
    [video.id, toast],
  )
  useEffect(() => {
    load()
  }, [load])

  // Show a note's drawing while the playhead is within half a second of it.
  const near = (notes ?? []).filter((n) => n.drawing && Math.abs(n.t - time) < 0.5)
  const strokes = draft ? draft.strokes : near.flatMap((n) => n.drawing)

  const seek = (to) => {
    const v = videoRef.current
    v.pause()
    v.currentTime = to
    setTime(to)
  }

  function startNote() {
    videoRef.current.pause()
    setDraft({ t: videoRef.current.currentTime, kind: 'fix', text: '', strokes: [], drawing: true })
  }

  async function saveNote(e) {
    e.preventDefault()
    try {
      await api(`/videos/${video.id}/annotations`, {
        method: 'POST',
        body: { t: draft.t, kind: draft.kind, text: draft.text, drawing: draft.strokes.length ? draft.strokes : null },
      })
      setDraft(null)
      toast('Note added · player and parents notified')
      load()
      onChanged?.()
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  async function remove(n) {
    try {
      await api(`/videos/${video.id}/annotations/${n.id}`, { method: 'DELETE' })
      load()
      onChanged?.()
    } catch (err) {
      toast(err.message, 'err')
    }
  }

  if (comparing) return <CompareModal videos={videos} left={video} onClose={() => setComparing(false)} />

  return (
    <Modal title={video.original_name} onClose={onClose} width={1040}>
      <div className="vr-layout">
        <div className="stack" style={{ gap: 10, minWidth: 0 }}>
          <Stage
            src={video.url}
            videoRef={videoRef}
            strokes={strokes}
            drawing={!!draft?.drawing}
            color={KINDS[draft?.kind ?? 'note'].color}
            onStroke={(s) => setDraft((d) => ({ ...d, strokes: [...d.strokes, s] }))}
            onTime={setTime}
            onMeta={(v) => setDuration(v.duration || 0)}
          />
          <div className="vr-timeline" role="slider" aria-label="Video position" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(time)} tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') seek(Math.min(duration, time + 1))
              if (e.key === 'ArrowLeft') seek(Math.max(0, time - 1))
            }}
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              if (duration) seek(((e.clientX - r.left) / r.width) * duration)
            }}
          >
            <i style={{ width: `${duration ? (time / duration) * 100 : 0}%` }} />
            {duration > 0 &&
              (notes ?? []).map((n) => (
                <b key={n.id} title={`${fmtT(n.t)} · ${n.text}`} style={{ left: `${(n.t / duration) * 100}%`, background: KINDS[n.kind].color }} />
              ))}
          </div>
          <div className="row between wrap" style={{ gap: 8 }}>
            <Transport videoRef={videoRef} playing={playing} speed={speed} setSpeed={setSpeed} />
            <div className="row" style={{ gap: 8 }}>
              <span className="num small muted">{fmtT(time)} / {fmtT(duration)}</span>
              {videos.length > 1 && (
                <button className="btn sm" onClick={() => setComparing(true)}>
                  <Columns2 size={15} /> {t('Compare')}
                </button>
              )}
            </div>
          </div>
          <div className="small muted">
            {cap(video.discipline ?? 'general')} · uploaded by {video.uploaded_by_name} · {fmtDate(video.created_at)}
          </div>
        </div>

        <div className="stack vr-notes" style={{ gap: 10 }}>
          <div className="row between">
            <h3 style={{ margin: 0 }}>
              <MessageSquare size={17} /> {t('Coach notes')} {notes?.length ? <span className="pill">{notes.length}</span> : null}
            </h3>
            {canAnnotate && !draft && (
              <button className="btn primary sm" onClick={startNote}>
                <Plus size={15} /> Note at {fmtT(time)}
              </button>
            )}
          </div>

          {draft && (
            <form className="card stack" style={{ padding: 12, gap: 10 }} onSubmit={saveNote}>
              <div className="row between wrap" style={{ gap: 6 }}>
                <span className="pill cyan num">{fmtT(draft.t)}</span>
                <div className="seg" role="radiogroup" aria-label="Note type">
                  {Object.entries(KINDS).map(([k, v]) => (
                    <button type="button" key={k} role="radio" aria-checked={draft.kind === k} className={draft.kind === k ? 'on' : ''} onClick={() => setDraft((d) => ({ ...d, kind: k }))}>
                      <v.icon size={13} /> {v.label}
                    </button>
                  ))}
                </div>
              </div>
              <input className="input" autoFocus maxLength={500} required placeholder="e.g. Front elbow drops at release" value={draft.text} onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))} />
              <div className="row wrap" style={{ gap: 6 }}>
                <button type="button" className={`btn sm ${draft.drawing ? 'primary' : ''}`} onClick={() => setDraft((d) => ({ ...d, drawing: !d.drawing }))}>
                  <PenLine size={14} /> {draft.drawing ? 'Drawing on frame' : 'Draw on frame'}
                </button>
                {draft.strokes.length > 0 && (
                  <button type="button" className="btn ghost sm" onClick={() => setDraft((d) => ({ ...d, strokes: d.strokes.slice(0, -1) }))}>
                    <Eraser size={14} /> Undo line
                  </button>
                )}
                <span className="grow" />
                <button type="button" className="btn ghost sm" onClick={() => setDraft(null)}>{t('Cancel')}</button>
                <button className="btn primary sm" disabled={!draft.text.trim()}>{t('Save')}</button>
              </div>
            </form>
          )}

          {notes && !notes.length && !draft && (
            <div className="small muted" style={{ padding: '8px 2px' }}>
              {canAnnotate ? 'Pause on a key moment and add a note. Draw on the frame to show the angle or position.' : 'No notes on this clip yet.'}
            </div>
          )}
          <div className="stack" style={{ gap: 6, overflowY: 'auto', maxHeight: 420 }}>
            {(notes ?? []).map((n) => {
              const K = KINDS[n.kind]
              const active = Math.abs(n.t - time) < 0.5
              return (
                <div key={n.id} className={`vr-note ${active ? 'on' : ''}`} style={{ '--k': K.color }} onClick={() => seek(n.t)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && seek(n.t)}>
                  <span className="num vr-t">{fmtT(n.t)}</span>
                  <div className="grow">
                    <div className="small">
                      <K.icon size={13} color={K.color} /> {n.text}
                      {n.drawing && <PenLine size={12} className="muted" style={{ marginLeft: 6 }} aria-label="has drawing" />}
                    </div>
                    <div className="tiny muted">{n.author_name}</div>
                  </div>
                  {n.mine && (
                    <button
                      className="btn ghost icon sm"
                      aria-label="Delete note"
                      onClick={(e) => {
                        e.stopPropagation()
                        remove(n)
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </Modal>
  )
}

function CompareSide({ refEl, video, videos, value, onPick, label, onStep, onTime }) {
  return (
    <div className="stack" style={{ gap: 8, minWidth: 0 }}>
      <select className="input" value={value ?? ''} onChange={(e) => onPick(Number(e.target.value))} aria-label={label}>
        {videos.map((v) => (
          <option key={v.id} value={v.id}>
            {fmtDate(v.created_at)} · {cap(v.discipline ?? 'general')} · {v.original_name}
          </option>
        ))}
      </select>
      {video && <Stage src={video.url} videoRef={refEl} strokes={[]} drawing={false} onTime={onTime} />}
      <div className="row between">
        <div className="row" style={{ gap: 6 }}>
          <button className="btn sm icon" onClick={() => onStep(refEl, -FRAME)} aria-label={`${label}: back one frame`}>
            <SkipBack size={14} />
          </button>
          <button className="btn sm icon" onClick={() => onStep(refEl, FRAME)} aria-label={`${label}: forward one frame`}>
            <SkipForward size={14} />
          </button>
        </div>
        <span className="num small muted">{fmtT(refEl.current?.currentTime ?? 0)}</span>
      </div>
    </div>
  )
}

/**
 * Side-by-side comparison (FR-C08). Step each clip to the same moment (e.g. ball release),
 * tap "Sync here", then play or scrub both together.
 */
export function CompareModal({ videos, left, onClose }) {
  const { t } = useT()
  const a = useRef(null)
  const b = useRef(null)
  const [leftId, setLeftId] = useState(left?.id ?? videos[0]?.id)
  const [rightId, setRightId] = useState(() => videos.find((v) => v.id !== (left?.id ?? videos[0]?.id))?.id)
  const [anchor, setAnchor] = useState(null) // [tA, tB]
  const [speed, setSpeed] = useState(0.5)
  const [playing, setPlaying] = useState(false)
  const [, force] = useState(0)
  const L = videos.find((v) => v.id === leftId)
  const R = videos.find((v) => v.id === rightId)

  useEffect(() => {
    for (const r of [a, b]) if (r.current) r.current.playbackRate = speed
  }, [speed, leftId, rightId])


  const both = (fn) => [a.current, b.current].forEach((v) => v && fn(v))
  const toggle = () => {
    if (playing) {
      both((v) => v.pause())
      setPlaying(false)
    } else {
      both((v) => v.play())
      setPlaying(true)
    }
  }
  const restart = () => {
    both((v) => v.pause())
    setPlaying(false)
    if (anchor) {
      a.current.currentTime = anchor[0]
      b.current.currentTime = anchor[1]
    } else both((v) => (v.currentTime = 0))
  }
  const stepOne = (ref, d) => {
    ref.current.pause()
    setPlaying(false)
    ref.current.currentTime = Math.max(0, ref.current.currentTime + d)
    force((x) => x + 1)
  }
  const tick = () => force((x) => x + 1)
  const sync = () => {
    setAnchor([a.current.currentTime, b.current.currentTime])
    force((x) => x + 1)
  }

  return (
    <Modal title={t('Compare')} onClose={onClose} width={1180}>
      <div className="grid g-2" style={{ gap: 16 }}>
        <CompareSide refEl={a} video={L} videos={videos} value={leftId} onPick={(id) => { setLeftId(id); setAnchor(null) }} label="Left clip" onStep={stepOne} onTime={tick} />
        <CompareSide refEl={b} video={R} videos={videos} value={rightId} onPick={(id) => { setRightId(id); setAnchor(null) }} label="Right clip" onStep={stepOne} onTime={tick} />
      </div>
      <div className="row between wrap" style={{ gap: 10, marginTop: 14 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn primary" onClick={toggle}>
            {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'Pause both' : 'Play both'}
          </button>
          <button className="btn" onClick={restart}>
            <RotateCcw size={15} /> {anchor ? 'Back to sync point' : 'Restart'}
          </button>
          <div className="seg" role="radiogroup" aria-label="Playback speed">
            {SPEEDS.map((s) => (
              <button key={s} role="radio" aria-checked={speed === s} className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>
                {s}×
              </button>
            ))}
          </div>
        </div>
        <button className={`btn ${anchor ? '' : 'primary'}`} onClick={sync}>
          {anchor ? `Synced at ${fmtT(anchor[0])} ↔ ${fmtT(anchor[1])} · re-sync` : 'Sync here'}
        </button>
      </div>
      <div className="tiny muted" style={{ marginTop: 8 }}>
        Step each clip to the same moment (for example ball release or bat contact), tap Sync here, then play both in slow motion.
      </div>
    </Modal>
  )
}
