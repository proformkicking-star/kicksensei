'use client'
// A kick video whose preview is faded like the kick thumbnails on My Kicks and Home
// (KickCard: imageOpacity 0.28), so the background art shows through, with a play button on top.
// Once it plays it is shown at full opacity with the normal controls, and stays that way while
// playing or paused part-way. It fades back only when it is back at the start (or has ended).
// Uses kickVideoProps, so Safari still gets the poster / first-frame fix.
import { useEffect, useRef, useState } from 'react'
import { kickVideoProps } from '@/lib/videoPreview'

/** Same fade as the kick thumbnails on My Kicks and Home. */
export const PREVIEW_OPACITY = 0.28
/**
 * Frosted backing behind the faded preview (recruiting pages only): the same glass as the app's
 * cards (var(--card-bg) + var(--card-blur)) with a slight dark tint, so the background art behind
 * is softly blurred instead of sharp. Only the backing is blurred; the video/image stays crisp.
 */
export const FROSTED_BACKING: React.CSSProperties = {
  background: 'linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.25)), var(--card-bg)',
  backdropFilter: 'var(--card-blur)',
  WebkitBackdropFilter: 'var(--card-blur)',
}
/** Paused at or before this many seconds counts as "back at the start". */
const START_SECONDS = 0.15

export default function FadedVideo({ src, poster, autoPlay, onEnded, onError, label = 'Play video', style }: {
  src: string
  poster?: string | null
  autoPlay?: boolean
  onEnded?: () => void
  onError?: () => void
  label?: string
  style?: React.CSSProperties
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)

  // A new video starts as a faded preview again.
  useEffect(() => { setStarted(false) }, [src])

  const backAtStart = () => {
    const v = ref.current
    if (v && v.paused && v.currentTime <= START_SECONDS) setStarted(false)
  }

  const play = () => {
    const v = ref.current
    if (!v) return
    setStarted(true)
    v.play().catch(() => setStarted(false))
  }

  return (
    <div style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', ...(started ? { background: '#000' } : FROSTED_BACKING), transition: 'background 0.2s', ...style }}>
      <video
        ref={ref}
        {...kickVideoProps(src, poster)}
        controls={started}
        autoPlay={autoPlay}
        onPlay={() => setStarted(true)}
        onSeeked={backAtStart}
        onPause={backAtStart}
        onEnded={() => {
          // Back to the preview, then let the page move on to the next video if it wants to.
          const v = ref.current
          if (v) v.currentTime = 0
          setStarted(false)
          onEnded?.()
        }}
        onError={onError}
        style={{ width: '100%', display: 'block', maxHeight: 420, background: 'transparent', opacity: started ? 1 : PREVIEW_OPACITY, transition: 'opacity 0.2s' }}
      />
      {!started && (
        <button type="button" onClick={play} aria-label={label}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <span style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '2px solid rgba(255,255,255,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 18px rgba(0,0,0,0.4)' }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff" aria-hidden="true" style={{ marginLeft: 4 }}><polygon points="6 4 20 12 6 20 6 4" /></svg>
          </span>
        </button>
      )}
    </div>
  )
}
