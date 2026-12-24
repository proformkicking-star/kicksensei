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

  // Purely technique: no distance bonus or distance-based minimums.
  const avgScore = best.reduce((s: number, k: any) => s + k.score, 0) / best.length
  return Math.min(97, Math.round(avgScore))
}

export function getTier(ovr: number) {
  if (ovr >= 90) return 'Legend'
  if (ovr >= 85) return 'Elite+'
  if (ovr >= 80) return 'Elite'
  if (ovr >= 75) return 'Starter'
  if (ovr >= 65) return 'Developing'
  return 'Prospect'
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

/** A distance the kicker entered, or null when left blank. */
export function kickDistance(k: any): number | null {
  const d = Number(k?.distance)
  return k?.distance != null && Number.isFinite(d) && d > 0 ? d : null
}

/** Longest entered distance among these kicks, or null when none was entered. */
export function bestDistance(kicks: any[]): number | null {
  const ds = kicks.map(kickDistance).filter((d): d is number => d !== null)
  return ds.length ? Math.max(...ds) : null
}

/** The optional result the kicker entered, e.g. "55 yd · 4.2s hang · Made". Empty when nothing was entered. */
export function kickResultTag(k: any): string {
  const parts: string[] = []
  const d = kickDistance(k)
  if (d !== null) parts.push(`${d} yd`)
  const h = parseFloat(k?.hang_time)
  if (Number.isFinite(h) && h > 0) parts.push(`${h.toFixed(1)}s hang`)
  if (k?.result === 'made') parts.push('Made')
  else if (k?.result === 'missed') parts.push('Missed')
  return parts.join(' · ')
}

export function getMilestones(kicks: any[]) {
  const ovr = calcOVR(kicks)
  return [
    // Kick count milestones
    { title: 'First kick logged', desc: 'Welcome to ProForm AI Lab', done: kicks.length >= 1 },
    { title: '5 kicks logged', desc: 'Building consistency', done: kicks.length >= 5 },
    { title: '25 kicks logged', desc: 'Dedicated kicker', done: kicks.length >= 25 },
    { title: '50 kicks logged', desc: 'Half a century', done: kicks.length >= 50 },
    { title: '100 kicks logged', desc: 'Century club', done: kicks.length >= 100 },
    // OVR milestones
    { title: 'OVR 70', desc: 'Developing status', done: ovr >= 70 },
    { title: 'OVR 75', desc: 'Starter status', done: ovr >= 75 },
    { title: 'OVR 80', desc: 'Elite status', done: ovr >= 80 },
    { title: 'OVR 85', desc: 'Elite+ status', done: ovr >= 85 },
    { title: 'OVR 90', desc: 'Legend status', done: ovr >= 90 },
    { title: 'OVR 95', desc: 'Transcendent status', done: ovr >= 95 },
  ]
}
