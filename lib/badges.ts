import { calcOVR } from './kicker'

export type BadgeCategory = 'kicks' | 'ovr' | 'technique'

export interface BadgeDef {
  id: string
  label: string
  description: string
  category: BadgeCategory
}

export const BADGE_DEFS: BadgeDef[] = [
  // Kicks logged — white/silver + trophy
  { id: 'kicks-1',    label: 'First Kick',   description: 'Logged your first kick',          category: 'kicks' },
  { id: 'kicks-5',    label: '5 Kicks',      description: '5 kicks logged',                  category: 'kicks' },
  { id: 'kicks-25',   label: '25 Kicks',     description: '25 kicks logged',                 category: 'kicks' },
  { id: 'kicks-50',   label: '50 Kicks',     description: '50 kicks logged',                 category: 'kicks' },
  { id: 'kicks-100',  label: '100 Kicks',    description: '100 kicks logged',                category: 'kicks' },
  // OVR — green + star
  { id: 'ovr-70',     label: 'Rising Star',  description: 'Reached OVR 70',                  category: 'ovr' },
  { id: 'ovr-75',     label: 'Starter',      description: 'Reached OVR 75',                  category: 'ovr' },
  { id: 'ovr-80',     label: 'Elite',        description: 'Reached OVR 80',                  category: 'ovr' },
  { id: 'ovr-85',     label: 'Elite+',       description: 'Reached OVR 85',                  category: 'ovr' },
  { id: 'ovr-90',     label: 'Legend',       description: 'Reached OVR 90',                  category: 'ovr' },
  { id: 'ovr-95',     label: 'GOAT Tier',    description: 'Reached OVR 95',                  category: 'ovr' },
  // Technique — blue + target
  { id: 'tech-80',    label: 'Sharp',        description: 'First kick with 80+ technique',   category: 'technique' },
  { id: 'tech-85x5',  label: 'Consistent',   description: '5 kicks with 85+ technique',      category: 'technique' },
  { id: 'tech-90x10', label: 'Surgeon',      description: '10 kicks with 90+ technique',     category: 'technique' },
]

export const TOTAL_BADGE_COUNT = BADGE_DEFS.length // 14

export const SECRET_BADGE_ID = 'goat-all'

export const CATEGORY_COLORS: Record<BadgeCategory, {
  bg: string; border: string; text: string; glow: string
}> = {
  kicks:     { bg: 'rgba(203,213,225,0.15)', border: 'rgba(203,213,225,0.35)', text: '#CBD5E1', glow: 'rgba(203,213,225,0.25)' },
  ovr:       { bg: 'rgba(34,197,94,0.12)',   border: 'rgba(34,197,94,0.35)',   text: '#4ADE80', glow: 'rgba(34,197,94,0.3)'   },
  technique: { bg: 'rgba(96,165,250,0.12)',  border: 'rgba(96,165,250,0.35)',  text: '#60A5FA', glow: 'rgba(96,165,250,0.3)'  },
}

export function computeEarnedBadgeIds(kicks: any[]): string[] {
  if (!kicks.length) return []
  const ovr = calcOVR(kicks)
  const n = kicks.length
  const tech80 = kicks.filter((k: any) => k.score >= 80).length
  const tech85 = kicks.filter((k: any) => k.score >= 85).length
  const tech90 = kicks.filter((k: any) => k.score >= 90).length

  const earned: string[] = []

  if (n >= 1)   earned.push('kicks-1')
  if (n >= 5)   earned.push('kicks-5')
  if (n >= 25)  earned.push('kicks-25')
  if (n >= 50)  earned.push('kicks-50')
  if (n >= 100) earned.push('kicks-100')

  if (ovr >= 70) earned.push('ovr-70')
  if (ovr >= 75) earned.push('ovr-75')
  if (ovr >= 80) earned.push('ovr-80')
  if (ovr >= 85) earned.push('ovr-85')
  if (ovr >= 90) earned.push('ovr-90')
  if (ovr >= 95) earned.push('ovr-95')

  if (tech80 >= 1)  earned.push('tech-80')
  if (tech85 >= 5)  earned.push('tech-85x5')
  if (tech90 >= 10) earned.push('tech-90x10')

  return earned
}

export function getStoredBadgeIds(userId: string): string[] {
  try {
    const ids: string[] = JSON.parse(localStorage.getItem(`ks-badges-${userId}`) || '[]')
    // Ignore ids of badges that no longer exist (e.g. the removed distance club badges),
    // so they don't count towards "all badges earned".
    return ids.filter(id => BADGE_DEFS.some(b => b.id === id))
  } catch { return [] }
}

export function storeEarnedBadgeIds(userId: string, ids: string[]) {
  try {
    localStorage.setItem(`ks-badges-${userId}`, JSON.stringify(ids))
  } catch {}
}
