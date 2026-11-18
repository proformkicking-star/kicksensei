import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { COACH_MIKE_PERSONA } from '@/lib/coachPersona'

export const maxDuration = 300

function sbService() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

// ─── Anthropic fetch with retry on 429/529 ───────────────────────────────────
async function fetchAnthropic(payload: object, apiKey: string): Promise<{ ok: boolean; data: any; status: number }> {
  const RETRY_DELAYS = [2000, 5000, 10000]
  for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(payload),
    })
    const data = await response.json()
    if (response.ok) return { ok: true, data, status: response.status }

    const isRetryable = response.status === 429 || response.status === 529
    const isLastAttempt = attempt >= RETRY_DELAYS.length
    console.error(JSON.stringify({ event: 'anthropic_error', status: response.status, attempt, error: data }))
    if (!isRetryable || isLastAttempt) return { ok: false, data, status: response.status }

    const retryAfter = response.headers?.get?.('retry-after')
    const waitMs = retryAfter ? parseInt(retryAfter) * 1000 : RETRY_DELAYS[attempt]
    await new Promise(r => setTimeout(r, waitMs))
  }
  return { ok: false, data: { error: 'retry_exhausted' }, status: 529 }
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

function parseAnalysisJSON(raw: string): any | null {
  const clean = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim()
  try { return JSON.parse(clean) }
  catch { return null }
}

// ─── Text-only analysis (free tier) ──────────────────────────────────────────
async function textOnlyAnalysis(kickType: string, distance: number, hangTime: number | null, apiKey: string, kickResult?: string | null) {
  const hangLine = hangTime ? ` with ${hangTime}s hang time` : ''
  const resultLine = kickResult === 'missed' ? ' The kick was missed.' : kickResult === 'made' ? ' The kick was made.' : ''

  const timestamps = kickType === 'Kickoff'
    ? { approach: 1.8, plantFoot: 2.6, hipRotation: 3.0, contactTiming: 3.3, followThrough: 3.9 }
    : kickType === 'Punt'
    ? { approach: 0.8, plantFoot: 1.2, hipRotation: 1.6, contactTiming: 1.9, followThrough: 2.5 }
    : { approach: 1.2, plantFoot: 2.0, hipRotation: 2.4, contactTiming: 2.8, followThrough: 3.3 }

  const prompt = `${COACH_MIKE_PERSONA}

A kicker hit a ${kickType} of ${distance} yards${hangLine}.${resultLine}

Using your diagnostic framework, give specific technique feedback grounded in approach line, contact point, and plant foot mechanics.

Respond with ONLY this JSON, no markdown:
{
  "approach": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>", "timestamp": ${timestamps.approach}},
  "plantFoot": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>", "timestamp": ${timestamps.plantFoot}},
  "hipRotation": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences: evaluate forward momentum — is the approach straight, is the touch step long and committed, does body weight move through the ball? If hips opened early relative to the touch step, note the cost to forward momentum; never prescribe more rotation>", "timestamp": ${timestamps.hipRotation}},
  "followThrough": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>", "timestamp": ${timestamps.followThrough}},
  "contactTiming": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>", "timestamp": ${timestamps.contactTiming}},
  "topFix": "<the single most critical mechanical priority>",
  "topFixDetail": "<2-3 sentences explaining the fix and how to address it>",
  "strength": "<the technical element that is working well>",
  "strengthDetail": "<1-2 sentences on what makes this element effective>"
}

Rules: At least 2 "Good" ratings. At most 1 "Fix this". Tailor feedback to what matters most at ${distance} yards for a ${kickType}.${kickResult === 'missed' ? ' Since the kick was missed, the topFix must identify the most likely mechanical cause.' : ''}`

  const { ok, data, status } = await fetchAnthropic({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  }, apiKey)

  if (!ok) {
    const isRateLimit = status === 429 || status === 529
    return NextResponse.json(
      { error: isRateLimit ? 'Service is busy — please try again in a moment.' : 'Analysis failed. Please try again.', errorCode: isRateLimit ? 'rate_limited' : 'upstream_error' },
      { status: 500 }
    )
  }

  const analysis = parseAnalysisJSON(data.content?.[0]?.text || '')
  if (!analysis) return NextResponse.json({ error: 'AI returned an unexpected response — please try again.', errorCode: 'invalid_json' }, { status: 500 })

  return NextResponse.json(buildAttributes(analysis, kickType, distance))
}

