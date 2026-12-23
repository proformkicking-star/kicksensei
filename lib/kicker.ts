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

export function getAttributes(allKicks: any[]) {
  const kicks = scoredKicks(allKicks)
  if (!kicks.length) return { accuracy: 60, consistency: 60, technique: 60 }
  const rep: any[] = []
  for (const type of ['Field goal', 'Kickoff', 'Punt']) {
    const ks = kicks.filter((k: any) => k.kick_type === type)
    if (ks.length) rep.push(ks.reduce((b: any, k: any) => k.score > b.score ? k : b))
  }
  const best = rep.length ? rep : kicks
  const avgScore = Math.round(best.reduce((s: number, k: any) => s + k.score, 0) / best.length)
  // Technique-based only (power and range were pure distance and were removed).
  return {
    accuracy: Math.min(99, Math.round(avgScore * 0.85 + 10)),
    consistency: Math.min(99, Math.round(avgScore * 0.8 + 8)),
    technique: Math.min(99, avgScore),
  }
}

// OVR for the leaderboard: uses only the best kick from each discipline
export function calcLeaderboardOVR(allKicks: any[]) {
  const kicks = scoredKicks(allKicks)
  if (!kicks.length) return 0
  const best: any[] = []
  for (const type of ['Field goal', 'Kickoff', 'Punt']) {
    const ks = kicks.filter((k: any) => k.kick_type === type)
    if (ks.length) {
      const top = ks.reduce((b: any, k: any) => !b || k.distance > b.distance ? k : b, null)
      if (top) best.push(top)
    }
  }
  return calcOVR(best.length ? best : kicks)
}

export function getMilestones(kicks: any[]) {
  const longest = kicks.length ? Math.max(...kicks.map(k => k.distance)) : 0
  const ovr = calcOVR(kicks)
  return [
    // Kick count milestones
    { title: 'First kick logged', desc: 'Welcome to ProForm AI Lab', done: kicks.length >= 1 },
    { title: '5 kicks logged', desc: 'Building consistency', done: kicks.length >= 5 },
    { title: '25 kicks logged', desc: 'Dedicated kicker', done: kicks.length >= 25 },
    { title: '50 kicks logged', desc: 'Half a century', done: kicks.length >= 50 },
    { title: '100 kicks logged', desc: 'Century club', done: kicks.length >= 100 },
    // Distance milestones (any kick type)
    { title: '40-yard club', desc: 'Hit a kick of 40+ yards', done: longest >= 40 },
    { title: '45-yard club', desc: 'Hit a kick of 45+ yards', done: longest >= 45 },
    { title: '50-yard club', desc: 'Hit a kick of 50+ yards', done: longest >= 50 },
    { title: '55-yard club', desc: 'Hit a kick of 55+ yards', done: longest >= 55 },
    { title: '60-yard club', desc: 'Elite range unlocked', done: longest >= 60 },
    { title: '65-yard club', desc: 'D1-level distance', done: longest >= 65 },
    { title: '70-yard club', desc: 'Cannon leg', done: longest >= 70 },
    { title: '75-yard club', desc: 'All-time elite', done: longest >= 75 },
    // OVR milestones
    { title: 'OVR 70', desc: 'Developing status', done: ovr >= 70 },
    { title: 'OVR 75', desc: 'Starter status', done: ovr >= 75 },
    { title: 'OVR 80', desc: 'Elite status', done: ovr >= 80 },
    { title: 'OVR 85', desc: 'Elite+ status', done: ovr >= 85 },
    { title: 'OVR 90', desc: 'Legend status', done: ovr >= 90 },
    { title: 'OVR 95', desc: 'Transcendent status', done: ovr >= 95 },
  ]
}
