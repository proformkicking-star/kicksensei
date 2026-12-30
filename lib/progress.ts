// Progress page numbers, worked out from saved kicks and Knowledge Check answers only (no AI calls).
// Nothing here changes saved data.
import { CHECKS, checkName, NOT_APPLICABLE_NOTES, type View } from './checks'
import { calcOVR, scoredKicks } from './kicker'
import { getKickerAttributes, type KickerAttributes } from './attributeScores'
import type { KnowledgeAnswer } from './knowledgeQuestions'

const DAY = 24 * 60 * 60 * 1000
/** "This month" on Progress = the last 30 days. */
export const MONTH_DAYS = 30
/** A checkpoint is "improving" or "slipping" when its recent average moves by at least this many points. */
export const TREND_POINTS = 5
/** Kicks averaged on each side of a trend (the latest 3 graded vs the 3 graded before them). */
const TREND_KICKS = 3

type Kick = { id?: string; created_at?: string; score?: number | null; kick_type?: string; analysis?: any }

const byDate = (a: Kick, b: Kick) => (a.created_at ?? '').localeCompare(b.created_at ?? '')

/** Video analyses with ProForm checkpoints and at least one graded checkpoint, oldest first. */
export function analyzedKicks<K extends Kick>(kicks: K[]): K[] {
  return kicks
    .filter(k => {
      const a = k.analysis
      return a && a.version === 3 && !a.noVideo && Array.isArray(a.checks) && a.checks.some((c: any) => c?.gradable && typeof c.score === 'number')
    })
    .sort(byDate)
}

// ─── 1. How you're doing ─────────────────────────────────────────────────────

export type AttributeKey = 'technique' | 'knowledge' | 'application'
export type AttributeChange = { now: KickerAttributes; change: Record<AttributeKey, number | null>; newThisMonth: Record<AttributeKey, boolean> }

/** Today's Technique, Knowledge and Application, and how much each moved in the last 30 days. */
export function attributeChanges(kicks: Kick[], answers: KnowledgeAnswer[], now = Date.now()): AttributeChange {
  const cut = new Date(now - MONTH_DAYS * DAY).toISOString()
  const cur = getKickerAttributes(kicks, answers)
  const then = getKickerAttributes(kicks.filter(k => (k.created_at ?? '') < cut), answers.filter(a => (a.answered_at ?? '') < cut))
  const keys: AttributeKey[] = ['technique', 'knowledge', 'application']
  const change = {} as Record<AttributeKey, number | null>
  const fresh = {} as Record<AttributeKey, boolean>
  for (const key of keys) {
    const a = cur[key], b = then[key]
    change[key] = a !== null && b !== null ? a - b : null
    fresh[key] = a !== null && b === null
  }
  return { now: cur, change, newThisMonth: fresh }
}

/** OVR at the end of each day the athlete had a scored kick (the last `days` of them). */
export function ovrByDay(kicks: Kick[], days = 10): { date: string; ovr: number }[] {
  const scored = scoredKicks(kicks).sort(byDate)
  const out: { date: string; ovr: number }[] = []
  scored.forEach((k, i) => {
    const date = (k.created_at ?? '').slice(0, 10)
    const point = { date, ovr: calcOVR(scored.slice(0, i + 1)) }
    if (out.length && out[out.length - 1].date === date) out[out.length - 1] = point
    else out.push(point)
  })
  return out.slice(-days)
}

// ─── 2. Kick Report Card ─────────────────────────────────────────────────────

export type CheckStatusKey = 'good' | 'needs' | 'notVisible'
export type Trend = 'improving' | 'steady' | 'slipping'
export type CheckHistory = { kickId?: string; at: string; grade: 'Correct' | 'Needs work'; score: number | null }
export type ReportRow = {
  key: string
  name: string
  status: CheckStatusKey
  /** The latest graded score (from the latest kick if it was visible there). */
  latestScore: number | null
  /** null = not enough graded kicks to compare yet. */
  trend: Trend | null
  /** Graded results only, newest first. "Not visible" kicks are never counted. */
  history: CheckHistory[]
  /** When not visible in the latest kick: how to film it (the app's own filming tips). */
  filmTip: string | null
}

const filmPhrase = (v: View) => v === 'back' ? 'from behind (back view)' : 'from the side'

