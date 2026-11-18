'use client'
import { BADGE_DEFS, CATEGORY_COLORS } from '@/lib/badges'
import { TITLE_DEFS } from '@/lib/customization'
import BadgeIcon from './BadgeIcon'

export function FeaturedBadgeDot({
  badgeId, size = 22, position = 'bottom-right',
}: {
  badgeId: string
  size?: number
  position?: 'bottom-right' | 'bottom-left'
}) {
  const def = BADGE_DEFS.find(b => b.id === badgeId)
  if (!def) return null
  const c = CATEGORY_COLORS[def.category]
  const iconSize = Math.round(size * 0.48)
  const posStyle = position === 'bottom-left' ? { bottom: -1, left: -1 } : { bottom: -1, right: -1 }
  return (
    <div style={{
      position: 'absolute', ...posStyle,
      width: size, height: size, borderRadius: '50%',
      background: c.bg, border: `1.5px solid ${c.border}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      boxShadow: `0 0 6px ${c.glow}`,
    }}>
      <BadgeIcon category={def.category} size={iconSize} color={c.text} />
    </div>
  )
}

export function FeaturedTitleLabel({ titleId, style }: { titleId: string; style?: React.CSSProperties }) {
  const def = TITLE_DEFS.find(t => t.id === titleId)
  if (!def) return null
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', marginTop: 4,
      background: `${def.color}18`, border: `1px solid ${def.color}35`,
      borderRadius: 6, padding: '2px 8px',
      fontSize: 10, fontWeight: 800, color: def.color,
      letterSpacing: def.id === 'transcendent' ? 1.5 : 0.3,
      ...style,
    }}>
      {def.label}
    </span>
  )
}
