// Kicker Attributes: Technique, Knowledge and Application, each 0-100.
// Knowledge = % of the Knowledge Check questions answered correctly at least once (lib/knowledgeQuestions.ts).
// Consistency and Drive are no longer shown; their functions are kept below.
// None of them uses distance, made/missed or hang time.
//
// Application = how well the athlete fixes their Top Fix (saved analyses only, no AI calls).
//               Analyzed kicks (video analyses with at least one graded check), oldest to newest.
//               For each back-to-back pair, the first kick's Top Fix check on the next kick:
//                 graded Correct -> 100; still Needs work -> 4 x score gain, 0 to 60;
//                 not graded on the next kick, or no Top Fix -> pair skipped.
//               Application = average of the last 8 scored pairs (an average, so more uploads alone never raise it).
//               Fewer than 2 analyzed kicks: "Building — analyze 2 kicks";
//               no scored pair yet: "Building — film your Top Fix again".
// Drive (no longer shown; kept for its data) is described below.
//
// Technique   = weighted average of the last 10 AI form scores (newest weighted 10, then 9 ... 1).
//               Fewer than 3 scored kicks: null ("Building — analyze 3 kicks").
// Consistency = last 8 weeks (7-day blocks back from today):
//               100 x (0.4 x coverage + 0.4 x steadiness + 0.2 x gaps)
//               coverage   = weeks with at least 1 upload / 8
//               steadiness = average per-week score by upload days: 0 -> 0, 1-3 -> 1, 4 -> 0.85, 5 -> 0.7, 6-7 -> 0.6
//               gaps       = longest stretch without an upload (up to today): <= 7 days -> 1, falling to 0 at 28 days
// Drive       = last 30 days of points, each halving in value every 15 days:
//               upload 4 (max 3/day), Coach Chat question 1 (max 10/day), re-film after a fix 5 (max 1/day),
//               second camera angle 3 (max 3/day), viewing a kick's results 1 (max 5/day, one per kick per day).
//               Drive = 100 x (1 - e^(-points / 40)), capped at 99.

import { knowledgeScore, type KnowledgeAnswer } from './knowledgeQuestions'

const DAY = 864e5

export const ATTRIBUTE_TIPS = {
  technique: 'Work on the Top Fix from your latest analysis, then film again.',
  consistency: 'Upload at least once every week; 1–3 sessions a week is ideal.',
  drive: 'Film your Top Fix again, ask Coach Chat about it, and review your results.',
  application: 'Work on your Top Fix before your next video.',
  knowledge: 'Answer the Knowledge Check on your home page.',
} as const

export type AttributeActivity = {
  /** When the kicker sent each Coach Chat question (last 30 days is enough). */
  chatTimes: string[]
  /** Result views: when, and which kick. */
  resultViews: { created_at: string; kick_id: string | null }[]
}

export type KickerAttributes = { technique: number | null; knowledge: number; application: number | null; applicationBuilding: ApplicationResult['building'] }

/** Whole days between `iso` and `now` (0 = today). */
function ageDays(iso: string, now: number) {
  return Math.floor((now - new Date(iso).getTime()) / DAY)
}

export function techniqueScore(kicks: any[]): number | null {
  const scored = kicks
    .filter(k => typeof k.score === 'number')
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
    .slice(0, 10)
  if (scored.length < 3) return null
  let sum = 0, weights = 0
  scored.forEach((k, i) => { const w = 10 - i; sum += w * k.score; weights += w })
  return Math.round(sum / weights)
}

export function consistencyScore(kicks: any[], now = Date.now()): number {
  const days = Array.from(new Set(kicks.map(k => ageDays(k.created_at, now)).filter(d => d >= 0 && d < 56))).sort((a, b) => a - b)
  if (!days.length) return 0
  const weeks = Array.from({ length: 8 }, (_, w) => days.filter(d => d >= w * 7 && d < w * 7 + 7).length)
  const coverage = weeks.filter(n => n > 0).length / 8
  const weekScore = (n: number) => n === 0 ? 0 : n <= 3 ? 1 : n === 4 ? 0.85 : n === 5 ? 0.7 : 0.6
  const steadiness = weeks.reduce((s, n) => s + weekScore(n), 0) / 8
  const points = [0, ...days, 56] // today, each upload day, start of the window
  let longestGap = 0
  for (let i = 1; i < points.length; i++) longestGap = Math.max(longestGap, points[i] - points[i - 1])
  const gaps = Math.max(0, Math.min(1, 1 - (longestGap - 7) / 21))
  return Math.round(100 * (0.4 * coverage + 0.4 * steadiness + 0.2 * gaps))
}

