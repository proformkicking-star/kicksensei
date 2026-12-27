// Badges (rules approved 2026-12-26). Badges reward form quality, learning and fixing faults,
// NEVER upload counts, usage time or daily activity. Everything is worked out by app logic from
// saved kicks and Knowledge Check answers (no AI calls, nothing stored in the database), so each
// badge is earned once and stays earned as long as the history that earned it is kept.
import { calcOVR, scoredKicks } from './kicker'
import { CHECKS, type CurrentCheckKey } from './checks'
import { KNOWLEDGE_QUESTIONS, type KnowledgeAnswer } from './knowledgeQuestions'
import { analyzedKicks } from './progress'
import type { BadgeIconKey } from './badgeIcons'

export type BadgeCategory = BadgeIconKey
export type BadgeGroup = 'checkpoint' | 'achievement' | 'level' | 'fixer' | 'knowledge' | 'legacy'
export type BadgeTier = 'bronze' | 'silver' | 'gold'

export interface BadgeDef {
  id: string
  label: string
  /** How it is earned (shown on locked badges too). */
  description: string
  category: BadgeCategory
  group: BadgeGroup
  /** Checkpoint badges: the medal level, and the checkpoint the three levels belong to. */
  tier?: BadgeTier
  family?: CurrentCheckKey
}

export const GROUP_TITLES: Record<BadgeGroup, string> = {
  checkpoint: 'Checkpoint badges', achievement: 'Big achievements', level: 'Level Up',
  fixer: 'Fixer badges', knowledge: 'Knowledge badges', legacy: 'Legacy',
}
export const GROUP_LINES: Record<BadgeGroup, string> = {
  checkpoint: 'Bronze, Silver and Gold for each ProForm checkpoint. Kicks where a checkpoint isn\'t visible are skipped, never counted against you.',
  achievement: 'Form-quality milestones.',
  level: 'One for each development level you reach.',
  fixer: 'For fixing your Top Fix, proven on later kicks.',
  knowledge: 'From the Knowledge Check on Home.',
  legacy: 'Earned under the earlier badge rules. These are no longer awarded.',
}

// ─── Checkpoint badges ───────────────────────────────────────────────────────

export const CHECKPOINT_BADGES: { key: CurrentCheckKey; label: string }[] = [
  { key: 'stance', label: 'Rock Solid' },
  { key: 'firstStep', label: 'Clean Start' },
  { key: 'touchStep', label: 'Light Feet' },
  { key: 'backswing', label: 'Quiet Backswing' },
  { key: 'lateralPlant', label: 'Wide Base' },
  { key: 'plantDepth', label: 'Ground Zero' },
  { key: 'javelin', label: 'Javelin' },
  { key: 'highLeg', label: 'Finish Strong' },
  { key: 'skipDistance', label: 'Carry Through' },
  { key: 'skipDirection', label: 'Straight Ahead' },
]
/** Good on this many comparable kicks in a row (approved choice A1). */
export const TIER_STREAK: Record<BadgeTier, number> = { bronze: 1, silver: 3, gold: 5 }
export const TIERS: BadgeTier[] = ['bronze', 'silver', 'gold']
export const TIER_LABEL: Record<BadgeTier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' }
const cpName = (key: CurrentCheckKey) => CHECKS.find(c => c.key === key)!.name
const tierHow = (t: BadgeTier, key: CurrentCheckKey) => t === 'bronze'
  ? `${cpName(key)} graded Good on a kick`
  : `${cpName(key)} graded Good on ${TIER_STREAK[t]} kicks in a row that graded it`
export const cpBadgeId = (key: CurrentCheckKey, t: BadgeTier) => `cp-${key}-${t}`

// ─── Knowledge badges ────────────────────────────────────────────────────────

const Q_TOTAL = KNOWLEDGE_QUESTIONS.length
/** Questions needed for each knowledge level (rounded up, so the percentage is always reached). */
export const KNOWLEDGE_LEVELS = [
  { id: 'kn-25', label: 'Student of the Game', pct: 25 },
  { id: 'kn-75', label: 'Scholar', pct: 75 },
  { id: 'kn-100', label: 'Professor', pct: 100 },
].map(l => ({ ...l, need: Math.ceil((l.pct / 100) * Q_TOTAL) }))

