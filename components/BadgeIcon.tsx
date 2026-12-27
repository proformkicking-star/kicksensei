import { BADGE_ICON_SVG, type BadgeIconKey } from '@/lib/badgeIcons'

/** A badge's icon (shapes in lib/badgeIcons.ts, shared with the share-card images). */
export default function BadgeIcon({ category, size = 26, color }: { category: BadgeIconKey; size?: number; color: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BADGE_ICON_SVG[category](color) }} />
}
