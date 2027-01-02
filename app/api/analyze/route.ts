import { NextRequest, NextResponse } from 'next/server'
import { finishAnalysis, recentResult, rememberResult, requestFingerprint, startAnalysis } from '@/lib/analysisGuard'
import { createClient, isAuthApiError } from '@supabase/supabase-js'
import type { AIResult } from '@/lib/ai/claudeJson'
import { cleanView, textOnlyAnalysis, visionAnalysisWithPhases } from '@/lib/ai/kickAnalysis'
import { cleanApproachSteps, type AnalysisReview, type CheckInputs } from '@/lib/checks'
import { FREE_VIDEO_TRIAL, hasVideoAnalysis } from '@/lib/plans'
import { cleanPoseFrame, measureJavelin, measurePlantSkip, type JavelinMeasure, type SkipMeasure } from '@/lib/pose'

export const maxDuration = 300

function sbService() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

type PlanCheck =
  | { ok: true; plan: string; limitExceeded: boolean; userId: string; userEmail: string | null; used: number }
  | { ok: false; status: 401 | 500 }

/** First day of next month: when the free monthly count starts again. */
function nextResetDate(from = new Date()) {
  return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1)).toISOString()
}

/**
 * Who is asking and whether they may analyse. A missing, bad or expired login is a 401:
 * never treated as a free user. The free monthly reset happens here (server only).
 */
async function checkPlanAndLimit(req: NextRequest): Promise<PlanCheck> {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return { ok: false, status: 401 }
  try {
    const sb = sbService()
    const { data: { user }, error } = await sb.auth.getUser(token)
    // A bad or expired login is a 401; Supabase being unreachable is a 500 ("try again").
    if (error && !isAuthApiError(error)) throw error
    if (error || !user) return { ok: false, status: 401 }
    const { data: prof, error: profErr } = await sb.from('profiles')
      .select('plan, analyses_used, analyses_limit, plan_reset_date').eq('id', user.id).maybeSingle()
    if (profErr) throw profErr
    const plan = prof?.plan || 'free'
    let used = prof?.analyses_used ?? 0
    // Monthly reset of the free count, once the saved reset date has passed.
    if (prof?.plan_reset_date && new Date() > new Date(prof.plan_reset_date)) {
      const { error: resetErr } = await sb.from('profiles')
        .update({ analyses_used: 0, plan_reset_date: nextResetDate() }).eq('id', user.id)
      if (!resetErr) used = 0
      else console.error(JSON.stringify({ event: 'analyses_reset_failed', userId: user.id, error: resetErr }))
    }
    const isPaid = hasVideoAnalysis(plan)
    const limit = prof?.analyses_limit
    // A null or 999999 limit means unlimited (same rule as the analyze page).
    const unlimited = isPaid || limit === null || (limit ?? 0) >= 999999
    const limitExceeded = !unlimited && used >= (limit ?? 5)
    return { ok: true, plan, limitExceeded, userId: user.id, userEmail: user.email ?? null, used }
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'analyze_plan_check_failed', error: err?.message ?? String(err) }))
    return { ok: false, status: 500 }
  }
}

/** Counts one successful analysis. Returns the new count, or null if it couldn't be saved. */
async function countAnalysis(userId: string, used: number): Promise<number | null> {
  try {
    const { error } = await sbService().from('profiles').update({ analyses_used: used + 1 }).eq('id', userId)
    if (!error) return used + 1
    console.error(JSON.stringify({ event: 'analyses_count_failed', userId, error }))
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'analyses_count_failed', userId, error: err?.message ?? String(err) }))
  }
  return null
}

/**
 * The Free plan's one real video analysis. Adding the athlete's row is the claim: the table's
 * one-row-per-athlete rule means two requests can never both get it. Only the server writes
 * this table (RLS), so nobody can reset their own trial from the browser.
 * 'unavailable' = the table isn't there yet (SQL not run) or Supabase failed: no trial.
 */
