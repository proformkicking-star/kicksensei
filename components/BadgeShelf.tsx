'use client'
// Profile's badges: the 10 badges, each with its one-line "How to earn". Earned ones in color
// (tap to share), unearned ones as locked silhouettes. Legacy badges sit in a collapsed section.
import { useEffect, useState } from 'react'
import { ACTIVE_BADGES, LEGACY_BADGES, badgeColors, type BadgeDef } from '@/lib/badges'
import { LOCK_SVG } from '@/lib/badgeIcons'
import BadgeIcon from './BadgeIcon'

/** One round badge. Locked = dark silhouette with a padlock. */
export function BadgeMedallion({ def, earned, size = 62, shine = false }: { def: BadgeDef; earned: boolean; size?: number; shine?: boolean }) {
  const c = badgeColors(def)
  return (
    <div className={`pf-badge${shine ? ' pf-badge-shine' : ''}`} style={{
      width: size, height: size, borderRadius: '50%', position: 'relative', flexShrink: 0,
      background: earned ? c.bg : 'rgba(8,11,14,0.85)',
      border: earned ? `1.5px solid ${c.border}` : '1.5px solid rgba(255,255,255,0.08)',
      boxShadow: earned ? `0 0 14px ${c.glow}` : 'inset 0 2px 8px rgba(0,0,0,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <BadgeIcon category={def.category} size={Math.round(size * 0.42)} color={earned ? c.text : 'rgba(255,255,255,0.13)'} />
      {!earned && (
        <span style={{
          position: 'absolute', top: -2, right: -2, width: Math.round(size * 0.32), height: Math.round(size * 0.32), borderRadius: '50%',
          background: '#1B232B', border: '1px solid rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width={Math.round(size * 0.17)} height={Math.round(size * 0.17)} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: LOCK_SVG('rgba(255,255,255,0.5)') }} />
        </span>
      )}
    </div>
  )
}

export default function BadgeShelf({ earned, userId, onShare }: { earned: string[]; userId: string | null; onShare: (d: BadgeDef) => void }) {
  const [legacyOpen, setLegacyOpen] = useState(false)
  // Badges earned since the last Profile visit shine once (none on the first visit).
  const [shine, setShine] = useState<string[]>([])
  const earnedKey = earned.join(',')
  useEffect(() => {
    if (!userId) return
    const key = `ks-badges-v3-profile-seen-${userId}`
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) { const seen: string[] = JSON.parse(raw); setShine(earned.filter(id => !seen.includes(id))) }
      localStorage.setItem(key, JSON.stringify(earned))
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, earnedKey])

  const legacy = LEGACY_BADGES.filter(b => earned.includes(b.id))
  return (
    <div style={{ padding: '0 20px 20px' }}>
      <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 12, marginTop: -4 }}>Earned for form, fixes and learning. Tap an earned badge to share it.</div>
      <div className="pf-badge-list">
        {ACTIVE_BADGES.map(b => {
          const has = earned.includes(b.id), c = badgeColors(b)
          const body = (
            <>
              <BadgeMedallion def={b} earned={has} size={52} shine={shine.includes(b.id)} />
              <div style={{ minWidth: 0, textAlign: 'left' }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: has ? c.text : 'var(--text-secondary)' }}>{b.label}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', lineHeight: 1.4, marginTop: 2 }}>
                  {has ? <span style={{ color: 'var(--text-secondary)' }}>Earned · </span> : <span>How to earn: </span>}{b.description}
                </div>
              </div>
            </>
          )
          const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 14, padding: '10px 12px', borderRadius: 14, background: 'var(--surface-1, rgba(255,255,255,0.03))', border: `1px solid ${has ? c.border : 'var(--border)'}`, width: '100%', fontFamily: 'inherit' }
          return has
            ? <button key={b.id} onClick={() => onShare(b)} aria-label={`${b.label}, earned. Share this badge.`} style={{ ...style, cursor: 'pointer' }}>{body}</button>
            : <div key={b.id} aria-label={`${b.label}, locked. How to earn: ${b.description}`} style={{ ...style, opacity: 0.85 }}>{body}</div>
        })}
      </div>

      {legacy.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <button onClick={() => setLegacyOpen(o => !o)} aria-expanded={legacyOpen}
            style={{ background: 'none', border: 'none', padding: '6px 0', color: 'var(--text-secondary)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ display: 'inline-block', transform: legacyOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>›</span>
            Legacy badges ({legacy.length})
          </button>
          {legacyOpen && (
            <>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '4px 0 12px' }}>Earned under the earlier badge rules. These are no longer awarded.</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '14px 8px' }}>
                {legacy.map(b => (
                  <button key={b.id} onClick={() => onShare(b)} aria-label={`${b.label} (legacy). Share this badge.`}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', minWidth: 0 }}>
                    <BadgeMedallion def={b} earned size={44} />
                    <div style={{ fontSize: 10, color: badgeColors(b).text, fontWeight: 700, textAlign: 'center', lineHeight: 1.2 }}>{b.label}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export const earnedActiveCount = (earned: string[]) => ACTIVE_BADGES.filter(b => earned.includes(b.id)).length