// ─── Legacy vision analysis (blind frame extraction) ─────────────────────────
async function visionAnalysis(kickType: string, distance: number, hangTime: number | null, frames: string[], apiKey: string) {
  const hangLine = hangTime ? ` with ${hangTime}s hang time` : ''

  const imageBlocks: any[] = []
  for (const frame of frames) {
    const match = frame.match(/^data:image\/(\w+);base64,(.+)$/)
    if (!match) continue
    imageBlocks.push({
      type: 'image',
      source: { type: 'base64', media_type: `image/${match[1]}` as any, data: match[2] }
    })
  }

  if (imageBlocks.length === 0) {
    return textOnlyAnalysis(kickType, distance, hangTime, apiKey)
  }

  const timestamps = kickType === 'Kickoff'
    ? { approach: 1.8, plantFoot: 2.6, hipRotation: 3.0, contactTiming: 3.3, followThrough: 3.9 }
    : kickType === 'Punt'
    ? { approach: 0.8, plantFoot: 1.2, hipRotation: 1.6, contactTiming: 1.9, followThrough: 2.5 }
    : { approach: 1.2, plantFoot: 2.0, hipRotation: 2.4, contactTiming: 2.8, followThrough: 3.3 }

  const prompt = `${COACH_MIKE_PERSONA}

You are reviewing ${imageBlocks.length} video frames of a ${kickType} of ${distance} yards${hangLine}, sampled evenly through the kick sequence.

Using your diagnostic framework, analyze what you actually see in the frames — prioritize approach line, contact point, and plant foot exit direction.

Respond with ONLY this JSON, no markdown:
{
  "approach": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on what you see>", "timestamp": ${timestamps.approach}},
  "plantFoot": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on plant foot position and alignment>", "timestamp": ${timestamps.plantFoot}},
  "hipRotation": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences: evaluate forward momentum — is the approach straight, is the touch step long and committed, does body weight drive through the ball? If hips opened early, note the stalling cost to forward momentum; never prescribe more rotation>", "timestamp": ${timestamps.hipRotation}},
  "followThrough": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on finish height and body position>", "timestamp": ${timestamps.followThrough}},
  "contactTiming": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on contact point — inside panel preferred; a forward/closed foot at contact is correct, only flag an OPEN foot as a problem>", "timestamp": ${timestamps.contactTiming}},
  "topFix": "<the single most important visible mechanical flaw>",
  "topFixDetail": "<2-3 sentences: what you see, why it matters, how to fix it>",
  "strength": "<the strongest visible technical element>",
  "strengthDetail": "<1-2 sentences on what looks correct>"
}

Rules: Only comment on what is actually visible. At least 2 "Good" ratings. At most 1 "Fix this".`

  const { ok, data, status } = await fetchAnthropic({
    model: 'claude-sonnet-4-6',
    max_tokens: 1500,
    messages: [{ role: 'user', content: [...imageBlocks, { type: 'text', text: prompt }] }],
  }, apiKey)

  if (!ok) {
    const isRateLimit = status === 429 || status === 529
    return NextResponse.json(
      { error: isRateLimit ? 'Service is busy — please try again in a moment.' : 'Analysis failed. Please try again.', errorCode: isRateLimit ? 'rate_limited' : 'upstream_error' },
      { status: 500 }
    )
  }

  const analysis = parseAnalysisJSON(data.content?.[0]?.text || '')
  if (!analysis) return NextResponse.json({ error: 'AI returned an unexpected response — please try again.', errorCode: 'invalid_json' }, { status: 500 })

  analysis.videoAnalyzed = true
  return NextResponse.json(buildAttributes(analysis, kickType, distance))
}

