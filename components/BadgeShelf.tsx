'use client'
// Profile's badges: earned ones in color (Bronze / Silver / Gold medals for checkpoints), unearned
// ones as locked silhouettes. Tapping any badge shows how it is earned; earned ones can be shared.
import { useEffect, useMemo, useState } from 'react'
import {
  BADGE_DEFS, ACTIVE_BADGES, CHECKPOINT_BADGES, GROUP_TITLES, GROUP_LINES, TIERS, TIER_LABEL, TIER_COLORS,
  badgeColors, cpBadgeId, topTier, type BadgeDef, type BadgeGroup,
} from '@/lib/badges'
import { LOCK_SVG } from '@/lib/badgeIcons'
import BadgeIcon from './BadgeIcon'
import { ShareButton } from './ShareCardSheet'

/** One round badge. Locked = dark silhouette with a padlock. */
export function BadgeMedallion({ def, earned, size = 62, shine = false }: { def: BadgeDef; earned: boolean; size?: number; shine?: boolean }) {
  const c = badgeColors(def)
  const tier = earned ? def.tier : undefined
  return (
    <div className={`pf-badge${shine ? ' pf-badge-shine' : ''}`} style={{
      width: size, height: size, borderRadius: '50%', position: 'relative', flexShrink: 0,
      background: earned ? c.bg : 'rgba(8,11,14,0.85)',
      border: earned ? `${tier ? 2.5 : 1.5}px solid ${c.border}` : '1.5px solid rgba(255,255,255,0.08)',
      boxShadow: earned ? `0 0 ${tier === 'gold' ? 20 : 14}px ${c.glow}${tier ? `, inset 0 0 0 ${Math.max(2, size * 0.05)}px rgba(0,0,0,0.35), inset 0 0 0 ${Math.max(3, size * 0.075)}px ${c.border}` : ''}` : 'inset 0 2px 8px rgba(0,0,0,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <BadgeIcon category={def.category} size={Math.round(size * 0.42)} color={earned ? c.text : 'rgba(255,255,255,0.13)'} />
      {tier && (
        <span style={{
          position: 'absolute', bottom: -Math.round(size * 0.1), left: '50%', transform: 'translateX(-50%)',
          fontSize: Math.max(8, Math.round(size * 0.14)), fontWeight: 900, letterSpacing: 0.8, lineHeight: 1,
          padding: '2px 5px', borderRadius: 5, background: '#0B0F13', border: `1px solid ${c.border}`, color: c.text,
        }}>{TIER_LABEL[tier].toUpperCase()}</span>
      )}
      {!earned && (
        <span style={{
          position: 'absolute', top: -2, right: -2, width: Math.round(size * 0.3), height: Math.round(size * 0.3), borderRadius: '50%',
          background: '#1B232B', border: '1px solid rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width={Math.round(size * 0.16)} height={Math.round(size * 0.16)} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: LOCK_SVG('rgba(255,255,255,0.5)') }} />
        </span>
      )}
    </div>
  )
}

/** Tile = one badge, or one checkpoint with its three medals. */
type Tile = { id: string; defs: BadgeDef[]; group: BadgeGroup }

function TierPips({ defs, earned }: { defs: BadgeDef[]; earned: string[] }) {
  return (
    <div style={{ display: 'flex', gap: 4, justifyContent: 'center' }} aria-hidden="true">
      {defs.map(d => (
        <span key={d.id} style={{ width: 6, height: 6, borderRadius: 3, background: earned.includes(d.id) ? TIER_COLORS[d.tier!].text : 'rgba(255,255,255,0.12)' }} />
      ))}
    </div>
  )
}

function DetailSheet({ tile, earned, onShare, onClose }: { tile: Tile; earned: string[]; onShare: (d: BadgeDef) => void; onClose: () => void }) {
  const got = tile.defs.filter(d => earned.includes(d.id))
  const show = got[got.length - 1] ?? tile.defs[0]
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 390 }} />
      <div role="dialog" aria-modal="true" aria-label={show.label} style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, zIndex: 400,
        background: '#0F0F0F', border: '1px solid var(--border-strong)', borderBottom: 'none', borderRadius: '24px 24px 0 0',
        padding: '26px 24px calc(30px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
        animation: 'badgeSlideUp 0.35s cubic-bezier(0.34,1.56,0.64,1)',
      }}>
        <BadgeMedallion def={show} earned={got.length > 0} size={96} />
        <div style={{ textAlign: 'center', marginTop: 4 }}>
          <div style={{ fontSize: 24, fontWeight: 900, color: 'white' }}>{show.label}</div>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: got.length ? badgeColors(show).text : 'var(--text-tertiary)', marginTop: 4 }}>
            {got.length ? (show.tier ? `${TIER_LABEL[show.tier]} earned` : 'Earned') : 'Locked'}
          </div>
        </div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tile.defs.map(d => {
            const has = earned.includes(d.id)
            return (
              <div key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px' }}>
                <span style={{ fontSize: 13, fontWeight: 900, color: has ? (d.tier ? TIER_COLORS[d.tier].text : 'var(--success, #4ADE80)') : 'var(--text-tertiary)', minWidth: 16 }} aria-label={has ? 'Earned' : 'Locked'}>{has ? '✓' : '•'}</span>
                <span style={{ fontSize: 14, color: has ? 'var(--text)' : 'var(--text-secondary)', lineHeight: 1.45 }}>{d.description}</span>
              </div>
            )
          })}
        </div>
        {got.length > 0 && <ShareButton label="Share this badge" onClick={() => onShare(show)} />}
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', fontSize: 14, fontWeight: 600, cursor: 'pointer', padding: 6, fontFamily: 'inherit' }}>Close</button>
      </div>
    </>
  )
}

