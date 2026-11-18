import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { AIResult } from '@/lib/ai/claudeJson'
import { textOnlyAnalysis, visionAnalysis, visionAnalysisWithPhases } from '@/lib/ai/kickAnalysis'

export const maxDuration = 300

function sbService() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

type PlanCheck = { plan: string; limitExceeded: boolean; userId: string | null; userEmail: string | null }

async function checkPlanAndLimit(req: NextRequest): Promise<PlanCheck> {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return { plan: 'free', limitExceeded: true, userId: null, userEmail: null }
  try {
    const sb = sbService()
    const { data: { user }, error } = await sb.auth.getUser(token)
    if (error || !user) return { plan: 'free', limitExceeded: false, userId: null, userEmail: null }
    const { data: prof } = await sb.from('profiles').select('plan, analyses_used, analyses_limit').eq('id', user.id).maybeSingle()
    const plan = prof?.plan || 'free'
    const isPaid = ['pro', 'all-american', 'unlimited', 'coach'].includes(plan)
    if (isPaid) return { plan, limitExceeded: false, userId: user.id, userEmail: user.email ?? null }
    const used = prof?.analyses_used ?? 0
    const limit = prof?.analyses_limit ?? 5
    return { plan, limitExceeded: used >= limit, userId: user.id, userEmail: user.email ?? null }
  } catch {
    return { plan: 'free', limitExceeded: false, userId: null, userEmail: null }
  }
}

// ─── Score & attribute helpers ────────────────────────────────────────────────
function getScore(kickType: string, distance: number): number {
  if (kickType === 'Kickoff') {
    if (distance >= 75) return Math.floor(Math.random() * 9) + 88
    if (distance >= 65) return Math.floor(Math.random() * 11) + 78
    return Math.floor(Math.random() * 14) + 65
  }
  if (kickType === 'Field goal') {
    if (distance >= 60) return Math.floor(Math.random() * 9) + 88
    if (distance >= 50) return Math.floor(Math.random() * 11) + 78
    if (distance >= 40) return Math.floor(Math.random() * 14) + 65
    return Math.floor(Math.random() * 16) + 50
  }
  // Punt
  if (distance >= 55) return Math.floor(Math.random() * 9) + 88
  if (distance >= 45) return Math.floor(Math.random() * 11) + 78
  return Math.floor(Math.random() * 14) + 65
}

function getPowerScore(kickType: string, distance: number): number {
  if (kickType === 'Field goal') {
    if (distance >= 65) return 99
    if (distance >= 60) return 93
    if (distance >= 55) return 86
    if (distance >= 50) return 79
    if (distance >= 45) return 72
    if (distance >= 40) return 64
    if (distance >= 35) return 56
    if (distance >= 30) return 48
    return 40
  }
  if (kickType === 'Kickoff') {
    if (distance >= 80) return 99
    if (distance >= 73) return 93
    if (distance >= 65) return 86
    if (distance >= 58) return 79
    if (distance >= 52) return 72
    if (distance >= 46) return 64
    return 50
  }
  // Punt
  if (distance >= 58) return 99
  if (distance >= 53) return 92
  if (distance >= 48) return 85
  if (distance >= 43) return 77
  if (distance >= 38) return 69
  if (distance >= 33) return 61
  return 52
}

function ratingToAttr(rating: string): number {
  if (rating === 'Good') return Math.floor(Math.random() * 14) + 75      // 75-88
  if (rating === 'Needs work') return Math.floor(Math.random() * 18) + 55 // 55-72
  return Math.floor(Math.random() * 20) + 35                              // 35-54 (Fix this)
}

function buildAttributes(analysis: any, kickType: string, distance: number) {
  const score = getScore(kickType, distance)
  analysis.score      = score
  analysis.ovr        = score
  analysis.powerScore = getPowerScore(kickType, distance)

  // Fallback for missing contactTiming — model occasionally omits it
  if (!analysis.contactTiming) {
    analysis.contactTiming = { rating: 'Needs work', feedback: 'Contact timing could not be evaluated for this kick.', timestamp: 2.8 }
  }

  const approachAttr  = ratingToAttr(analysis.approach?.rating     ?? 'Needs work')
  const plantAttr     = ratingToAttr(analysis.plantFoot?.rating    ?? 'Needs work')
  const hipAttr       = ratingToAttr(analysis.hipRotation?.rating  ?? 'Needs work')
  const followAttr    = ratingToAttr(analysis.followThrough?.rating ?? 'Needs work')
  const contactAttr   = ratingToAttr(analysis.contactTiming?.rating ?? 'Needs work')

  analysis.approachAttr   = approachAttr
  analysis.plantAttr      = plantAttr
  analysis.hipAttr        = hipAttr
  analysis.followAttr     = followAttr
  analysis.contactAttr    = contactAttr
  analysis.techniqueScore = Math.round((approachAttr + plantAttr + hipAttr + followAttr + contactAttr) / 5)

  return analysis
}


const ERROR_MESSAGES: Record<string, string> = {
  rate_limited: 'Service is busy — please try again in a moment.',
  upstream_error: 'Analysis failed. Please try again.',
  invalid_json: 'AI returned an unexpected response — please try again.',
}

function toResponse(result: AIResult<any>, kickType: string, distance: number, videoAnalyzed: boolean) {
  if (!result.ok) {
    return NextResponse.json({ error: ERROR_MESSAGES[result.errorCode], errorCode: result.errorCode }, { status: 500 })
  }
  const analysis = result.value
  if (videoAnalyzed) analysis.videoAnalyzed = true
  return NextResponse.json(buildAttributes(analysis, kickType, distance))
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const { kickType, distance, hangTime, frames, phasedFrames, kickResult } = await req.json()

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      console.error(JSON.stringify({ event: 'config_error', route: 'analyze', error: 'ANTHROPIC_API_KEY is not set' }))
      return NextResponse.json({ error: 'Missing API key' }, { status: 500 })
    }

    const { plan, limitExceeded, userId, userEmail } = await checkPlanAndLimit(req)

    const isPaid = ['pro', 'all-american', 'unlimited', 'coach'].includes(plan)
    const hasPhaseFrames = Array.isArray(phasedFrames) && phasedFrames.length > 0
    const hasFrames = Array.isArray(frames) && frames.length > 0
    const codePath = limitExceeded ? 'BLOCKED_LIMIT'
      : isPaid && hasPhaseFrames ? 'vision_phased'
      : isPaid && hasFrames ? 'vision_legacy'
      : 'text_only'

    console.log(JSON.stringify({
      event: 'analyze',
      email: userEmail,
      userId,
      plan,
      isPaid,
      codePath,
      kickType,
      distance,
      phasedFrameCount: hasPhaseFrames ? phasedFrames.length : 0,
      limitExceeded,
    }))

    if (limitExceeded) return NextResponse.json({ error: 'limit_reached' }, { status: 402 })

    const hang = hangTime ?? null
    if (isPaid && hasPhaseFrames) {
      const r = await visionAnalysisWithPhases(kickType, distance, hang, phasedFrames, apiKey, kickResult)
      if (r) return toResponse(r, kickType, distance, true)
    } else if (isPaid && hasFrames) {
      const r = await visionAnalysis(kickType, distance, hang, frames, apiKey)
      if (r) return toResponse(r, kickType, distance, true)
    }
    // No usable frames (or free plan): text-only analysis
    return toResponse(await textOnlyAnalysis(kickType, distance, hang, apiKey, kickResult), kickType, distance, false)
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'analyze_unhandled_error', error: err?.message, stack: err?.stack?.slice(0, 1000) }))
    return NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
  }
}
