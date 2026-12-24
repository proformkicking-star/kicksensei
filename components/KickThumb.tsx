import type { CSSProperties } from 'react'

/** Kick type icon, drawn like the ones on the upload screen. */
export function KickTypeIcon({ type, size = 26, color = 'currentColor' }: { type: string; size?: number; color?: string }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (type === 'Kickoff') return <svg {...common}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
  if (type === 'Punt') return <svg {...common}><path d="M4 20 Q12 3 20 7"/><polyline points="16 4 20 7 17 11"/></svg>
  return <svg {...common}><line x1="12" y1="22" x2="12" y2="10"/><line x1="6" y1="10" x2="18" y2="10"/><line x1="6" y1="10" x2="6" y2="2"/><line x1="18" y1="10" x2="18" y2="2"/></svg>
}

/**
 * A kick's picture, filling its box: the saved thumbnail (or a saved frame), lazy-loaded.
 * Kicks without one (text-only analyses) get a clean placeholder with the kick type icon.
 */
export default function KickThumb({ kick, fallbackSrc, iconSize = 30, style }: {
  kick: any; fallbackSrc?: string | null; iconSize?: number; style?: CSSProperties
}) {
  const src: string | null = kick?.thumbnail_url || fallbackSrc || null
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(145deg, #12262A 0%, #0D1519 60%, #0A0F13 100%)', ...style }}>
      {src
        ? <img src={src} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : <div style={{ position: 'absolute', inset: '0 0 22% 0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-alt)', opacity: 0.55 }}>
            <KickTypeIcon type={kick?.kick_type} size={iconSize} />
          </div>}
    </div>
  )
}
