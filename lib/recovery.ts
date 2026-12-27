// Moved from Coach Chat's old Recovery tab (2026-12-27): now shown on Athlete Lab → Recovery.
import type { GlyphName } from '@/components/ui/Glyph'

export type KickerStretch = { name: string; instruction: string; duration: string; area: string }

export const KICKER_STRETCHES: KickerStretch[] = [
  { name: 'Hip Flexor Stretch', instruction: 'Kneeling lunge — push hips forward gently, keep torso upright', duration: '30-45 sec each side', area: 'Hip Flexors' },
  { name: 'Standing Quad Stretch', instruction: 'Pull ankle to glute while balancing on one leg', duration: '30 sec each side', area: 'Quad / IT Band' },
  { name: 'Hamstring Stretch', instruction: 'Seated or standing toe touch — keep knee slightly soft', duration: '30-45 sec each side', area: 'Hamstrings' },
  { name: 'Groin / Adductor Stretch', instruction: 'Butterfly stretch or wide sumo squat, press knees outward', duration: '30-45 sec', area: 'Groin / Adductors' },
  { name: 'Supine Spinal Twist', instruction: 'On back — pull both knees to one side, hold, switch', duration: '30 sec each side', area: 'Lower Back / Piriformis' },
  { name: 'Ankle Circles + Calf Raises', instruction: '10 circles each direction, then 2×15 calf raises', duration: '2 sets', area: 'Ankle / Achilles' },
]

/**
 * Old stretches that duplicate a ProForm stretch on Athlete Lab, so they aren't shown twice
 * (content file: "Don't show stretches twice"): the kneeling hip flexor stretch is the ProForm
 * Hip stretch, and the hamstring and groin stretches are covered by the ProForm hamstring stretches.
 */
export const DUPLICATES_OF_PROFORM_STRETCHES = ['Hip Flexor Stretch', 'Hamstring Stretch', 'Groin / Adductor Stretch']

export const STRETCH_ROUTINE_SUBTITLE = 'After kicking sessions or on off days; warm up actively before kicking'

export type RecoveryItem = { icon: GlyphName; title: string; detail: string }

export const RECOVERY_PROTOCOL: RecoveryItem[] = [
  { icon: 'snow', title: 'Ice', detail: 'Hip flexors and quad after heavy sessions — 10-15 min with a towel barrier. Do not ice more than 15 min at a time.' },
  { icon: 'flame', title: 'Heat', detail: 'Lower back tightness (not acute pain) — 15-20 min heating pad. Helps loosen muscle tension between sessions.' },
  { icon: 'drop', title: 'Hydration', detail: '16-20 oz water within 30 min post-session. Kicking is explosive and short, but hydration still matters for muscle repair.' },
  { icon: 'moon', title: 'Sleep', detail: '8-9 hrs. Muscle memory consolidation and tissue repair both happen during deep sleep. Non-negotiable for improvement.' },
]

/** The old protocol's Nutrition item, moved into Athlete Lab → Nutrition (content file). */
export const RECOVERY_NUTRITION_ITEM = { title: 'Nutrition', detail: 'Protein within 2 hrs of kicking — chicken, Greek yogurt, or a shake. Supports muscle repair and keeps your body ready for the next session.', link: { label: 'Longevity Nutritional Shake Mix', url: 'https://longevitywellness.co/products/longevity-nutritional-shake-mix?ref=ZealousWellness' } }

/** Days in a row (ending today) with at least one kick logged. */
export function getConsecutiveKickDays(kicks: { created_at: string }[]): number {
  if (!kicks?.length) return 0
  const kickDays = new Set(kicks.map(k => new Date(k.created_at).toDateString()))
  const today = new Date()
  let consecutive = 0
  for (let i = 0; i < 14; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    if (kickDays.has(d.toDateString())) consecutive++
    else break
  }
  return consecutive
}

export type RestAdvice = { level: 'high' | 'medium' | 'ready' | 'ok'; color: string; bg: string; border: string; headline: string; detail: string }

export function restAdvice(consecutiveKickDays: number): RestAdvice {
  if (consecutiveKickDays >= 5) return { level: 'high', color: '#EF4444', bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.2)', headline: 'Rest Day Strongly Recommended', detail: `You've kicked ${consecutiveKickDays} days in a row. Hip flexors and plant leg tendons need recovery time. Take today off.` }
  if (consecutiveKickDays >= 3) return { level: 'medium', color: '#FBBF24', bg: 'rgba(251,191,36,0.05)', border: 'rgba(251,191,36,0.2)', headline: 'Consider a Rest Day Soon', detail: `${consecutiveKickDays} consecutive kick days. Plan a rest day in the next 1-2 days to avoid overuse.` }
  if (consecutiveKickDays === 0) return { level: 'ready', color: '#4ADE80', bg: 'rgba(74,222,128,0.05)', border: 'rgba(74,222,128,0.2)', headline: "You're Fresh — Ready to Train", detail: 'No kicks logged recently. Your body is recovered. Good day for a full session.' }
  return { level: 'ok', color: 'var(--primary)', bg: 'var(--primary-subtle)', border: 'var(--primary-border)', headline: `Active — ${consecutiveKickDays} Day${consecutiveKickDays > 1 ? 's' : ''} This Streak`, detail: 'Training load is manageable. Keep sessions focused and stretch thoroughly post-session.' }
}
