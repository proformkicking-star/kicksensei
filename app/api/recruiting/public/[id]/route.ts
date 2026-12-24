import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calcOVR, getTier, avgScore, bestDistance } from '@/lib/kicker'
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

    // Optional, self-reported: only distances the kicker entered.
    const bestFG = bestDistance(fgKicks)
    const bestKO = bestDistance(koKicks)
    const bestPunt = bestDistance(puntKicks)

    const koWithHang = koKicks.filter(k => k.hang_time)
    const puntWithHang = puntKicks.filter(k => k.hang_time)
    const avgKOHang = koWithHang.length
      ? Math.round(koWithHang.reduce((s, k) => s + parseFloat(k.hang_time), 0) / koWithHang.length * 10) / 10
      : null
    const avgPuntHang = puntWithHang.length
      ? Math.round(puntWithHang.reduce((s, k) => s + parseFloat(k.hang_time), 0) / puntWithHang.length * 10) / 10
      : null

    const avgTech = avgScore(ks, 0)

    const typeCounts: Record<string, number> = {}
    ks.forEach(k => { typeCounts[k.kick_type] = (typeCounts[k.kick_type] || 0) + 1 })
    const dominantType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Field goal'
    const position = dominantType === 'Punt' ? 'Punter' : 'Kicker'

    const half = Math.floor(ks.length / 2)
    const firstHalf = ks.slice(half)
    const recentHalf = ks.slice(0, half || 1)
    const firstAvg = avgScore(firstHalf, null)
    const recentAvg = avgScore(recentHalf, null)
    const trend = firstAvg && recentAvg
      ? (recentAvg > firstAvg + 3 ? 'improving' : recentAvg < firstAvg - 3 ? 'declining' : 'consistent')
      : null

    // ?reel=1: the clips of the kicker's latest finalized highlight reel, in the order they chose.
    let reel: { weekStart: string; clips: { id: string; kick_type: string; score: number | null; created_at: string; video_url: string }[] } | null = null
    if (req.nextUrl.searchParams.get('reel') === '1') {
      const { data: latest } = await adminClient.from('reels').select('week_start, kick_ids')
        .eq('user_id', id).eq('finalized', true).order('week_start', { ascending: false }).limit(1).maybeSingle()
      const ids: string[] = Array.isArray(latest?.kick_ids) ? latest!.kick_ids : []
      if (latest && ids.length) {
        const { data: clipRows } = await adminClient.from('kicks').select('id, kick_type, score, created_at, video_url')
          .eq('user_id', id).in('id', ids)
        const byId = new Map((clipRows || []).map((k: any) => [k.id, k]))
        const clips = ids.map(i => byId.get(i)).filter((k: any) => k?.video_url)
        if (clips.length) reel = { weekStart: latest.week_start, clips }
      }
    }

    return NextResponse.json({
      reel,
      profile: { name: profile.name, age: profile.age, state: profile.state, goalOutcome: profile.goal_outcome },
      stats: { ovr, tier, kickCount: ks.length, avgTech, bestFG, bestKO, bestPunt, avgKOHang, avgPuntHang, position, trend, firstAvg, recentAvg },
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