/** The filming tip for a checkpoint that wasn't visible: the saved tip that names it, else the app's standard wording. */
function filmTipFor(a: any, key: string, name: string): string {
  const saved = (a?.unlockTips ?? []).find((t: string) => typeof t === 'string' && t.includes(name))
  if (saved) return saved
  const def = CHECKS.find(c => c.key === key)
  const needed = (def?.views ?? []) as readonly View[]
  const filmed: View[] = Array.isArray(a?.views) ? a.views : []
  if (needed.length && !needed.some(v => filmed.includes(v))) {
    const v = needed.length > 1 ? (filmed.includes('side') ? 'back' : 'side') : needed[0]
    return `Film ${filmPhrase(v)} to get feedback on ${name}.`
  }
  const note = a?.checks?.find((c: any) => c.key === key)?.note
  if (typeof note === 'string' && note.startsWith('Mark the')) return `${note} to get feedback on ${name}.`
  return `Film closer, steadier or in slow motion to get clearer feedback on ${name}.`
}

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length

/** Each current ProForm checkpoint in order, with its latest status, trend and graded history. */
export function reportCard(kicks: Kick[]): ReportRow[] {
  const seq = analyzedKicks(kicks)
  return CHECKS.map(def => {
    const name = def.name
    // Punts don't grade some checkpoints: those kicks are skipped for that checkpoint, not "not visible".
    const relevant = seq.filter(k => {
      const c = k.analysis.checks.find((x: any) => x.key === def.key)
      return !(c && !c.gradable && NOT_APPLICABLE_NOTES.includes(c.note))
    })
    const history: CheckHistory[] = []
    for (const k of relevant) {
      const c = k.analysis.checks.find((x: any) => x.key === def.key)
      if (c?.gradable && (c.grade === 'Correct' || c.grade === 'Needs work')) {
        history.push({ kickId: k.id, at: k.created_at ?? '', grade: c.grade, score: typeof c.score === 'number' ? c.score : null })
      }
    }
    history.reverse()
    const latest = relevant[relevant.length - 1]
    const latestCheck = latest?.analysis.checks.find((x: any) => x.key === def.key)
    const visible = !!latestCheck?.gradable && (latestCheck.grade === 'Correct' || latestCheck.grade === 'Needs work')
    const status: CheckStatusKey = !latest || !visible ? 'notVisible' : latestCheck.grade === 'Correct' ? 'good' : 'needs'
    const scores = history.map(h => h.score).filter((s): s is number => s !== null)
    const recent = scores.slice(0, TREND_KICKS), before = scores.slice(TREND_KICKS, TREND_KICKS * 2)
    let trend: Trend | null = null
    if (recent.length && before.length) {
      const d = avg(recent) - avg(before)
      trend = d >= TREND_POINTS ? 'improving' : d <= -TREND_POINTS ? 'slipping' : 'steady'
    }
    return {
      key: def.key, name, status,
      latestScore: scores[0] ?? null,
      trend, history,
      filmTip: status === 'notVisible' ? (latest ? filmTipFor(latest.analysis, def.key, name) : null) : null,
    }
  })
}

// ─── 3. Fixes you've worked through ──────────────────────────────────────────

/**
 * fixed     = a later kick graded that checkpoint Correct, and it is still Correct on the latest kick that graded it.
 * improving = graded again later, not Correct yet, but its score went up.
 * now       = the Top Fix of the athlete's latest analysis.
 * notYet    = not graded again since (e.g. that view wasn't filmed). Never shown as fixed.
 * stillWork = graded again later, still Needs work and not higher.
 */
export type FixResult = 'fixed' | 'improving' | 'now' | 'notYet' | 'stillWork'
export type PastFix = { key: string; name: string; from: string; to: string; kicks: number; result: FixResult }

