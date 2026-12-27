/** Kicks with a technique score. Text-only (no video) kicks are unscored (score null) and are left out of OVR. */
export function scoredKicks<T extends { score?: unknown }>(kicks: T[]): T[] {
  return kicks.filter(k => typeof k.score === 'number')
}

/** Average technique score of the scored kicks, or `empty` when there are none. */
export function avgScore<E extends number | null = number>(kicks: any[], empty: E = 0 as E): number | E {
  const ks = scoredKicks(kicks)
  return ks.length ? Math.round(ks.reduce((s: number, k: any) => s + k.score, 0) / ks.length) : empty
}

export function calcOVR(allKicks: any[]) {
  const kicks = scoredKicks(allKicks)
  if (!kicks.length) return 60

  // Use only the best kick (by score) from each discipline the user has attempted.
  // This means OVR can only go up — adding a worse kick never pulls the average down.
  const rep: any[] = []
  for (const type of ['Field goal', 'Kickoff', 'Punt']) {
    const ks = kicks.filter((k: any) => k.kick_type === type)
    if (ks.length) rep.push(ks.reduce((b: any, k: any) => k.score > b.score ? k : b))
  }
  const best = rep.length ? rep : kicks

  // Purely technique: form scores only.
  const avgScore = best.reduce((s: number, k: any) => s + k.score, 0) / best.length
  return Math.min(97, Math.round(avgScore))
}

/**
 * Development level from the ProForm Rating (approved 2026-12-27): Foundation (below 60),
 * Developing (60-69), Proficient (70-79), Advanced (80-89), Elite (90+). A personal development
 * stage, never a ranking against other athletes. No scored kick yet = Foundation.
 */
export const LEVELS = ['Foundation', 'Developing', 'Proficient', 'Advanced', 'Elite'] as const
export type Level = (typeof LEVELS)[number]
export function getTier(ovr: number, hasScoredKick = true): Level {
  if (!hasScoredKick) return 'Foundation'
  if (ovr >= 90) return 'Elite'
  if (ovr >= 80) return 'Advanced'
  if (ovr >= 70) return 'Proficient'
  if (ovr >= 60) return 'Developing'
  return 'Foundation'
}

// Kicker Attributes (Technique, Knowledge, Application) live in lib/attributeScores.ts.

/**
 * The headline numbers shown on Home, Profile and Progress. Always pass EVERY kick the
 * kicker has (any season) so every page shows the same values.
 */
export function kickerStats(allKicks: any[]) {
  return {
    ovr: calcOVR(allKicks),
    best: bestScore(allKicks),
    average: avgScore(allKicks, null),
    analyzed: allKicks.length,
  }
}

/** Highest form score, or null when no kick has one. */
export function bestScore(kicks: any[]): number | null {
  const ks = scoredKicks(kicks)
  return ks.length ? Math.max(...ks.map((k: any) => k.score as number)) : null
}

/** Colour for a form score: green 80+, amber 65+, red below, grey when not scored. */
export function formScoreColor(score: number | null | undefined) {
  return score == null ? 'var(--text-tertiary)' : score >= 80 ? 'var(--success)' : score >= 65 ? 'var(--warning)' : 'var(--danger)'
}

/**
 * The kicker's saved "what do you want to improve" answer, or null when it is one of the old
 * results-based answers (Distance, Accuracy, Hang time) that the app no longer coaches toward.
 */
export function coachableGoal(goalImprove: string | null | undefined): string | null {
  if (!goalImprove) return null
  return ['distance', 'accuracy', 'hang time'].includes(goalImprove.trim().toLowerCase()) ? null : goalImprove
}