// ─── Phased vision analysis (primary pro path) ────────────────────────────────
async function visionAnalysisWithPhases(
  kickType: string,
  distance: number,
  hangTime: number | null,
  phasedFrames: Array<{ phase: string; frameDataUrl: string; timestampSec: number }>,
  apiKey: string,
  kickResult?: string | null
) {
  const hangLine = hangTime ? ` with ${hangTime}s hang time` : ''
  const resultLine = kickResult === 'missed' ? ' The kick was missed — identify the primary technical cause.' : kickResult === 'made' ? ' The kick was made.' : ''

  if (!phasedFrames.length) {
    return textOnlyAnalysis(kickType, distance, hangTime, apiKey)
  }

  // Interleave text labels + image blocks so the model knows which frame is which
  const contentBlocks: any[] = []
  for (const pf of phasedFrames) {
    const match = pf.frameDataUrl.match(/^data:image\/(\w+);base64,(.+)$/)
    if (!match) continue
    contentBlocks.push({ type: 'text', text: `Frame: ${pf.phase} phase (at ${pf.timestampSec.toFixed(2)}s into clip)` })
    contentBlocks.push({
      type: 'image',
      source: { type: 'base64', media_type: `image/${match[1]}` as any, data: match[2] },
    })
  }

  if (!contentBlocks.length) {
    return textOnlyAnalysis(kickType, distance, hangTime, apiKey)
  }

  // Map captured timestamps to overall analysis fields
  const t: Record<string, number> = {}
  for (const pf of phasedFrames) t[pf.phase] = pf.timestampSec
  const ts = {
    approach:      t['Jab Step']       ?? t['Pre-kick']     ?? t['Touch Step']    ?? 1.2,
    plantFoot:     t['Plant Foot']     ?? 2.0,
    hipRotation:   t['Touch Step']     ?? t['Contact']       ?? 2.4,
    contactTiming: t['Contact']        ?? 2.8,
    followThrough: t['Follow Through'] ?? 3.3,
  }

  const phaseList = phasedFrames.map(f => `- ${f.phase} (${f.timestampSec.toFixed(2)}s)`).join('\n')

  const prompt = `${COACH_MIKE_PERSONA}

You are analyzing ${phasedFrames.length} user-labeled phase frames from a ${distance}-yard ${kickType}${hangLine}.${resultLine}

The user manually scrubbed to each frame and labeled it — so each frame represents exactly that phase of the kick.

Frames captured:
${phaseList}

Using your diagnostic framework, evaluate each phase — prioritize approach line first, then contact point, then plant foot exit direction. Give specific, actionable feedback grounded in those mechanics.

Return ONLY this JSON (no markdown):
{
  "approach": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on what you see>", "timestamp": ${ts.approach}},
  "plantFoot": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on plant position, toes, knee flex>", "timestamp": ${ts.plantFoot}},
  "hipRotation": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences: evaluate forward momentum — straightness of approach line, length and commitment of touch step, body weight moving through the ball at contact; if hips opened early relative to the touch step, explain the stalling cost; never cue more rotation>", "timestamp": ${ts.hipRotation}},
  "followThrough": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on leg finish height and body posture>", "timestamp": ${ts.followThrough}},
  "contactTiming": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on contact point — inside panel preferred; a forward/closed foot is correct technique, only flag an OPEN foot>", "timestamp": ${ts.contactTiming}},
  "topFix": "<the single highest-priority mechanical correction>",
  "topFixDetail": "<2-3 sentences: what is wrong, why it matters at ${distance} yards, one drill or cue to fix it>",
  "strength": "<the strongest technical element visible>",
  "strengthDetail": "<1-2 sentences on why this element is working>",
  "phaseAnalyses": [${phasedFrames.map(f => `
    {"phase": "${f.phase}", "whatLooksCorrect": "<1 sentence>", "whatNeedsWork": "<1 sentence>", "actionableFix": "<one specific coaching cue>", "rating": "Good|Needs work|Fix this"}`).join(',')}
  ]
}

Rules: At least 2 "Good" ratings in the main analysis. At most 1 "Fix this" in the main analysis.`

  const { ok, data, status } = await fetchAnthropic({
    model: 'claude-sonnet-4-6',
    max_tokens: 1500,
    messages: [{ role: 'user', content: [...contentBlocks, { type: 'text', text: prompt }] }],
  }, apiKey)

  if (!ok) {
    const isRateLimit = status === 429 || status === 529
    return NextResponse.json(
      { error: isRateLimit ? 'Service is busy — please try again in a moment.' : 'Analysis failed. Please try again.', errorCode: isRateLimit ? 'rate_limited' : 'upstream_error' },
      { status: 500 }
    )
  }

  const analysis = parseAnalysisJSON(data.content?.[0]?.text || '')
  if (!analysis) return NextResponse.json({ error: 'AI returned an unexpected response — please try again.', errorCode: 'invalid_json' }, { status: 500 })

  analysis.videoAnalyzed = true
  return NextResponse.json(buildAttributes(analysis, kickType, distance))
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const { kickType, distance, hangTime, frames, phasedFrames, kickResult } = await req.json()

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) return NextResponse.json({ error: 'Missing API key' }, { status: 500 })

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

    if (isPaid && hasPhaseFrames) {
      return visionAnalysisWithPhases(kickType, distance, hangTime ?? null, phasedFrames, apiKey, kickResult)
    }

    if (isPaid && hasFrames) {
      return visionAnalysis(kickType, distance, hangTime ?? null, frames, apiKey)
    }

    return textOnlyAnalysis(kickType, distance, hangTime ?? null, apiKey, kickResult)
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
