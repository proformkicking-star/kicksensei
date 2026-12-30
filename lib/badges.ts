// Badges (the 10 approved 2026-12-26, choices A1 and B1). Badges reward form, fixing faults and
// learning, NEVER upload counts, usage time or daily activity. Everything is worked out by app
// logic from saved kicks and Knowledge Check answers (no AI calls, nothing stored in the
// database), so each badge is earned once. A checkpoint that wasn't visible never counts against
// an athlete: only kicks that actually graded a checkpoint are looked at.
import { calcOVR, scoredKicks } from './kicker'
import { CHECKS } from './checks'
import { KNOWLEDGE_QUESTIONS, type KnowledgeAnswer } from './knowledgeQuestions'
import { analyzedKicks } from './progress'
import type { BadgeIconKey } from './badgeIcons'

export type BadgeCategory = BadgeIconKey

export interface BadgeDef {
  id: string
  label: string
  /** One line: how it is earned (shown on locked badges too). */
  description: string
  category: BadgeCategory
  legacy?: boolean
}

const Q_TOTAL = KNOWLEDGE_QUESTIONS.length
/** Student of the Game: 50% of the questions, rounded up. */
export const STUDENT_NEED = Math.ceil(Q_TOTAL / 2)
/**
 * Choice K2 (2026-12-27, the quiz grew from 47 to 50 questions): nobody loses a Knowledge badge.
 * Anyone who reached it on the original 47 questions keeps it: 24 right for Student, all 47 for
 * Professor. New athletes need 25 and 50. Never edit this list.
 */
const ORIGINAL_47_QUESTION_IDS: readonly string[] = [
  'stance-weight',
  'stance-rock',
  'stance-width',
  'stance-lean',
  'tall-body',
  'first-step-pull',
  'push-vs-pull',
  'pulling-steps',
  'waist-every-phase',
  'touch-step-what',
  'touch-not-drive',
  'frozen-pond',
  'straight-path',
  'lean-steering',
  'backswing-size',
  'backswing-cost',
  'backswing-aggression',
  'ground-zero',
  'block-rule',
  'block-2in',
  'depth-javelin',
  'kick-right-away',
  'power-leak-toes',
  'power-leak-waist',
  'power-leak-backswing',
  'power-leak-hop',
  'hop-lineup',
  'power-leak-open-foot',
  'contact-point',
  'plant-width-formula',
  'plant-too-close',
  'plant-width-example',
  'plant-outside-edge',
  'javelin-line',
  'body-behind',
  'plant-knee',
  'leg-lockout',
  'high-why',
  'low-check',
  'cut-off-brain',
  'one-oclock',
  'head-down',
  'skip-land',
  'skip-left',
  'same-every-distance',
  'lay-off-miss',
  'finish-facing',
]
const ORIGINAL_STUDENT_NEED = 24
/** Javelin (choice A1): Good on 3 of the last 5 kicks that graded it. */
const JAVELIN_GOOD = 3, JAVELIN_WINDOW = 5
/** Repeat Performer (choice B1): form score 80+ on 3 kicks in a row of the same kick type. */
const REPEAT_SCORE = 80, REPEAT_RUN = 3
/** Pro Form: ProForm Rating 90+. */
const PRO_FORM_RATING = 90

/** The date the badge rules changed. Legacy badges count only kicks saved before it. */
export const BADGE_RULES_CHANGED_AT = '2026-12-27T00:00:00Z'

