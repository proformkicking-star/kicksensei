'use client'
import { useState } from 'react'
import type { CSSProperties } from 'react'

/** Kick type icon, drawn like the ones on the upload screen. */
export function KickTypeIcon({ type, size = 26, color = 'currentColor' }: { type: string; size?: number; color?: string }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (type === 'Kickoff') return <svg {...common}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
  if (type === 'Punt') return <svg {...common}><path d="M4 20 Q12 3 20 7"/><polyline points="16 4 20 7 17 11"/></svg>
  return <svg {...common}><line x1="12" y1="22" x2="12" y2="10"/><line x1="6" y1="10" x2="18" y2="10"/><line x1="6" y1="10" x2="6" y2="2"/><line x1="18" y1="10" x2="18" y2="2"/></svg>
}

/**
 * A kick's picture, filling its box: its own thumbnail (or saved frame), lazy-loaded.
 * Without one it shows a neutral placeholder: the kick type icon on the dark card, with
 * "No video" when the kick truly has no video. An image that fails to load falls back too.
 */
export default function KickThumb({ kick, fallbackSrc, iconSize = 30, showLabel = true, imageOpacity = 1, style }: {
  kick: any; fallbackSrc?: string | null; iconSize?: number; showLabel?: boolean
  /** Below 1 lets the card (and the art behind it) show through the picture. */
  imageOpacity?: number
  style?: CSSProperties
}) {
  const sources = [kick?.thumbnail_url, fallbackSrc].filter(Boolean) as string[]
  const [failed, setFailed] = useState<string[]>([])
  const src = sources.find(s => !failed.includes(s)) ?? null
  const hasVideo = !!kick?.video_url
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: src ? 'transparent' : 'linear-gradient(145deg, rgba(18,38,42,0.85) 0%, rgba(13,21,25,0.7) 60%, rgba(10,15,19,0.6) 100%)', ...style }}>
      {src
        ? <img key={src} src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(f => [...f, src])}
            // An image that already failed before the page took over (onError missed) counts as failed too.
            ref={el => { if (el && el.complete && el.naturalWidth === 0) setFailed(f => f.includes(src) ? f : [...f, src]) }}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: imageOpacity }} />
        : <div style={{ position: 'absolute', inset: '0 0 22% 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--primary-alt)' }}>
            <span style={{ opacity: 0.55, display: 'flex' }}><KickTypeIcon type={kick?.kick_type} size={iconSize} /></span>
            {showLabel && !hasVideo && (
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>No video</span>
            )}
          </div>}
    </div>
  )
}