async function claimFreeVideo(userId: string, kickType: unknown): Promise<'claimed' | 'used' | 'unavailable'> {
  try {
    const { error } = await sbService().from('free_video_trials')
      .insert({ user_id: userId, kick_type: typeof kickType === 'string' ? kickType : null })
    if (!error) return 'claimed'
    if (error.code === '23505') return 'used'
    console.error(JSON.stringify({ event: 'free_video_claim_failed', userId, error }))
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'free_video_claim_failed', userId, error: err?.message ?? String(err) }))
  }
  return 'unavailable'
}

/** Gives the trial back when the video analysis didn't complete (failed analyses never count). */
async function releaseFreeVideo(userId: string) {
  try {
    const { error } = await sbService().from('free_video_trials').delete().eq('user_id', userId)
    if (error) console.error(JSON.stringify({ event: 'free_video_release_failed', userId, error }))
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'free_video_release_failed', userId, error: err?.message ?? String(err) }))
  }
}

/**
 * Kicking foot and leg length from the kicker's profile. Read separately so that
 * a problem here (e.g. columns not migrated yet) never affects the plan check.
 */
async function profileInputs(userId: string | null): Promise<Pick<CheckInputs, 'kickingFoot' | 'legLengthIn'>> {
  if (!userId) return { kickingFoot: null, legLengthIn: null }
  try {
    const { data, error } = await sbService().from('profiles').select('leg_length_in, kicking_foot').eq('id', userId).maybeSingle()
    if (error || !data) return { kickingFoot: null, legLengthIn: null }
    const leg = Number(data.leg_length_in)
    return {
      kickingFoot: data.kicking_foot === 'left' || data.kicking_foot === 'right' ? data.kicking_foot : null,
      legLengthIn: Number.isFinite(leg) && leg >= 15 && leg <= 60 ? leg : null,
    }
  } catch {
    return { kickingFoot: null, legLengthIn: null }
  }
}

/**
 * pose = { contact: PoseFrame | null, error?: string } from the browser. A missing body or a
 * browser error means it wasn't measured; contact: null means no person was found in the frame.
 */
function javelinFromBody(pose: any, kickingFoot: CheckInputs['kickingFoot']): JavelinMeasure {
  if (!pose || typeof pose !== 'object' || pose.error) return { ok: false, reason: 'not_measured' }
  if (pose.contact === null) return { ok: false, reason: 'no_person' }
  const frame = cleanPoseFrame(pose.contact)
  if (!frame) return { ok: false, reason: 'not_measured' }
  const m = measureJavelin(frame, kickingFoot)
  console.log(JSON.stringify({ event: 'pose_javelin', ...m }))
  return m
}

/** pose.skip = the kicker's points on the side Plant Skip frame (null: nobody found). */
function skipFromBody(pose: any, inputs: CheckInputs): SkipMeasure {
  if (!pose || typeof pose !== 'object' || pose.error || pose.skipError || !('skip' in pose)) return { ok: false, reason: 'not_measured' }
  const contact = pose.contact ? cleanPoseFrame(pose.contact) : null
  const skip = pose.skip ? cleanPoseFrame(pose.skip) : null
  if (pose.contact === null || pose.skip === null) return { ok: false, reason: 'no_person' }
  if (!contact || !skip) return { ok: false, reason: 'not_measured' }
  const m = measurePlantSkip(contact, skip, inputs.kickingFoot, inputs.legLengthIn)
  console.log(JSON.stringify({ event: 'pose_plant_skip', ...m }))
  return m
}

const cleanTeeHeight = (v: unknown): number | null => {
  const n = Number(v)
  if (v === null || v === undefined || v === '' || !Number.isFinite(n) || n < 0 || n > 4) return null
  return Math.min(n, 2) // the app offers no tee, 1 in. or 2 in.; an older page sending 3 in. is treated as 2 in.
}

// ─── Scoring ──────────────────────────────────────────────────────────────────
// Grades and scores come from lib/ai/kickAnalysis (version 3 analyses): each of
// Coach Mike's 10 ProForm checkpoints is graded against his reference and scored
// 0-100, and the overall technique score is the weighted average (lib/checks.ts) of the checks that could
// be graded. Text-only analyses (no video) are unscored (score null).

