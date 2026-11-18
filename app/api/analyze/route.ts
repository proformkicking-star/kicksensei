import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { AIResult } from '@/lib/ai/claudeJson'
import { textOnlyAnalysis, visionAnalysis, visionAnalysisWithPhases } from '@/lib/ai/kickAnalysis'
import { PAID_PLANS } from '@/lib/plans'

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
    const isPaid = PAID_PLANS.includes(plan)
    if (isPaid) return { plan, limitExceeded: false, userId: user.id, userEmail: user.email ?? null }
    const used = prof?.analyses_used ?? 0
    const limit = prof?.analyses_limit ?? 5
    return { plan, limitExceeded: used >= limit, userId: user.id, userEmail: user.email ?? null }
  } catch {
    return { plan: 'free', limitExceeded: false, userId: null, userEmail: null }
  }
}

// ─── Score & attribute helpers ────────────────────────────────────────────────
// Kicks are rated purely on technique: the score is the average of the five
// phase ratings. Distance/power does not affect it.
function ratingToAttr(rating: string): number {
  // Bands sized so near-perfect technique on all five phases can reach Legend (90+).
  // Keep in sync with scripts/rescore-kicks-technique.mjs.
  if (rating === 'Good') return Math.floor(Math.random() * 18) + 80       // 80-97
  if (rating === 'Needs work') return Math.floor(Math.random() * 20) + 60 // 60-79
  return Math.floor(Math.random() * 25) + 35                              // 35-59 (Fix this)
}

function buildAttributes(analysis: any) {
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
  analysis.score = analysis.techniqueScore
  analysis.ovr   = analysis.techniqueScore

  return analysis
}


const ERROR_MESSAGES: Record<string, string> = {
  rate_limited: 'Service is busy — please try again in a moment.',
  upstream_error: 'Analysis failed. Please try again.',
  invalid_json: 'AI returned an unexpected response — please try again.',
}

function toResponse(result: AIResult<any>, videoAnalyzed: boolean) {
  if (!result.ok) {
    return NextResponse.json({ error: ERROR_MESSAGES[result.errorCode], errorCode: result.errorCode }, { status: 500 })
  }
  const analysis = result.value
  if (videoAnalyzed) analysis.videoAnalyzed = true
  return NextResponse.json(buildAttributes(analysis))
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

    const isPaid = PAID_PLANS.includes(plan)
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
      if (r) return toResponse(r, true)
    } else if (isPaid && hasFrames) {
      const r = await visionAnalysis(kickType, distance, hang, frames, apiKey)
      if (r) return toResponse(r, true)
    }
    // No usable frames (or free plan): text-only analysis
    return toResponse(await textOnlyAnalysis(kickType, distance, hang, apiKey, kickResult), false)
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'analyze_unhandled_error', error: err?.message, stack: err?.stack?.slice(0, 1000) }))
    return NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
  }
}
