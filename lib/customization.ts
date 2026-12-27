
export const LAUNCH_DATE = new Date('2026-06-03T00:00:00Z')

// Titles are retired (2026-12-27): development levels (lib/kicker.ts getTier) show where the
// title did. A title saved in profiles.featured_title is kept in the database but not shown.

export type BannerDef = { id: string; label: string; description: string }

export const BANNER_DEFS: BannerDef[] = [
  { id: 'default',      label: 'Default',       description: 'Always available'  },
  { id: 'legend',       label: 'Legend Aura',   description: 'Reach OVR 90'      },
  { id: 'elite-aurora', label: 'Elite Aurora',  description: 'Reach OVR 95'      },
  { id: 'captain',      label: 'Captain',       description: 'Invite a teammate who completes a first analysis' },
]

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
