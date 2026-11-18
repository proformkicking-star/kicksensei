import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calcOVR, getTier } from '@/lib/kicker'
import { PAID_PLANS } from '@/lib/plans'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!,
    )

    const [{ data: profile }, { data: kicks }] = await Promise.all([
      adminClient.from('profiles').select('id, name, age, state, goal_outcome, is_public, plan').eq('id', id).maybeSingle(),
      adminClient.from('kicks').select('kick_type, distance, score, hang_time, created_at').eq('user_id', id).order('created_at', { ascending: false }),
    ])

    if (!profile || !profile.is_public) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    const planAllows = PAID_PLANS.includes(profile.plan)
    if (!planAllows) {
      return NextResponse.json({ error: 'Recruiting profile not available' }, { status: 403 })
    }

    const ks = kicks || []
    const ovr = calcOVR(ks)
    const tier = getTier(ovr)

    const fgKicks = ks.filter(k => k.kick_type === 'Field goal')
    const koKicks = ks.filter(k => k.kick_type === 'Kickoff')
    const puntKicks = ks.filter(k => k.kick_type === 'Punt')

    const bestFG = fgKicks.length ? Math.max(...fgKicks.map(k => k.distance)) : null
    const bestKO = koKicks.length ? Math.max(...koKicks.map(k => k.distance)) : null
    const bestPunt = puntKicks.length ? Math.max(...puntKicks.map(k => k.distance)) : null

    const koWithHang = koKicks.filter(k => k.hang_time)
    const puntWithHang = puntKicks.filter(k => k.hang_time)
    const avgKOHang = koWithHang.length
      ? Math.round(koWithHang.reduce((s, k) => s + parseFloat(k.hang_time), 0) / koWithHang.length * 10) / 10
      : null
    const avgPuntHang = puntWithHang.length
      ? Math.round(puntWithHang.reduce((s, k) => s + parseFloat(k.hang_time), 0) / puntWithHang.length * 10) / 10
      : null

    const avgTech = ks.length ? Math.round(ks.reduce((s, k) => s + k.score, 0) / ks.length) : 0

    const typeCounts: Record<string, number> = {}
    ks.forEach(k => { typeCounts[k.kick_type] = (typeCounts[k.kick_type] || 0) + 1 })
    const dominantType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Field goal'
    const position = dominantType === 'Punt' ? 'Punter' : 'Kicker'

    const half = Math.floor(ks.length / 2)
    const firstHalf = ks.slice(half)
    const recentHalf = ks.slice(0, half || 1)
    const firstAvg = firstHalf.length ? Math.round(firstHalf.reduce((s, k) => s + k.score, 0) / firstHalf.length) : null
    const recentAvg = recentHalf.length ? Math.round(recentHalf.reduce((s, k) => s + k.score, 0) / recentHalf.length) : null
    const trend = firstAvg && recentAvg
      ? (recentAvg > firstAvg + 3 ? 'improving' : recentAvg < firstAvg - 3 ? 'declining' : 'consistent')
      : null

    return NextResponse.json({
      profile: { name: profile.name, age: profile.age, state: profile.state, goalOutcome: profile.goal_outcome },
      stats: { ovr, tier, kickCount: ks.length, avgTech, bestFG, bestKO, bestPunt, avgKOHang, avgPuntHang, position, trend, firstAvg, recentAvg },
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