const EXPERT_LABELS: Record<string, string> = {
  stance: 'Stance', firstStep: 'First Step', touchStep: 'Touch Step', backswing: 'Backswing',
  plantDepth: 'Plant Foot Depth', lateralPlant: 'Plant Foot Width', javelin: 'Javelin',
  highLeg: 'Follow Through', plantSkip: 'Plant Foot Skip', skipDirection: 'Skip Direction', skipDistance: 'Skip Distance',
}
/** One expert badge per checkpoint that has Knowledge Check questions (in kick order). */
const EXPERT_ORDER = ['stance', 'firstStep', 'touchStep', 'backswing', 'lateralPlant', 'plantDepth', 'javelin', 'highLeg', 'skipDistance', 'skipDirection', 'plantSkip']
export const EXPERT_KEYS: string[] = EXPERT_ORDER.filter(k => KNOWLEDGE_QUESTIONS.some(q => q.check === k))

// ─── Every badge ─────────────────────────────────────────────────────────────

/** The date the badge rules changed. Legacy badges count only kicks saved before it. */
export const BADGE_RULES_CHANGED_AT = '2026-12-27T00:00:00Z'

export const BADGE_DEFS: BadgeDef[] = [
  ...CHECKPOINT_BADGES.flatMap(({ key, label }) => TIERS.map(t => ({
    id: cpBadgeId(key, t), label, description: `${TIER_LABEL[t]}: ${tierHow(t, key)}`,
    category: 'checkpoint' as const, group: 'checkpoint' as const, tier: t, family: key,
  }))),

  { id: 'perfect-ten', label: 'Perfect Ten', description: 'Every checkpoint graded Good on one kick (needs side and back views)', category: 'achievement', group: 'achievement' },
  { id: 'pro-form', label: 'Pro Form', description: 'Gold on all 10 checkpoint badges', category: 'achievement', group: 'achievement' },
  { id: 'ovr-95', label: 'GOAT Tier', description: 'Reached a ProForm Rating of 95', category: 'ovr', group: 'achievement' },
  { id: 'tech-80', label: 'Sharp', description: 'A kick with a form score of 80 or more', category: 'technique', group: 'achievement' },
  { id: 'tech-85x5', label: 'Consistent', description: 'Form score 85 or more on 5 scored kicks in a row', category: 'technique', group: 'achievement' },
  { id: 'tech-90x10', label: 'Surgeon', description: 'Form score 90 or more on 10 scored kicks in a row', category: 'technique', group: 'achievement' },

  // Level Up keeps the earlier OVR badge ids, so already earned (and featured) ones stay.
  { id: 'level-developing', label: 'Developing', description: 'Reached the Developing level (ProForm Rating 65)', category: 'ovr', group: 'level' },
  { id: 'ovr-75', label: 'Starter', description: 'Reached the Starter level (ProForm Rating 75)', category: 'ovr', group: 'level' },
  { id: 'ovr-80', label: 'Elite', description: 'Reached the Elite level (ProForm Rating 80)', category: 'ovr', group: 'level' },
  { id: 'ovr-85', label: 'Elite+', description: 'Reached the Elite+ level (ProForm Rating 85)', category: 'ovr', group: 'level' },
  { id: 'ovr-90', label: 'Legend', description: 'Reached the Legend level (ProForm Rating 90)', category: 'ovr', group: 'level' },

  { id: 'fix-first', label: 'First Fix', description: 'A Top Fix graded Good on a later kick', category: 'fixer', group: 'fixer' },
  { id: 'fix-five', label: 'Fix It Five', description: '5 different Top Fixes graded Good on a later kick', category: 'fixer', group: 'fixer' },
  { id: 'fix-root', label: 'Root Cause', description: 'Fixed a Follow Through Top Fix, and Plant Foot Skip Direction went from Needs work to Good on the same kick', category: 'fixer', group: 'fixer' },
  { id: 'fix-locked', label: 'Locked In', description: 'A fixed Top Fix still graded Good on the next 3 kicks that graded it', category: 'fixer', group: 'fixer' },

  ...KNOWLEDGE_LEVELS.map(l => ({ id: l.id, label: l.label, description: l.pct === 100 ? `All ${Q_TOTAL} Knowledge Check questions answered correctly` : `${l.need} of the ${Q_TOTAL} Knowledge Check questions answered correctly (${l.pct}%)`, category: 'knowledge' as const, group: 'knowledge' as const })),
  ...EXPERT_KEYS.map(k => {
    const n = KNOWLEDGE_QUESTIONS.filter(q => q.check === k).length
    return { id: `kx-${k}`, label: `${EXPERT_LABELS[k]} Expert`, description: `All ${n} ${EXPERT_LABELS[k]} Knowledge Check questions answered correctly`, category: 'knowledge' as const, group: 'knowledge' as const }
  }),

  // Legacy: no longer awarded. Shown only when earned with kicks saved before the rules changed.
  { id: 'kicks-1', label: 'First Kick', description: 'Logged a first kick (earlier rules)', category: 'kicks', group: 'legacy' },
  { id: 'kicks-5', label: '5 Kicks', description: '5 kicks logged (earlier rules)', category: 'kicks', group: 'legacy' },
  { id: 'kicks-25', label: '25 Kicks', description: '25 kicks logged (earlier rules)', category: 'kicks', group: 'legacy' },
  { id: 'kicks-50', label: '50 Kicks', description: '50 kicks logged (earlier rules)', category: 'kicks', group: 'legacy' },
  { id: 'kicks-100', label: '100 Kicks', description: '100 kicks logged (earlier rules)', category: 'kicks', group: 'legacy' },
  { id: 'ovr-70', label: 'Rising Star', description: 'Reached OVR 70 (earlier rules)', category: 'ovr', group: 'legacy' },
  { id: 'goat-all', label: 'GOAT', description: 'All 14 of the earlier badges', category: 'secret', group: 'legacy' },
]