export default function BadgeShelf({ earned, userId, onShare }: { earned: string[]; userId: string | null; onShare: (d: BadgeDef) => void }) {
  const [open, setOpen] = useState<Tile | null>(null)
  // Badges earned since the last Profile visit shine once (none on the first visit).
  const [shine, setShine] = useState<string[]>([])
  const earnedKey = earned.join(',')
  useEffect(() => {
    if (!userId) return
    const key = `ks-badges-profile-seen-${userId}`
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) { const seen: string[] = JSON.parse(raw); setShine(earned.filter(id => !seen.includes(id))) }
      localStorage.setItem(key, JSON.stringify(earned))
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, earnedKey])

  const groups = useMemo(() => {
    const out: { group: BadgeGroup; tiles: Tile[] }[] = []
    const add = (group: BadgeGroup, tiles: Tile[]) => { if (tiles.length) out.push({ group, tiles }) }
    add('checkpoint', CHECKPOINT_BADGES.map(({ key }) => ({ id: key, group: 'checkpoint' as const, defs: TIERS.map(t => BADGE_DEFS.find(b => b.id === cpBadgeId(key, t))!) })))
    for (const g of ['achievement', 'level', 'fixer', 'knowledge'] as const) add(g, BADGE_DEFS.filter(b => b.group === g).map(b => ({ id: b.id, group: g, defs: [b] })))
    add('legacy', BADGE_DEFS.filter(b => b.group === 'legacy' && earned.includes(b.id)).map(b => ({ id: b.id, group: 'legacy' as const, defs: [b] })))
    return out
  }, [earned])

  return (
    <div style={{ padding: '0 20px 8px' }}>
      <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 14, marginTop: -4 }}>Tap a badge to see how to earn it, or to share one you've earned.</div>
      {groups.map(({ group, tiles }) => (
        <div key={group} style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.6, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>{GROUP_TITLES[group]}</div>
          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 3, marginBottom: 14, lineHeight: 1.45 }}>{GROUP_LINES[group]}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '22px 10px' }}>
            {tiles.map(tile => {
              const got = tile.defs.filter(d => earned.includes(d.id))
              const show = got[got.length - 1] ?? tile.defs[0]
              const isFamily = tile.defs.length > 1
              const tier = isFamily ? topTier(earned, tile.id as any) : null
              return (
                <button key={tile.id} onClick={() => setOpen(tile)} aria-label={`${show.label}: ${got.length ? (tier ? `${TIER_LABEL[tier]} earned` : 'earned') : 'locked'}. See how to earn it.`}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', minWidth: 0 }}>
                  <BadgeMedallion def={show} earned={got.length > 0} shine={got.some(d => shine.includes(d.id))} />
                  <div style={{ fontSize: 11, color: got.length ? badgeColors(show).text : 'var(--text-tertiary)', textAlign: 'center', fontWeight: 700, lineHeight: 1.25, letterSpacing: 0.2, marginTop: show.tier && got.length ? 4 : 0, maxWidth: 76, overflowWrap: 'anywhere' }}>{show.label}</div>
                  {isFamily && <TierPips defs={tile.defs} earned={earned} />}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {open && <DetailSheet tile={open} earned={earned} onShare={d => { setOpen(null); onShare(d) }} onClose={() => setOpen(null)} />}
    </div>
  )
}

export const earnedActiveCount = (earned: string[]) => ACTIVE_BADGES.filter(b => earned.includes(b.id)).length
