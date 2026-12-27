import type { GlyphName } from '@/components/ui/Glyph'

export const LAUNCH_DATE = new Date('2026-06-03T00:00:00Z')

// The leaderboard's Top 3 and Transcendent titles/banner are retired. A profile that still has one
// saved as featured simply shows its tier badge and the default banner (they are never earned now).
export type TitleDef = { id: string; label: string; description: string; color: string }

export const TITLE_DEFS: TitleDef[] = [
  { id: 'rising-star',   label: 'Rising Star',   description: 'Reach OVR 70',                   color: '#94A3B8' },
  { id: 'starter',       label: 'Starter',        description: 'Reach OVR 75',                   color: '#60A5FA' },
  { id: 'elite-kicker',  label: 'Elite Kicker',   description: 'Reach OVR 80',                   color: '#4ADE80' },
  { id: 'elite-plus',    label: 'Elite+',          description: 'Reach OVR 85',                   color: '#34D399' },
  { id: 'legend',        label: 'Legend',         description: 'Reach OVR 90',                   color: '#F59E0B' },
  { id: 'goat',          label: 'GOAT',           description: 'Reach OVR 95',                   color: '#EC4899' },
  { id: 'first-adopter', label: 'First Adopter',  description: 'Signed up in the first 30 days', color: '#A78BFA' },
  { id: 'century-club',  label: 'Century Club',   description: 'Log 100 kicks',                  color: '#FB923C' },
]

export type BannerDef = { id: string; label: string; description: string }

export const BANNER_DEFS: BannerDef[] = [
  { id: 'default',      label: 'Default',       description: 'Always available'  },
  { id: 'legend',       label: 'Legend Aura',   description: 'Reach OVR 90'      },
  { id: 'elite-aurora', label: 'Elite Aurora',  description: 'Reach OVR 95'      },
  { id: 'captain',      label: 'Captain',       description: 'Invite a teammate who completes a first analysis' },
]

export const TITLE_GLYPH: Record<string, GlyphName> = {
  'rising-star':   'star',
  'starter':       'football',
  'elite-kicker':  'flame',
  'elite-plus':    'gem',
  'legend':        'shield',
  'goat':          'medal',
  'first-adopter': 'clock',
  'century-club':  'target',
}

export function computeEarnedTitleIds({
  ovr, kickCount, createdAt,
}: {
  ovr: number; kickCount: number; createdAt?: string | null
}): string[] {
  const earned: string[] = []
  if (ovr >= 70) earned.push('rising-star')
  if (ovr >= 75) earned.push('starter')
  if (ovr >= 80) earned.push('elite-kicker')
  if (ovr >= 85) earned.push('elite-plus')
  if (ovr >= 90) earned.push('legend')
  if (ovr >= 95) earned.push('goat')
  if (kickCount >= 100) earned.push('century-club')
  if (createdAt) {
    const cutoff = new Date(LAUNCH_DATE.getTime() + 30 * 24 * 60 * 60 * 1000)
    if (new Date(createdAt) <= cutoff) earned.push('first-adopter')
  }
  return earned
}

export function computeEarnedBannerIds({ ovr, captain = false }: { ovr: number; captain?: boolean }): string[] {
  const earned = ['default']
  if (ovr >= 90) earned.push('legend')
  if (ovr >= 95) earned.push('elite-aurora')
  if (captain) earned.push('captain') // "Invite a teammate" reward
  return earned
}

/** Has this athlete unlocked the Captain card frame? (false until the referral tables exist) */
export async function loadCaptainFrame(sb: any, userId: string): Promise<boolean> {
  try {
    const { data, error } = await sb.from('referral_rewards').select('reward').eq('user_id', userId).eq('reward', 'captain_frame').limit(1)
    return !error && !!data?.length
  } catch { return false }
}

export function getActiveBanner(featuredBanner: string | null, earnedBannerIds: string[]): string {
  if (featuredBanner && earnedBannerIds.includes(featuredBanner)) return featuredBanner
  if (earnedBannerIds.includes('elite-aurora')) return 'elite-aurora'
  if (earnedBannerIds.includes('legend')) return 'legend'
  return 'default'
}
