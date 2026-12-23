import type { GlyphName } from '@/components/ui/Glyph'

export const LAUNCH_DATE = new Date('2026-06-03T00:00:00Z')

export type TitleDef = { id: string; label: string; description: string; color: string }

export const TITLE_DEFS: TitleDef[] = [
  { id: 'rising-star',   label: 'Rising Star',   description: 'Reach OVR 70',                   color: '#94A3B8' },
  { id: 'starter',       label: 'Starter',        description: 'Reach OVR 75',                   color: '#60A5FA' },
  { id: 'elite-kicker',  label: 'Elite Kicker',   description: 'Reach OVR 80',                   color: '#4ADE80' },
  { id: 'elite-plus',    label: 'Elite+',          description: 'Reach OVR 85',                   color: '#34D399' },
  { id: 'legend',        label: 'Legend',         description: 'Reach OVR 90',                   color: '#F59E0B' },
  { id: 'goat',          label: 'GOAT',           description: 'Reach OVR 95',                   color: '#EC4899' },
  { id: 'top-3',         label: 'Top 3',          description: 'Legacy: early season ranking achievement', color: '#F59E0B' },
  { id: 'transcendent',  label: 'TRANSCENDENT',   description: 'Legacy: OVR 95+ elite achievement',       color: '#FFD700' },
  { id: 'first-adopter', label: 'First Adopter',  description: 'Signed up in the first 30 days', color: '#A78BFA' },
  { id: 'century-club',  label: 'Century Club',   description: 'Log 100 kicks',                  color: '#FB923C' },
]

export type BannerDef = { id: string; label: string; description: string }

export const BANNER_DEFS: BannerDef[] = [
  { id: 'default',      label: 'Default',       description: 'Always available'  },
  { id: 'legend',       label: 'Legend Aura',   description: 'Reach OVR 90'      },
  { id: 'elite-aurora', label: 'Elite Aurora',  description: 'Reach OVR 95'      },
  { id: 'transcendent', label: 'TRANSCENDENT',  description: 'Legacy elite achievement'   },
]

export const TITLE_GLYPH: Record<string, GlyphName> = {
  'rising-star':   'star',
  'starter':       'football',
  'elite-kicker':  'flame',
  'elite-plus':    'gem',
  'legend':        'shield',
  'goat':          'medal',
  'top-3':         'trophy',
  'transcendent':  'crown',
  'first-adopter': 'clock',
  'century-club':  'target',
}

export function computeEarnedTitleIds({
  ovr, kickCount, isTop3, createdAt,
}: {
  ovr: number; kickCount: number; isTop3: boolean; createdAt?: string | null
}): string[] {
  const earned: string[] = []
  if (ovr >= 70) earned.push('rising-star')
  if (ovr >= 75) earned.push('starter')
  if (ovr >= 80) earned.push('elite-kicker')
  if (ovr >= 85) earned.push('elite-plus')
  if (ovr >= 90) earned.push('legend')
  if (ovr >= 95) earned.push('goat')
  if (isTop3) earned.push('top-3')
  if (isTop3 && ovr >= 95) earned.push('transcendent')
  if (kickCount >= 100) earned.push('century-club')
  if (createdAt) {
    const cutoff = new Date(LAUNCH_DATE.getTime() + 30 * 24 * 60 * 60 * 1000)
    if (new Date(createdAt) <= cutoff) earned.push('first-adopter')
  }
  return earned
}

export function computeEarnedBannerIds({ ovr, isTop3 }: { ovr: number; isTop3: boolean }): string[] {
  const earned = ['default']
  if (ovr >= 90) earned.push('legend')
  if (ovr >= 95) earned.push('elite-aurora')
  if (isTop3 && ovr >= 95) earned.push('transcendent')
  return earned
}

export function getActiveBanner(featuredBanner: string | null, earnedBannerIds: string[]): string {
  if (featuredBanner && earnedBannerIds.includes(featuredBanner)) return featuredBanner
  if (earnedBannerIds.includes('transcendent')) return 'transcendent'
  if (earnedBannerIds.includes('elite-aurora')) return 'elite-aurora'
  if (earnedBannerIds.includes('legend')) return 'legend'
  return 'default'
}