/** Past Top Fixes, newest first. Back-to-back kicks with the same Top Fix are one entry. */
export function pastFixes(kicks: Kick[]): PastFix[] {
  const seq = analyzedKicks(kicks)
  type Run = { key: string; first: number; last: number }
  const runs: Run[] = []
  seq.forEach((k, i) => {
    const key = k.analysis.topFixKey
    if (!key || key === 'none') return
    const prev = runs[runs.length - 1]
    if (prev && prev.key === key && prev.last === i - 1) prev.last = i
    else runs.push({ key, first: i, last: i })
  })
  const latestIdx = seq.length - 1
  return runs.map(r => {
    const graded = (i: number) => {
      const c = seq[i].analysis.checks.find((x: any) => x.key === r.key)
      return c?.gradable && (c.grade === 'Correct' || c.grade === 'Needs work') ? c : null
    }
    const atFix = graded(r.last)
    const later = seq.slice(r.last + 1).map((_, j) => graded(r.last + 1 + j)).filter(Boolean) as any[]
    let result: FixResult
    if (r.last === latestIdx) result = 'now'
    else if (!later.length) result = 'notYet'
    else if (later[later.length - 1].grade === 'Correct') result = 'fixed'
    else if (typeof atFix?.score === 'number' && typeof later[later.length - 1].score === 'number' && later[later.length - 1].score > atFix.score) result = 'improving'
    else result = 'stillWork'
    return { key: r.key, name: checkName(r.key) || r.key, from: seq[r.first].created_at ?? '', to: seq[r.last].created_at ?? '', kicks: r.last - r.first + 1, result }
  }).reverse()
}

// ─── 4. Then vs Now ──────────────────────────────────────────────────────────

export type ContactFrame = { kick_id: string; phase_name: string; thumbnail_data_url: string | null; created_at?: string }

/**
 * The first and latest contact frames, from two different kicks. Uses the same camera view on
 * both when it can (side first). null when there aren't two kicks with a contact frame.
 */
export function thenVsNow(first: ContactFrame[], latest: ContactFrame[]): { then: ContactFrame; now: ContactFrame } | null {
  const ok = (f: ContactFrame) => !!f.thumbnail_data_url
  const view = (f: ContactFrame) => /back/i.test(f.phase_name) ? 'back' : /side/i.test(f.phase_name) ? 'side' : 'one'
  const a = first.filter(ok), b = latest.filter(ok)
  for (const v of ['side', 'one', 'back']) {
    const t = a.find(f => view(f) === v), n = b.find(f => view(f) === v)
    if (t && n && t.kick_id !== n.kick_id) return { then: t, now: n }
  }
  const t = a[0], n = b.find(f => f.kick_id !== t?.kick_id)
  return t && n ? { then: t, now: n } : null
}

// ─── 5. Your next goals and "improving" (Progress; display only, no score changes) ──────────

/** Rating steps: the development-level thresholds (lib/kicker getTier), then every 5 up to 100. */
const MILESTONES = [60, 70, 80, 90, 95, 100]

/** The next rating step above the current rating, or null when there are no scored kicks or it's 100. */
export function nextMilestone(ovr: number, hasScoredKick: boolean): { target: number; toGo: number; from: number } | null {
  if (!hasScoredKick) return null
  const target = MILESTONES.find(m => m > ovr)
  if (target === undefined) return null
  const from = [...MILESTONES].reverse().find(m => m <= ovr) ?? 0
  return { target, toGo: target - ovr, from }
}

/**
 * Whether the athlete is improving this month, for the Progress invite card:
 * up = rating now minus rating from kicks before 30 days ago (only when both exist and it went up);
 * fixed = name of a Top Fix first graded Good on a kick in the last 30 days (newest first).
 */
export function improvingThisMonth(kicks: Kick[], now = Date.now()): { up: number | null; fixed: string | null } {
  const cut = new Date(now - MONTH_DAYS * DAY).toISOString()
  const scored = scoredKicks(kicks)
  const before = scored.filter(k => (k.created_at ?? '') < cut)
  const diff = before.length && scored.length > before.length ? calcOVR(scored) - calcOVR(before) : 0
  const seq = analyzedKicks(kicks)
  const recent = fixedTopFixes(seq).filter(e => (seq[e.fixedAt].created_at ?? '') >= cut).sort((a, b) => b.fixedAt - a.fixedAt)[0]
  return { up: diff > 0 ? diff : null, fixed: recent ? (checkName(recent.key) || null) : null }
}

/** Each Top Fix later graded Good: same rule as the badges' fixEvents (lib/badges.ts). */
function fixedTopFixes(seq: Kick[]): { key: string; fixedAt: number }[] {
  const grade = (k: Kick, key: string) => { const c = k.analysis?.checks?.find((x: any) => x?.key === key); return c?.gradable ? c.grade : null }
  const out: { key: string; fixedAt: number }[] = []
  seq.forEach((k, i) => {
    const key = k.analysis.topFixKey
    if (!key || key === 'none' || seq[i + 1]?.analysis.topFixKey === key) return
    const j = seq.findIndex((later, n) => n > i && grade(later, key) === 'Correct')
    if (j > i) out.push({ key, fixedAt: j })
  })
  return out
}