export function driveScore(kicks: any[], activity: AttributeActivity, now = Date.now()): number {
  const POINTS = { upload: 4, chat: 1, refilm: 5, angle2: 3, view: 1 } as const
  const CAP = { upload: 3, chat: 10, refilm: 1, angle2: 3, view: 5 } as const
  type Kind = keyof typeof POINTS
  const events: { age: number; kind: Kind }[] = []

  const sorted = kicks.slice().sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  sorted.forEach((k, i) => {
    const age = ageDays(k.created_at, now)
    if (age < 0 || age >= 30) return
    events.push({ age, kind: 'upload' })
    if (Array.isArray(k.camera_angles) && k.camera_angles.length >= 2) events.push({ age, kind: 'angle2' })
    // Re-film after a fix: the same kick type again within 7 days of an earlier kick
    // (every saved kick has an analysis, and every analysis ends with a Top Fix).
    const t = new Date(k.created_at).getTime()
    const prior = sorted.slice(0, i).some(p => {
      const dt = t - new Date(p.created_at).getTime()
      return p.kick_type === k.kick_type && dt > 0 && dt <= 7 * DAY
    })
    if (prior) events.push({ age, kind: 'refilm' })
  })
  for (const c of activity.chatTimes) {
    const age = ageDays(c, now)
    if (age >= 0 && age < 30) events.push({ age, kind: 'chat' })
  }
  const seenViews = new Set<string>()
  for (const v of activity.resultViews) {
    const age = ageDays(v.created_at, now)
    const key = `${age}|${v.kick_id}`
    if (age < 0 || age >= 30 || seenViews.has(key)) continue
    seenViews.add(key)
    events.push({ age, kind: 'view' })
  }

  const perDay = new Map<string, number>()
  let points = 0
  for (const e of events) {
    const key = `${e.age}|${e.kind}`
    const n = (perDay.get(key) ?? 0) + 1
    perDay.set(key, n)
    if (n > CAP[e.kind]) continue
    points += POINTS[e.kind] * Math.pow(0.5, e.age / 15)
  }
  return Math.min(99, Math.round(100 * (1 - Math.exp(-points / 40))))
}

const APPLICATION_PAIRS = 8

/** A kick's saved analysis, if it is a video analysis with at least one graded check. */
function analyzed(k: any): { checks: any[]; topFixKey: string | null } | null {
  const a = k?.analysis
  if (!a || a.version !== 3 || a.noVideo || !Array.isArray(a.checks)) return null
  if (!a.checks.some((c: any) => c?.gradable && typeof c.score === 'number')) return null
  return { checks: a.checks, topFixKey: a.topFixKey ?? null }
}

export type ApplicationResult = { value: number | null; building: 'analyze2' | 'filmTopFix' | null }

export function applicationScore(kicks: any[]): ApplicationResult {
  const seq = kicks
    .map(k => ({ at: k.created_at ?? '', a: analyzed(k) }))
    .filter((x): x is { at: string; a: NonNullable<ReturnType<typeof analyzed>> } => x.a !== null)
    .sort((x, y) => x.at.localeCompare(y.at))
  if (seq.length < 2) return { value: null, building: 'analyze2' }
  const points: number[] = []
  for (let i = 1; i < seq.length; i++) {
    const key = seq[i - 1].a.topFixKey
    if (!key) continue
    const before = seq[i - 1].a.checks.find((c: any) => c.key === key)
    const after = seq[i].a.checks.find((c: any) => c.key === key)
    if (!before?.gradable || !after?.gradable) continue
    if (after.grade === 'Correct') { points.push(100); continue }
    if (typeof before.score !== 'number' || typeof after.score !== 'number') continue
    points.push(Math.max(0, Math.min(60, 4 * (after.score - before.score))))
  }
  const recent = points.slice(-APPLICATION_PAIRS)
  if (!recent.length) return { value: null, building: 'filmTopFix' }
  return { value: Math.round(recent.reduce((s, p) => s + p, 0) / recent.length), building: null }
}

/** Kicker Attributes as shown on home and profile. `kicks` need created_at, score and analysis. */
export function getKickerAttributes(kicks: any[], knowledgeAnswers: KnowledgeAnswer[]): KickerAttributes {
  const app = applicationScore(kicks)
  return { technique: techniqueScore(kicks), knowledge: knowledgeScore(knowledgeAnswers), application: app.value, applicationBuilding: app.building }
}

/** The Top Fix check of the athlete's latest analyzed kick (for the Knowledge Check), or null. */
export function latestTopFixKey(kicks: any[]): string | null {
  const latest = kicks
    .filter(k => analyzed(k))
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))[0]
  return latest?.analysis?.topFixKey ?? null
}

/** The athlete's saved Knowledge Check answers. A missing table or error counts as none. */
export async function loadKnowledgeAnswers(sb: any, userId: string): Promise<KnowledgeAnswer[]> {
  const { data, error } = await sb.from('knowledge_answers').select('question_id, correct, answered_at').eq('user_id', userId).limit(5000)
  if (error) console.error('[knowledge] answers not loaded:', error.message)
  return data ?? []
}

/**
 * Loads what the attributes need besides the kicks: the kicker's own Coach Chat questions
 * and result views from the last 30 days. Missing data counts as none.
 */
export async function loadAttributeActivity(sb: any, userId: string): Promise<AttributeActivity> {
  const since = new Date(Date.now() - 30 * DAY).toISOString()
  const [chat, views] = await Promise.all([
    sb.from('chat_messages').select('created_at').eq('user_id', userId).eq('role', 'user').eq('chat_type', 'coach').gte('created_at', since).limit(1000),
    sb.from('activity_events').select('created_at, kick_id').eq('user_id', userId).eq('kind', 'result_view').gte('created_at', since).limit(1000),
  ])
  return {
    chatTimes: (chat.data ?? []).map((r: any) => r.created_at),
    resultViews: views.data ?? [],
  }
}

/** Records that the kicker opened a kick's results (for Drive). At most once per kick per day per device. */
export function logResultView(sb: any, userId: string | null, kickId: string | null) {
  if (!userId || !kickId) return
  const key = `pf-view-${kickId}-${new Date().toISOString().slice(0, 10)}`
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1') } catch {}
  sb.from('activity_events').insert({ user_id: userId, kind: 'result_view', kick_id: kickId })
    .then(({ error }: any) => { if (error) console.error('[activity] result view not saved:', error.message) })
}