export const BADGE_DEFS: BadgeDef[] = [
  { id: 'solid-foundation', label: 'Solid Foundation', description: 'Stance, First Step and Touch Step all Good on the same kick (Stance and Touch Step for 2-step kickers)', category: 'checkpoint' },
  { id: 'ground-zero', label: 'Ground Zero', description: 'Plant Foot Width and Plant Foot Depth both Good on the same kick (side and back views)', category: 'checkpoint' },
  { id: 'javelin', label: 'Javelin', description: `Javelin Good on ${JAVELIN_GOOD} of your last ${JAVELIN_WINDOW} kicks that graded it`, category: 'checkpoint' },
  { id: 'repeat-performer', label: 'Repeat Performer', description: `Form score ${REPEAT_SCORE}+ on ${REPEAT_RUN} kicks in a row of the same kick type`, category: 'technique' },
  { id: 'perfect-ten', label: 'Perfect Ten', description: 'All 10 checkpoints Good on one kick (side and back views)', category: 'achievement' },
  { id: 'fix-first', label: 'First Fix', description: 'A Top Fix graded Good on a later kick', category: 'fixer' },
  { id: 'fix-five', label: 'Fix It Five', description: '5 different Top Fixes graded Good on a later kick', category: 'fixer' },
  { id: 'kn-50', label: 'Student of the Game', description: `${STUDENT_NEED} of the ${Q_TOTAL} Knowledge Check questions answered correctly (50%)`, category: 'knowledge' },
  { id: 'kn-100', label: 'Professor', description: `All ${Q_TOTAL} Knowledge Check questions answered correctly`, category: 'knowledge' },
  { id: 'pro-form', label: 'Pro Form', description: `ProForm Rating of ${PRO_FORM_RATING} or more`, category: 'achievement' },

  // Legacy: the earlier badges, no longer awarded. Shown only when earned with kicks saved before the change.
  { id: 'kicks-1', label: 'First Kick', description: 'Logged a first kick (earlier rules)', category: 'kicks', legacy: true },
  { id: 'kicks-5', label: '5 Kicks', description: '5 kicks logged (earlier rules)', category: 'kicks', legacy: true },
  { id: 'kicks-25', label: '25 Kicks', description: '25 kicks logged (earlier rules)', category: 'kicks', legacy: true },
  { id: 'kicks-50', label: '50 Kicks', description: '50 kicks logged (earlier rules)', category: 'kicks', legacy: true },
  { id: 'kicks-100', label: '100 Kicks', description: '100 kicks logged (earlier rules)', category: 'kicks', legacy: true },
  { id: 'ovr-70', label: 'Rising Star', description: 'Reached OVR 70 (earlier rules)', category: 'ovr', legacy: true },
  { id: 'ovr-75', label: 'Starter', description: 'Reached OVR 75 (earlier rules)', category: 'ovr', legacy: true },
  { id: 'ovr-80', label: 'Elite', description: 'Reached OVR 80 (earlier rules)', category: 'ovr', legacy: true },
  { id: 'ovr-85', label: 'Elite+', description: 'Reached OVR 85 (earlier rules)', category: 'ovr', legacy: true },
  { id: 'ovr-90', label: 'Legend', description: 'Reached OVR 90 (earlier rules)', category: 'ovr', legacy: true },
  { id: 'ovr-95', label: 'GOAT Tier', description: 'Reached OVR 95 (earlier rules)', category: 'ovr', legacy: true },
  { id: 'tech-80', label: 'Sharp', description: 'A kick with 80+ technique (earlier rules)', category: 'technique', legacy: true },
  { id: 'tech-85x5', label: 'Consistent', description: '5 kicks with 85+ technique (earlier rules)', category: 'technique', legacy: true },
  { id: 'tech-90x10', label: 'Surgeon', description: '10 kicks with 90+ technique (earlier rules)', category: 'technique', legacy: true },
  { id: 'goat-all', label: 'GOAT', description: 'All 14 of the earlier badges (earlier rules)', category: 'secret', legacy: true },
]

export const badgeDef = (id: string | null | undefined) => BADGE_DEFS.find(b => b.id === id)
export const ACTIVE_BADGES = BADGE_DEFS.filter(b => !b.legacy)
export const LEGACY_BADGES = BADGE_DEFS.filter(b => b.legacy)
export const TOTAL_BADGE_COUNT = ACTIVE_BADGES.length

// ─── Colors ──────────────────────────────────────────────────────────────────

export type BadgeColors = { bg: string; border: string; text: string; glow: string }
export const CATEGORY_COLORS: Record<BadgeCategory, BadgeColors> = {
  kicks:       { bg: 'rgba(203,213,225,0.15)', border: 'rgba(203,213,225,0.35)', text: '#CBD5E1', glow: 'rgba(203,213,225,0.25)' },
  ovr:         { bg: 'rgba(34,197,94,0.12)',   border: 'rgba(34,197,94,0.35)',   text: '#4ADE80', glow: 'rgba(34,197,94,0.3)'   },
  technique:   { bg: 'rgba(96,165,250,0.12)',  border: 'rgba(96,165,250,0.35)',  text: '#60A5FA', glow: 'rgba(96,165,250,0.3)'  },
  secret:      { bg: 'rgba(236,72,153,0.14)',  border: 'rgba(236,72,153,0.4)',   text: '#F472B6', glow: 'rgba(236,72,153,0.3)'  },
  checkpoint:  { bg: 'rgba(245,197,66,0.12)',  border: 'rgba(245,197,66,0.4)',   text: '#F5C542', glow: 'rgba(245,197,66,0.3)'  },
  achievement: { bg: 'rgba(245,197,66,0.16)',  border: 'rgba(250,204,21,0.6)',   text: '#FACC15', glow: 'rgba(245,197,66,0.4)'  },
  fixer:       { bg: 'rgba(46,196,198,0.13)',  border: 'rgba(46,196,198,0.4)',   text: '#2EC4C6', glow: 'rgba(46,196,198,0.3)'  },
  knowledge:   { bg: 'rgba(167,139,250,0.13)', border: 'rgba(167,139,250,0.4)',  text: '#A78BFA', glow: 'rgba(167,139,250,0.3)' },
}
export const badgeColors = (b: BadgeDef): BadgeColors => CATEGORY_COLORS[b.category]

