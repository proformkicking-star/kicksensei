// Kicker Attributes: Technique, Knowledge and Application, each 0-100.
// None of them uses distance, made/missed or hang time.
//
// Technique   = weighted average of the last 10 AI form scores (newest weighted 10, then 9 ... 1).
//               Fewer than 3 scored kicks: null ("Building — analyze 3 kicks").
// Knowledge   = % of the Knowledge Check questions answered correctly at least once (lib/knowledgeQuestions.ts).
// Application = how well the athlete fixes their Top Fix (saved analyses only, no AI calls).
//               Analyzed kicks (video analyses with at least one graded check), oldest to newest.
//               For each back-to-back pair, the first kick's Top Fix check on the next kick:
//                 graded Correct -> 100; still Needs work -> 4 x score gain, 0 to 60;
//                 not graded on the next kick, or no Top Fix -> pair skipped.
//               Application = average of the last 8 scored pairs (an average, so more uploads alone never raise it).
//               Fewer than 2 analyzed kicks: "Building — analyze 2 kicks";
//               no scored pair yet: "Building — film your Top Fix again".
//
// Consistency and Drive were retired on 2026-12-24 (code at tag v1.0-baseline-2026-12-24).

import { knowledgeScore, type KnowledgeAnswer } from './knowledgeQuestions'

/** "How to raise this" tips for pages other than Home (Home uses its own wording, in AttributeBars). */
export const ATTRIBUTE_TIPS = {
  technique: 'Work on the Top Fix from your latest analysis, then film a new kick.',
  application: 'Improve your Top Fix on your next kick. This rises when that checkpoint gets better.',
  knowledge: 'Answer Knowledge Check questions on Home.',
} as const

export type KickerAttributes = { technique: number | null; knowledge: number; application: number | null; applicationBuilding: ApplicationResult['building'] }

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
