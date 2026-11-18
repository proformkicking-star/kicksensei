export function calcOVR(kicks: any[]) {
  if (!kicks.length) return 60

  // Use only the best kick (by score) from each discipline the user has attempted.
  // This means OVR can only go up — adding a worse kick never pulls the average down.
  const rep: any[] = []
  for (const type of ['Field goal', 'Kickoff', 'Punt']) {
    const ks = kicks.filter((k: any) => k.kick_type === type)
    if (ks.length) rep.push(ks.reduce((b: any, k: any) => k.score > b.score ? k : b))
  }
  const best = rep.length ? rep : kicks

  const longest = Math.max(...best.map((k: any) => k.distance))
  const avgScore = best.reduce((s: number, k: any) => s + k.score, 0) / best.length
  const distBonus = Math.min(8, Math.max(0, (longest - 45) * 0.4))
  const base = Math.min(97, Math.round(avgScore + distBonus))

  const longestFG = Math.max(0, ...best.filter((k: any) => k.kick_type === 'Field goal').map((k: any) => k.distance))
  if (longestFG >= 65) return Math.max(base, 90)
  if (longestFG >= 60) return Math.max(base, 85)
  if (longestFG >= 55) return Math.max(base, 80)
  if (longestFG >= 50) return Math.max(base, 75)

  return base
}

export function getTier(ovr: number) {
  if (ovr >= 90) return 'Legend'
  if (ovr >= 85) return 'Elite+'
  if (ovr >= 80) return 'Elite'
  if (ovr >= 75) return 'Starter'
  if (ovr >= 65) return 'Developing'
  return 'Prospect'
}

export function getAttributes(kicks: any[]) {
  if (!kicks.length) return { power: 60, accuracy: 60, consistency: 60, technique: 60, range: 60 }
  const rep: any[] = []
  for (const type of ['Field goal', 'Kickoff', 'Punt']) {
    const ks = kicks.filter((k: any) => k.kick_type === type)
    if (ks.length) rep.push(ks.reduce((b: any, k: any) => k.score > b.score ? k : b))
  }
  const best = rep.length ? rep : kicks
  const longest = Math.max(...best.map((k: any) => k.distance))
  const avgScore = Math.round(best.reduce((s: number, k: any) => s + k.score, 0) / best.length)
  return {
    power: Math.min(99, Math.round(60 + longest * 0.65)),
    accuracy: Math.min(99, Math.round(avgScore * 0.85 + 10)),
    consistency: Math.min(99, Math.round(avgScore * 0.8 + 8)),
    technique: Math.min(99, avgScore),
    range: Math.min(99, Math.round(55 + longest * 0.78)),
  }
}

// OVR for the leaderboard: uses only the best kick from each discipline
export function calcLeaderboardOVR(kicks: any[]) {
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
    { title: 'First kick logged', desc: 'Welcome to KickSensei', done: kicks.length >= 1 },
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