const ERROR_MESSAGES: Record<string, string> = {
  rate_limited: 'Service is busy — please try again in a moment.',
  upstream_error: 'Analysis failed. Please try again.',
  invalid_json: 'AI returned an unexpected response — please try again.',
}

/**
 * Saves the voting review (borderline checks) to analysis_reviews, which only the
 * server can read (RLS on, no policies). Returns the row id, or null if it couldn't
 * be saved (e.g. table not migrated yet); the review is in the Vercel logs either way.
 */
async function saveReview(review: AnalysisReview, ctx: { userId: string | null; kickType: unknown; views: unknown }): Promise<string | null> {
  const id = crypto.randomUUID()
  try {
    const { error } = await sbService().from('analysis_reviews').insert({
      id, user_id: ctx.userId, kick_type: typeof ctx.kickType === 'string' ? ctx.kickType : null,
      views: Array.isArray(ctx.views) ? ctx.views : null, runs: review.runs, borderline: review.borderline,
    })
    if (!error) return id
    console.error(JSON.stringify({ event: 'analysis_review_save_failed', error }))
  } catch (err) {
    console.error(JSON.stringify({ event: 'analysis_review_save_failed', error: String(err) }))
  }
  return null
}

async function toResponse(result: AIResult<any>, videoAnalyzed: boolean, ctx: { userId: string; kickType: unknown; used: number }) {
  if (!result.ok) {
    // Failed analyses are never counted.
    return NextResponse.json({ error: ERROR_MESSAGES[result.errorCode], errorCode: result.errorCode }, { status: 500 })
  }
  const { review, ...analysis } = result.value
  if (videoAnalyzed) analysis.videoAnalyzed = true
  // The review is for Coach Mike only: it never goes to the kicker's browser. The kick
  // saved from the browser carries just reviewId, which links it to analysis_reviews.
  if (review) {
    const reviewId = await saveReview(review, { ...ctx, views: analysis.views })
    if (reviewId) analysis.reviewId = reviewId
  }
  // Only successful analyses count. The new count goes in a header, not the analysis
  // (the analysis is saved with the kick as-is).
  const newUsed = await countAnalysis(ctx.userId, ctx.used)
  const headers: Record<string, string> = newUsed === null ? {} : { 'X-Analyses-Used': String(newUsed) }
  return NextResponse.json(analysis, { headers })
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    // Technique only: the kick type, the marked frames, tee height and pose points.
    const { kickType, phasedFrames, teeHeightIn, pose, approachSteps } = await req.json()

    const apiKey = process.env.ANTHROPIC_API_KEY as string
    if (!apiKey) {
      console.error(JSON.stringify({ event: 'config_error', route: 'analyze', error: 'ANTHROPIC_API_KEY is not set' }))
      return NextResponse.json({ error: 'Missing API key' }, { status: 500 })
    }

    const check = await checkPlanAndLimit(req)
    if (!check.ok) {
      return check.status === 401
        ? NextResponse.json({ error: 'sign_in_required' }, { status: 401 })
        : NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
    }
    const { plan, limitExceeded, userId, userEmail, used } = check

    const isPaid = hasVideoAnalysis(plan)
    const hasPhaseFrames = Array.isArray(phasedFrames) && phasedFrames.length > 0
    // Each frame carries the view ("Filmed from") of its clip: the only source of camera-view information.
    const views = hasPhaseFrames ? Array.from(new Set(phasedFrames.map((f: any) => cleanView(f?.view)))) : []
    // Free plan with frames: the one video analysis, if it's still unused (claimed below).
    const trialCandidate = !isPaid && FREE_VIDEO_TRIAL && hasPhaseFrames && !views.includes(null)
    const codePath = limitExceeded ? 'BLOCKED_LIMIT'
      : isPaid && hasPhaseFrames ? 'vision_checks'
      : trialCandidate ? 'free_video_trial'
      : 'text_only'

    console.log(JSON.stringify({
      event: 'analyze',
      email: userEmail,
      userId,
      plan,
      isPaid,
      codePath,
      kickType,
      phasedFrameCount: hasPhaseFrames ? phasedFrames.length : 0,
      views,
      limitExceeded,
    }))

    if (limitExceeded) return NextResponse.json({ error: 'limit_reached' }, { status: 402 })

    if (isPaid && hasPhaseFrames && views.includes(null)) {
      return NextResponse.json({ error: 'Choose where each clip was filmed from (Side or Back) and try again.', errorCode: 'camera_view_required' }, { status: 400 })
    }

    // Repeat protection: an identical request gets the earlier result (no new AI call, not
    // counted again); a second request while one is running is refused.
    const fingerprint = requestFingerprint(userId, { kickType, phasedFrames, teeHeightIn, pose, approachSteps })
    const repeat = recentResult(fingerprint)
    if (repeat) {
      console.log(JSON.stringify({ event: 'analyze_repeat_served', userId }))
      return NextResponse.json(repeat.body, { headers: repeat.headers })
    }
    if (!startAnalysis(userId)) {
      console.log(JSON.stringify({ event: 'analyze_already_running', userId }))
      return NextResponse.json({ error: 'already_analyzing' }, { status: 409 })
    }
    const runAnalysis = async (): Promise<NextResponse> => {
      const inputs: CheckInputs = { ...(await profileInputs(userId)), teeHeightIn: cleanTeeHeight(teeHeightIn), approachSteps: cleanApproachSteps(approachSteps) }
      // Javelin: measured from the pose points the browser found on the side-view Contact frame.
      const hasSideContact = hasPhaseFrames && phasedFrames.some((f: any) => f?.phase === 'Contact' && cleanView(f?.view) === 'side')
      if (hasSideContact) inputs.javelin = javelinFromBody(pose, inputs.kickingFoot)
      // Plant skip: measured from the side Contact and Plant Skip frames, only with a still camera.
      const sideSkip = hasPhaseFrames && phasedFrames.find((f: any) => f?.phase === 'Plant Skip' && cleanView(f?.view) === 'side')
      if (hasSideContact && sideSkip && sideSkip.cameraMoved !== true) inputs.plantSkip = skipFromBody(pose, inputs)
      let trial = false
      let trialAlreadyUsed = false
      if (trialCandidate) {
        const claim = await claimFreeVideo(userId, kickType)
        trial = claim === 'claimed'
        trialAlreadyUsed = claim === 'used'
        console.log(JSON.stringify({ event: 'free_video_trial', userId, claim }))
      }
      if ((isPaid || trial) && hasPhaseFrames) {
        let r: Awaited<ReturnType<typeof visionAnalysisWithPhases>>
        try {
          r = await visionAnalysisWithPhases(kickType, phasedFrames, apiKey, inputs)
        } catch (err) {
          if (trial) await releaseFreeVideo(userId)
          throw err
        }
        if (r && r.ok) {
          const res = await toResponse(r, true, { userId, kickType, used })
          if (trial) res.headers.set('X-Free-Video-Used', '1')
          return res
        }
        if (trial) await releaseFreeVideo(userId)
        if (r) return toResponse(r, true, { userId, kickType, used })
      }
      // No usable frames (or free plan without the trial): text-only analysis
      const textRes = await toResponse(await textOnlyAnalysis(kickType, apiKey, inputs), false, { userId, kickType, used })
      // The trial was already used (e.g. in another tab): tell the page, so it shows the upgrade message.
      if (trialAlreadyUsed) textRes.headers.set('X-Free-Video-Used', '1')
      return textRes
    }
    try {
      const res = await runAnalysis()
      if (res.status === 200) {
        const headers: Record<string, string> = {}
        const used = res.headers.get('X-Analyses-Used')
        if (used) headers['X-Analyses-Used'] = used
        rememberResult(fingerprint, await res.clone().json(), headers)
      }
      return res
    } finally {
      finishAnalysis(userId)
    }
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'analyze_unhandled_error', error: err?.message, stack: err?.stack?.slice(0, 1000) }))
    return NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
  }
}
