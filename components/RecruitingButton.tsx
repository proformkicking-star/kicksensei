'use client'

/**
 * Adds a kick to (or takes it off) the Recruiting Profile, separate from Favorites.
 * A film icon with a small label: outline when off, filled gold when on.
 */
export default function RecruitingButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label={on ? 'Remove from Recruiting Profile' : 'Add to Recruiting Profile'}
      aria-pressed={on}
      title={on ? 'On your Recruiting Profile' : 'Add to Recruiting Profile'}
      onClick={e => { e.stopPropagation(); e.preventDefault(); onToggle() }}
      style={{
        height: 34, borderRadius: 17, padding: '0 10px', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6,
        background: on ? 'rgba(212,175,55,0.14)' : 'var(--surface-2)', border: `1px solid ${on ? 'var(--gold-border)' : 'var(--border-strong)'}`,
        color: on ? 'var(--gold)' : 'var(--text-secondary)', fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-body)',
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" />
      </svg>
      {on ? 'Recruiting' : 'Recruiting +'}
    </button>
  )
}