export const badgeDef = (id: string | null | undefined) => BADGE_DEFS.find(b => b.id === id)
/** Badges that can still be earned (everything except Legacy). */
export const ACTIVE_BADGES = BADGE_DEFS.filter(b => b.group !== 'legacy')
export const TOTAL_BADGE_COUNT = ACTIVE_BADGES.length
export const SECRET_BADGE_ID = 'goat-all'

// ─── Colors ──────────────────────────────────────────────────────────────────

export type BadgeColors = { bg: string; border: string; text: string; glow: string }
export const CATEGORY_COLORS: Record<BadgeCategory, BadgeColors> = {
  kicks:       { bg: 'rgba(203,213,225,0.15)', border: 'rgba(203,213,225,0.35)', text: '#CBD5E1', glow: 'rgba(203,213,225,0.25)' },
  ovr:         { bg: 'rgba(34,197,94,0.12)',   border: 'rgba(34,197,94,0.35)',   text: '#4ADE80', glow: 'rgba(34,197,94,0.3)'   },
  technique:   { bg: 'rgba(96,165,250,0.12)',  border: 'rgba(96,165,250,0.35)',  text: '#60A5FA', glow: 'rgba(96,165,250,0.3)'  },
  secret:      { bg: 'rgba(236,72,153,0.14)',  border: 'rgba(236,72,153,0.4)',   text: '#F472B6', glow: 'rgba(236,72,153,0.3)'  },
  checkpoint:  { bg: 'rgba(245,197,66,0.12)',  border: 'rgba(245,197,66,0.4)',   text: '#F5C542', glow: 'rgba(245,197,66,0.3)'  },
  achievement: { bg: 'rgba(245,197,66,0.14)',  border: 'rgba(245,197,66,0.45)',  text: '#F5C542', glow: 'rgba(245,197,66,0.32)' },
  fixer:       { bg: 'rgba(46,196,198,0.13)',  border: 'rgba(46,196,198,0.4)',   text: '#2EC4C6', glow: 'rgba(46,196,198,0.3)'  },
  knowledge:   { bg: 'rgba(167,139,250,0.13)', border: 'rgba(167,139,250,0.4)',  text: '#A78BFA', glow: 'rgba(167,139,250,0.3)' },
}
export const TIER_COLORS: Record<BadgeTier, BadgeColors> = {
  bronze: { bg: 'rgba(205,127,50,0.16)',  border: 'rgba(224,153,94,0.7)',  text: '#E0995E', glow: 'rgba(205,127,50,0.35)' },
  silver: { bg: 'rgba(203,213,225,0.15)', border: 'rgba(226,232,240,0.75)', text: '#E2E8F0', glow: 'rgba(203,213,225,0.35)' },
  gold:   { bg: 'rgba(245,197,66,0.18)',  border: 'rgba(250,204,21,0.85)', text: '#FACC15', glow: 'rgba(245,197,66,0.45)' },
}
export const badgeColors = (b: BadgeDef): BadgeColors => b.tier ? TIER_COLORS[b.tier] : CATEGORY_COLORS[b.category]

