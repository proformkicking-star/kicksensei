'use client'

/**
 * Favorite toggle: outline star when off, filled gold star when on.
 * Stops the tap so a star on a card never opens the kick.
 */
export default function FavoriteStar({ favorited, onToggle, size = 18, overlay = false, style }: {
  favorited: boolean
  onToggle: () => void
  size?: number
  /** Dark round backing, for use on top of a picture. */
  overlay?: boolean
  style?: React.CSSProperties
}) {
  return (
    <button
      type="button"
      aria-label={favorited ? 'Remove from favorites' : 'Add to favorites'}
      aria-pressed={favorited}
      onClick={e => { e.stopPropagation(); e.preventDefault(); onToggle() }}
      onKeyDown={e => e.stopPropagation()}
      style={{
        width: size + 16, height: size + 16, borderRadius: '50%', padding: 0, cursor: 'pointer', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: overlay ? 'rgba(0,0,0,0.45)' : 'var(--surface-2)',
        border: overlay ? '1px solid rgba(255,255,255,0.14)' : '1px solid var(--border-strong)',
        backdropFilter: overlay ? 'blur(4px)' : undefined, WebkitBackdropFilter: overlay ? 'blur(4px)' : undefined,
        ...style,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 24 24" fill={favorited ? 'var(--gold)' : 'none'} stroke={favorited ? 'var(--gold)' : 'rgba(255,255,255,0.8)'} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <polygon points="12 2.5 15 8.7 21.8 9.6 16.9 14.3 18.1 21 12 17.8 5.9 21 7.1 14.3 2.2 9.6 9 8.7 12 2.5" />
      </svg>
    </button>
  )
}
