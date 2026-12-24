'use client'
import KickThumb from './KickThumb'
import FavoriteStar from './FavoriteStar'
import { kickResultTag } from '@/lib/kicker'
import { THUMB_PHASES } from '@/lib/thumbnail'

const fmtDate = (d: string, withYear: boolean) =>
  new Date(d).toLocaleDateString('en-US', withYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' })

/** Until a kick has a saved thumbnail, its saved Contact (or Backswing Top) frame stands in. */
export function frameThumb(frames: any[] | undefined): string | null {
  const fs = frames || []
  return THUMB_PHASES.map(p => fs.find((f: any) => f.thumbnail_data_url && String(f.phase_name).startsWith(p))).find(Boolean)?.thumbnail_data_url ?? null
}

/**
 * A kick card, used on My Kicks and in Recent Activity so both always match: the kick's own
 * thumbnail (slightly see-through) behind a dark gradient, then kick type, form score, the
 * optional result tag and the date. Kicks with no video get the kick type placeholder.
 */
export default function KickCard({ kick, frames, onClick, onToggleFavorite, selected = false, compareCheck = false, compact = false }: {
  kick: any
  frames?: any[]
  onClick?: () => void
  /** Shows the star in the top-right corner. */
  onToggleFavorite?: () => void
  /** Gold border (chosen for comparison). */
  selected?: boolean
  /** Show the comparison tick. */
  compareCheck?: boolean
  /** Smaller text for narrow cards (three across). */
  compact?: boolean
}) {
  const ovrRaw = kick.analysis?.ovr ?? kick.score
  const ovr = typeof ovrRaw === 'number' ? ovrRaw : null
  const ovrColor = ovr === null ? 'rgba(255,255,255,0.5)' : ovr >= 88 ? '#FBBF24' : ovr >= 75 ? '#4ADE80' : ovr >= 60 ? '#60A5FA' : '#F87171'
  const tag = kickResultTag(kick)
  const frameCount = frames?.length ?? 0
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${kick.kick_type}, form ${ovr ?? 'unscored'}`}
      onClick={onClick}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.() } }}
      style={{
        position: 'relative', aspectRatio: '4/5', borderRadius: 'var(--r-lg)', overflow: 'hidden',
        border: `2px solid ${selected ? 'var(--gold)' : 'var(--border-strong)'}`, padding: 0,
        // See-through like every other card, so the art shows faintly behind the thumbnail.
        background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)',
        cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left',
      }}
    >
      <KickThumb kick={kick} fallbackSrc={frameThumb(frames)} imageOpacity={0.28} iconSize={compact ? 24 : 30} showLabel={!compact} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.5) 65%, rgba(0,0,0,0.8) 100%)' }} />

      {frameCount > 0 && !compact && (
        <div style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(0,0,0,0.55)', borderRadius: 6, padding: '3px 7px', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', gap: 3 }}>
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.65)' }}>{frameCount}</span>
        </div>
      )}

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: compact ? '8px 9px 10px' : '10px 11px 12px' }}>
        <div style={{ fontSize: compact ? 10 : 11, color: 'var(--gold)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: compact ? 1 : 1.5, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{kick.kick_type}</div>
        {/* Form score leads; the optional result is a small tag */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
          <div style={{ fontFamily: 'var(--font-num)', fontSize: compact ? 26 : 30, fontWeight: 800, color: ovrColor, lineHeight: 1 }}>{ovr ?? '—'}</div>
          <span style={{ fontSize: compact ? 10 : 11, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: compact ? 1 : 1.5 }}>{ovr === null ? 'Unscored' : 'Form'}</span>
        </div>
        {tag && (
          <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.75)', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tag}</div>
        )}
        <div style={{ fontSize: compact ? 11 : 12, color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>{fmtDate(kick.created_at, !compact)}</div>
      </div>

      {compareCheck && (
        <div style={{ position: 'absolute', top: 8, left: 8, width: 22, height: 22, borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
      )}

      {onToggleFavorite && (
        <FavoriteStar favorited={!!kick.is_favorite} onToggle={onToggleFavorite} overlay size={compact ? 14 : 16}
          style={{ position: 'absolute', top: compact ? 5 : 7, right: compact ? 5 : 7 }} />
      )}
    </div>
  )
}