// ─── Earning ─────────────────────────────────────────────────────────────────

type Kick = { id?: string; created_at?: string; score?: number | null; kick_type?: string; analysis?: any }
const byDate = (a: Kick, b: Kick) => (a.created_at ?? '').localeCompare(b.created_at ?? '')

const longestRun = <T,>(xs: T[], ok: (x: T) => boolean) => {
  let best = 0, run = 0
  for (const x of xs) { run = ok(x) ? run + 1 : 0; best = Math.max(best, run) }
  return best
}

/** A checkpoint's grade on a kick, only when it was actually graded ("not visible" = null). */
function gradeOf(k: Kick, key: string): 'Correct' | 'Needs work' | null {
  const c = k.analysis?.checks?.find((x: any) => x?.key === key)
  return c?.gradable && (c.grade === 'Correct' || c.grade === 'Needs work') ? c.grade : null
}

/** Each Top Fix shown as fixed: the kick it was Top Fix on, and the first later kick that graded it Good. */
export function fixEvents(kicks: Kick[]): { key: string; topFixAt: number; fixedAt: number }[] {
  const seq = analyzedKicks(kicks)
  const events: { key: string; topFixAt: number; fixedAt: number }[] = []
  seq.forEach((k, i) => {
    const key = k.analysis.topFixKey
    if (!key || key === 'none') return
    // Back-to-back kicks with the same Top Fix are one Top Fix (as on Progress): use the last of them.
    if (seq[i + 1]?.analysis.topFixKey === key) return
    const j = seq.findIndex((later, n) => n > i && gradeOf(later, key) === 'Correct')
    if (j > i) events.push({ key, topFixAt: i, fixedAt: j })
  })
  return events
}

/** The earlier badge rules, used only for Legacy badges and to keep badges already earned. */
function earlierRuleIds(kicks: Kick[]): string[] {
  if (!kicks.length) return []
  const ovr = calcOVR(kicks), n = kicks.length
  const count = (min: number) => kicks.filter(k => typeof k.score === 'number' && k.score >= min).length
  const ids: string[] = []
  for (const m of [1, 5, 25, 50, 100]) if (n >= m) ids.push(`kicks-${m}`)
  for (const m of [70, 75, 80, 85, 90, 95]) if (ovr >= m) ids.push(`ovr-${m}`)
  if (count(80) >= 1) ids.push('tech-80')
  if (count(85) >= 5) ids.push('tech-85x5')
  if (count(90) >= 10) ids.push('tech-90x10')
  if (ids.length === 14) ids.push('goat-all')
  return ids
}

/**
 * Every badge earned. `answers` null = Knowledge Check answers not loaded (knowledge badges left out).
 */