// ─── Earning ─────────────────────────────────────────────────────────────────

type Kick = { id?: string; created_at?: string; score?: number | null; kick_type?: string; analysis?: any }
const byDate = (a: Kick, b: Kick) => (a.created_at ?? '').localeCompare(b.created_at ?? '')

/** A checkpoint's grade on a kick, only when it was actually graded ("not visible" = null). */
function gradeOf(k: Kick, key: string): 'Correct' | 'Needs work' | null {
  const c = k.analysis?.checks?.find((x: any) => x?.key === key)
  return c?.gradable && (c.grade === 'Correct' || c.grade === 'Needs work') ? c.grade : null
}
/** Every listed check Good on the kick. A 2-step kick has no First Step, so that check is left out. */
const allGood = (k: Kick, keys: string[]) => keys
  .filter(key => !(key === 'firstStep' && (k as any)?.analysis?.inputs?.approachSteps === 2))
  .every(key => gradeOf(k, key) === 'Correct')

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

/** The earlier badge rules, used only for Legacy badges. */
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

/** Every badge earned. `answers` null = Knowledge Check answers not loaded (knowledge badges left out). */
export function computeEarnedBadgeIds(kicks: Kick[], answers: KnowledgeAnswer[] | null = null): string[] {
  const earned = new Set<string>()
  const seq = analyzedKicks(kicks)

  if (seq.some(k => allGood(k, ['stance', 'firstStep', 'touchStep']))) earned.add('solid-foundation')
  if (seq.some(k => allGood(k, ['lateralPlant', 'plantDepth']))) earned.add('ground-zero')
  if (seq.some(k => allGood(k, CHECKS.map(c => c.key)))) earned.add('perfect-ten')

  // Javelin: at some point, 3 Good among the last 5 kicks that graded it.
  const jav = seq.map(k => gradeOf(k, 'javelin')).filter(g => g !== null)
  if (jav.some((_, i) => jav.slice(Math.max(0, i - JAVELIN_WINDOW + 1), i + 1).filter(g => g === 'Correct').length >= JAVELIN_GOOD)) earned.add('javelin')

  // Repeat Performer: 3 scored kicks in a row of one kick type, each 80+.
  const scored = (scoredKicks(kicks) as Kick[]).slice().sort(byDate)
  for (const type of Array.from(new Set(scored.map(k => k.kick_type)))) {
    let run = 0
    for (const k of scored.filter(x => x.kick_type === type)) {
      run = (k.score as number) >= REPEAT_SCORE ? run + 1 : 0
      if (run >= REPEAT_RUN) { earned.add('repeat-performer'); break }
    }
  }

  // Pro Form: the ProForm Rating (needs at least one scored kick).
  if (scored.length && calcOVR(kicks) >= PRO_FORM_RATING) earned.add('pro-form')

  // Fixes: only with a later kick that graded the Top Fix Good.
  const fixes = fixEvents(kicks)
  if (fixes.length) earned.add('fix-first')
  if (new Set(fixes.map(f => f.key)).size >= 5) earned.add('fix-five')

  // Knowledge: questions answered correctly at least once (as in the Knowledge score).
  if (answers) {
    const right = new Set(answers.filter(a => a.correct).map(a => a.question_id))
    const n = KNOWLEDGE_QUESTIONS.filter(q => right.has(q.id)).length
    const nOriginal = ORIGINAL_47_QUESTION_IDS.filter(id => right.has(id)).length
    if (n >= STUDENT_NEED || nOriginal >= ORIGINAL_STUDENT_NEED) earned.add('kn-50')
    if (n >= Q_TOTAL || nOriginal >= ORIGINAL_47_QUESTION_IDS.length) earned.add('kn-100')
  }

  // Legacy: earned under the earlier rules with kicks saved before the change. Nothing is taken away.
  for (const id of earlierRuleIds(kicks.filter(k => (k.created_at ?? '') < BADGE_RULES_CHANGED_AT))) earned.add(id)

  return BADGE_DEFS.filter(b => earned.has(b.id)).map(b => b.id)
}

// ─── "New badge" popups ──────────────────────────────────────────────────────
// The badges already shown are remembered on the device. The first time these rules run on a
// device, everything already earned is recorded quietly (no flood of popups).

const seenKey = (userId: string) => `ks-badges-v3-${userId}`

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
  return ACTIVE_BADGES.filter(b => earned.includes(b.id) && !prev.includes(b.id))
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

/** First visit under these rules on this device: record what's already earned, quietly. */
export function seedBadgesIfNeeded(sb: any, userId: string) {
  if (typeof window === 'undefined' || getStoredBadgeIds(userId) !== null) return
  syncBadges(sb, userId).catch(() => {})
}