export function computeEarnedBadgeIds(kicks: Kick[], answers: KnowledgeAnswer[] | null = null): string[] {
  const earned = new Set<string>()
  const seq = analyzedKicks(kicks)

  // Checkpoint medals: the longest run of Good grades among the kicks that graded it.
  let golds = 0
  for (const { key } of CHECKPOINT_BADGES) {
    const run = longestRun(seq.map(k => gradeOf(k, key)).filter(g => g !== null), g => g === 'Correct')
    for (const t of TIERS) if (run >= TIER_STREAK[t]) earned.add(cpBadgeId(key, t))
    if (run >= TIER_STREAK.gold) golds++
  }
  if (golds === CHECKPOINT_BADGES.length) earned.add('pro-form')
  if (seq.some(k => CHECKS.every(c => gradeOf(k, c.key) === 'Correct'))) earned.add('perfect-ten')

  // Form score and rating.
  const scored = scoredKicks(kicks).slice().sort(byDate) as Kick[]
  if (scored.some(k => (k.score as number) >= 80)) earned.add('tech-80')
  if (longestRun(scored, k => (k.score as number) >= 85) >= 5) earned.add('tech-85x5')
  if (longestRun(scored, k => (k.score as number) >= 90) >= 10) earned.add('tech-90x10')
  if (scored.length) {
    const ovr = calcOVR(kicks)
    if (ovr >= 65) earned.add('level-developing')
    for (const m of [75, 80, 85, 90, 95]) if (ovr >= m) earned.add(`ovr-${m}`)
  }

  // Fixer badges: only with a later kick that graded the Top Fix Good.
  const fixes = fixEvents(kicks)
  if (fixes.length) earned.add('fix-first')
  if (new Set(fixes.map(f => f.key)).size >= 5) earned.add('fix-five')
  // Root Cause (choice B1): Coach Mike's one stated link — an across-body Follow Through causes a
  // lateral Plant Foot Skip, so fixing Follow Through should also fix Skip Direction.
  if (fixes.some(f => f.key === 'highLeg' && gradeOf(seq[f.topFixAt], 'skipDirection') === 'Needs work' && gradeOf(seq[f.fixedAt], 'skipDirection') === 'Correct')) earned.add('fix-root')
  if (fixes.some(f => {
    const next = seq.slice(f.fixedAt + 1).map(k => gradeOf(k, f.key)).filter(g => g !== null).slice(0, 3)
    return next.length === 3 && next.every(g => g === 'Correct')
  })) earned.add('fix-locked')

  // Knowledge badges: questions answered correctly at least once (as in the Knowledge score).
  if (answers) {
    const right = new Set(answers.filter(a => a.correct).map(a => a.question_id))
    const n = KNOWLEDGE_QUESTIONS.filter(q => right.has(q.id)).length
    for (const l of KNOWLEDGE_LEVELS) if (n >= l.need) earned.add(l.id)
    for (const k of EXPERT_KEYS) if (KNOWLEDGE_QUESTIONS.filter(q => q.check === k).every(q => right.has(q.id))) earned.add(`kx-${k}`)
  }

  // Earlier rules: Legacy badges, and kept badges (Level Up, Sharp, Consistent, Surgeon) already
  // earned that way, counted only from kicks saved before the rules changed. Nothing is taken away.
  const before = kicks.filter(k => (k.created_at ?? '') < BADGE_RULES_CHANGED_AT)
  for (const id of earlierRuleIds(before)) earned.add(id)

  return BADGE_DEFS.filter(b => earned.has(b.id)).map(b => b.id)
}

/** The highest medal earned for a checkpoint, or null. */
export const topTier = (earned: string[], key: CurrentCheckKey): BadgeTier | null =>
  [...TIERS].reverse().find(t => earned.includes(cpBadgeId(key, t))) ?? null

// ─── "New badge" popups ──────────────────────────────────────────────────────
// The badges already shown are remembered on the device. The first time the new rules run on a
// device, everything already earned is recorded quietly (no flood of popups).

const seenKey = (userId: string) => `ks-badges-v2-${userId}`

export function getStoredBadgeIds(userId: string): string[] | null {
  try {
    const raw = localStorage.getItem(seenKey(userId))
    return raw === null ? null : (JSON.parse(raw) as string[])
  } catch { return null }
}

export function storeEarnedBadgeIds(userId: string, ids: string[]) {
  try { localStorage.setItem(seenKey(userId), JSON.stringify(ids)) } catch {}
}

/** Records the earned badges and returns the ones to celebrate (never Legacy ones). */
export function newlyEarnedBadges(userId: string, earned: string[]): BadgeDef[] {
  const prev = getStoredBadgeIds(userId)
  storeEarnedBadgeIds(userId, Array.from(new Set([...(prev ?? []), ...earned])))
  if (prev === null) return []
  return BADGE_DEFS.filter(b => b.group !== 'legacy' && earned.includes(b.id) && !prev.includes(b.id))
}

/** Loads the athlete's kicks and answers, and returns the badges newly earned. */
export async function syncBadges(sb: any, userId: string, answers?: KnowledgeAnswer[]): Promise<BadgeDef[]> {
  const [kicksRes, ans] = await Promise.all([
    sb.from('kicks').select('id, created_at, score, kick_type, analysis').eq('user_id', userId).limit(5000),
    answers ? Promise.resolve({ data: answers, error: null }) : sb.from('knowledge_answers').select('question_id, correct').eq('user_id', userId).limit(5000),
  ])
  // Both are needed: a badge missing only because something didn't load would pop up again later.
  if (kicksRes.error || ans.error) return []
  return newlyEarnedBadges(userId, computeEarnedBadgeIds(kicksRes.data ?? [], ans.data ?? []))
}

/** First visit under the new rules on this device: record what's already earned, quietly. */
export function seedBadgesIfNeeded(sb: any, userId: string) {
  if (typeof window === 'undefined' || getStoredBadgeIds(userId) !== null) return
  syncBadges(sb, userId).catch(() => {})
}
