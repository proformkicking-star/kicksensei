// Kick analysis prompts, output schemas and validation for /api/analyze.
// The Claude call itself lives in ./claudeJson.
//
// Output format (version 3, scoring version 2): Coach Mike's 10 ProForm checkpoints (lib/checks.ts,
// lib/ai/techniqueReference.ts), in kick order. Each check gets a grade (Correct /
// Needs work), a 0-100 score for the overall score and charts, one sentence on
// what the frame shows compared with Mike's reference, and one fix, or is marked
// "Can't grade from this footage".
//
// Hard rules enforced here in code (not left to the model):
// - Views: a check is only graded from its assigned views (side / back), using
//   the frame of its moment. The views come only from the kicker's "Filmed from"
//   choice on each clip.
// - Hedging: if the model's text is uncertain ("hard to tell", "may", "looks
//   like"...), the check can't be graded.
// - Lateral plant foot location: the grade comes from Mike's 38% bands, worked
//   out here from the kicker's leg length and the model's estimate of the gap.
// - Top Fix: the earliest check that is gradable and needs work, or none.
// - Technique score: weighted average of the graded checks (lib/checks.ts CHECK_WEIGHTS).
// - Frame tips are built here from the checks, so they follow the same rules.
import type Anthropic from '@anthropic-ai/sdk'
import { KICKING_SYSTEM_PROMPT } from './knowledgeBase'
import { callClaudeJSON, nonEmptyString, type AIResult } from './claudeJson'
import { REFERENCE_IMAGES } from './referenceImages'
import { gradeJavelin, gradePlantSkip, javelinFaultText, plantSkipFaultText, type JavelinGrade, type JavelinMeasure, type SkipGrade, type SkipMeasure } from '@/lib/pose'
import {
  CHECKS, CHECK_KEYS, VIEWS, VIEW_LABEL, VIEW_PHRASE, VIEW_PARTS, CANT_GRADE_TEXT, NO_VIDEO_TEXT,
  checkName, depthTarget, lateralBand, lateralBands, weightedTechniqueScore, SCORING_VERSION, TWO_STEP_NOTE, NOT_APPLICABLE_NOTES,
  type AnalysisReview, type AnalysisV3, type BorderlineCheck, type CheckInputs, type CheckKey, type CheckResult, type FrameTip, type Grade, type Moment, type View,
} from '@/lib/checks'

// Models.
// Text-only (free tier / no video).
export const TEXT_MODEL = 'claude-haiku-4-5-20251001'
// Vision (paid): Claude Haiku 5.5 with thinking off. Estimated ~1-2 cents per video analysis (3 runs, 2026-12-25 estimate).
export const VISION_MODEL = 'claude-haiku-5-5'
const VISION_EXTRA = { thinking: { type: 'disabled' } }

// Output budgets: 10 checks x 4 short fields is ~1.7k tokens.
const MAX_TOKENS = { text: 4096, vision: 6000 }

// Safety limits on what the client can send us: up to 2 clips x 7 moments.
const MAX_FRAMES = 14
const MAX_FRAME_BASE64_CHARS = 2_000_000 // ~1.5 MB per frame; a 1024px JPEG @80% is ~100-250 KB
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
type ImageType = (typeof IMAGE_TYPES)[number]

/** Optional per-call model settings (used for testing alternatives). */
export type ModelConfig = { model?: string; extra?: Record<string, unknown>; maxTokens?: number; runs?: number }

/** Video analyses run this many times in parallel and are combined by vote (grades) and median (scores, measurements). */
export const VOTE_RUNS = 3

const visionModel = (cfg: ModelConfig): { model: string; extra?: Record<string, unknown> } =>
  cfg.model ? { model: cfg.model, extra: cfg.extra } : { model: VISION_MODEL, extra: VISION_EXTRA }

// ─── JSON schemas (enforced by the API via output_config.format) ─────────────
// The API limits how large a schema's compiled grammar can be, so checks are a
// list of one item shape and fixed values (keys, grades) are plain strings.
// Order, completeness and allowed values are all checked in code.
const str = { type: 'string' }
const VIDEO_SCHEMA = {
  type: 'object',
  properties: {
    checks: {
      type: 'array',
      items: {
        type: 'object',
        properties: { key: str, gradable: { type: 'boolean' }, grade: str, score: { type: 'integer' }, seen: str, fix: str, measure: { type: 'number' } },
        required: ['key', 'gradable', 'grade', 'score', 'seen', 'fix', 'measure'],
        additionalProperties: false,
      },
    },
    topFixKey: str,
    topFixDetail: str,
  },
  required: ['checks', 'topFixKey', 'topFixDetail'],
  additionalProperties: false,
}
const TEXT_SCHEMA = {
  type: 'object',
  properties: {
    checks: {
      type: 'object',
      properties: Object.fromEntries(CHECK_KEYS.map(k => [k, { type: 'object', properties: { check: str }, required: ['check'], additionalProperties: false }])),
      required: [...CHECK_KEYS],
      additionalProperties: false,
    },
    priorityKey: str,
    priorityDetail: str,
  },
  required: ['checks', 'priorityKey', 'priorityDetail'],
  additionalProperties: false,
}

// ─── Text rules ───────────────────────────────────────────────────────────────
// Uncertain wording. A check described this way can't be graded.
const HEDGE = /\b(hard to \w+|difficult to \w+|unclear|uncertain|not (entirely |fully )?(clear|sure|certain)(ly)?|can(not|'t) (be )?((clearly|fully|reliably|properly) )?(see|seen|tell|told|confirm|confirmed|judge|judged|read|determined?)|could(n't| not) (be )?((clearly|fully) )?(see|seen|tell|confirm|confirmed|judge|judged|read)|unable to|clearer (read|view|look|angle|image)|looks? to be|looks like|obscured|out of frame|part(ly|ially) hidden|not (fully )?visible|may|might|possibl[ey]|perhaps|probably|likely|seem(s|ingly)?|appears?|apparently)\b/i
export const isHedged = (...texts: string[]) => texts.some(t => HEDGE.test(t))

// Skip Direction text that says the foot went straight forward (and doesn't describe a sideways skip).
const SKIP_STRAIGHT = /\bstraight\s+(forward|ahead|downfield)\b|\b(forward|ahead|downfield)\s+in\s+a\s+straight\s+line\b/i
const SKIP_SIDEWAYS = /\b(lateral(ly)?|sideways|across|to the (left|right)|off to the side|veers?|drifts?)\b/i
export const skippedStraight = (seen: string, grade?: unknown) =>
  SKIP_STRAIGHT.test(seen) && (/^correct$/i.test(String(grade ?? '').trim()) || !SKIP_SIDEWAYS.test(seen))
const HEDGE_WORDS = '"hard to tell", "unclear", "may", "might", "possibly", "possible", "probably", "likely", "seems", "seemingly", "appears", "looks like", "looks to be" or "needs a clearer view"'

// Mike: never cue "finish to your shoulder". Sentences that do are removed from fixes.
const SHOULDER_CUE = /\b(finish|swing|kick|bring|take)\b[^.]*\b(to|toward|towards|over|past) (your|the) (left |right |opposite )?shoulder/i
export const dropShoulderCue = (text: string) =>
  text.split(/(?<=[.!?])\s+/).filter(s => !SHOULDER_CUE.test(s)).join(' ').trim()

const sentence = (t: string) => { const c = t.charAt(0).toUpperCase() + t.slice(1); return /[.!?]$/.test(c) ? c : `${c}.` }
const joinNames = (xs: string[]) => xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
const clampScore = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v))))
const viewsText = (views: readonly View[]) => views.map(v => VIEW_LABEL[v].toUpperCase()).join(' + ')
const filmPhrase = (v: View) => v === 'back' ? 'from behind (back view)' : 'from the side'

// ─── Frames ───────────────────────────────────────────────────────────────────
export type PhasedFrame = { phase: string; view: View; timestampSec: number; frameDataUrl: string; cameraMoved?: boolean }
/** cameraMoved: the browser found the camera moved between Contact and this Plant Skip frame. */
type FrameInfo = { moment: Moment; view: View; cameraMoved?: boolean }

/** Plant Skip can only be judged against a still background. */
const SKIP_CAMERA_TIP = 'The camera moved during the follow-through, so the skip can\'t be judged: keep the camera still through the follow-through'
const SKIP_NOT_SEEN_TIP = 'No forward skip was visible: mark the frame where your plant foot lands after the skip, and keep the camera still through the follow-through'
const SKIP_BLURRY_TIP = 'Too blurry to measure the plant foot skip: film in slow motion or brighter light, with the camera still and your feet in view'
const SKIP_NO_BODY_TIP = "Couldn't find your body in the Contact or Plant Skip frame to measure the skip: film closer, with your whole body in view"
const SKIP_DEVICE_TIP = "Couldn't measure the skip on this device: try again in an up-to-date browser"
const SKIP_ANGLE_TIP = "The camera wasn't square to the side, so the skip distance can't be measured: film from the side at a right angle to the kick, with the camera still"
const SKIP_DIRECTION_NOT_SEEN_TIP = 'The plant foot landing wasn\'t clear from behind: mark the frame where your plant foot lands after the skip in your back-view clip, and keep the camera still'
/** Plant Skip notes that are filming tips in their own right. */
const SKIP_TIPS = [SKIP_CAMERA_TIP, SKIP_NOT_SEEN_TIP, SKIP_DIRECTION_NOT_SEEN_TIP, SKIP_BLURRY_TIP, SKIP_NO_BODY_TIP, SKIP_DEVICE_TIP, SKIP_ANGLE_TIP]

/**
 * Coach Mike's annotated reference photos, each labeled with its name from the technique
 * reference. Identical on every call and cached after the last photo, so after the first
 * analysis in a cache window they cost cache-read price only.
 */
function referenceBlocks(): Anthropic.ContentBlockParam[] {
  const blocks: Anthropic.ContentBlockParam[] = [{ type: 'text', text: "Coach Mike's annotated reference photos (correct technique). Each is labeled with its file name from the technique reference." }]
  REFERENCE_IMAGES.forEach((ref, i) => {
    blocks.push({ type: 'text', text: `Reference: ${ref.name}.jpg (${checkName(ref.check)}, ${VIEW_LABEL[ref.view].toUpperCase()} view)` })
    blocks.push({
      type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: ref.data },
      ...(i === REFERENCE_IMAGES.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
    })
  })
  return blocks
}

export function imageBlockFromDataUrl(dataUrl: unknown): Anthropic.ImageBlockParam | null {
  if (typeof dataUrl !== 'string') return null
  const m = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/)
  if (!m) return null
  const mediaType = (m[1] === 'image/jpg' ? 'image/jpeg' : m[1]) as ImageType
  if (!IMAGE_TYPES.includes(mediaType) || m[2].length > MAX_FRAME_BASE64_CHARS) return null
  return { type: 'image', source: { type: 'base64', media_type: mediaType, data: m[2] } }
}

export const cleanView = (v: unknown): View | null => (VIEWS as readonly unknown[]).includes(v) ? (v as View) : null

/** Views of a check that the kicker actually supplied a frame for (its moment, in that view). */
const isSkipKey = (key: string) => key === 'skipDistance' || key === 'skipDirection'
const viewsFor = (key: CheckKey, frames: FrameInfo[]): View[] => {
  const def = CHECKS.find(c => c.key === key)!
  return (def.views as readonly View[]).filter(v => frames.some(f => f.moment === def.moment && f.view === v && !(isSkipKey(key) && f.cameraMoved)))
}

// ─── Prompt ───────────────────────────────────────────────────────────────────
function inputsText(inputs: CheckInputs): string {
  const foot = inputs.kickingFoot === 'left'
    ? 'Left-footed kicker: mirror every left/right in the technique reference. The right foot is the plant foot. The target line is 12 o\'clock; the kicking leg swings through the inside panel toward about 11 o\'clock, in the same general direction as the approach. The plant foot skips straight downfield, roughly parallel to the target line, and generally stays to the right of it.'
    : `Right-footed kicker${inputs.kickingFoot ? '' : ' (assumed; not given)'}: the left foot is the plant foot.`
  let lateral: string
  if (inputs.legLengthIn) {
    const b = lateralBands(inputs.legLengthIn)
    lateral = `Leg length ${inputs.legLengthIn} in. (floor to waistline). Lateral plant foot location target: ${b.target} in. Correct ${b.correct[0]}–${b.correct[1]} in.; close ${b.close[0]}–${b.correct[0]} or ${b.correct[1]}–${b.close[1]} in.; miss under ${b.close[0]} or over ${b.close[1]} in. Too close is the worse miss.`
  } else {
    lateral = 'Leg length not given: judge lateral plant foot location against Mike\'s reference by eye and say the exact target needs a leg length.'
  }
  const approach = inputs.approachSteps === 2
    ? '\n2-step approach: the kicker has no first step (touch step, then plant). Set the firstStep check gradable false.'
    : '\n3-step approach: first step, touch step, then plant.'
  return `${foot}${approach}\n${lateral}\nPlant foot depth target: ${depthTarget(inputs.teeHeightIn)}.${javelinText(inputs.javelin)}${skipText(inputs.plantSkip)}`
}

const skipMove = (m: Extract<SkipMeasure, { ok: true }>) => m.skipIn >= 0
  ? `the plant foot travelled ${Math.round(m.skipIn)} in. forward` : `the plant foot moved ${Math.round(-m.skipIn)} in. backward`

/** What the AI is told about the measured plant skip (it must not estimate it itself). */
function skipText(m: SkipMeasure | undefined): string {
  if (!m) return ''
  if (!m.ok) return '\nPlant Foot Skip Distance: could not be measured from the side. Set the skipDistance check gradable false.'
  const g = gradePlantSkip(m)
  const amount = m.legLengthAssumed ? (m.skipIn >= 3 ? 'the plant foot moved forward' : 'the plant foot did not move forward') : skipMove(m)
  return `\nPlant Foot Skip Distance is MEASURED by pose estimation from the side between the Contact and Plant Skip frames (camera still): ${amount}. The skipDistance grade is ${g.grade}: ${plantSkipFaultText(g)}. Use this measurement and grade; do not estimate the distance yourself.${m.legLengthAssumed ? ' The leg length was not given, so do not state the distance in inches.' : ''} Write the skipDistance "seen" and "fix" to match.`
}

function skipNote(m: SkipMeasure | undefined): string {
  if (m && !m.ok && m.reason === 'low_confidence') return SKIP_BLURRY_TIP
  if (m && !m.ok && m.reason === 'no_person') return SKIP_NO_BODY_TIP
  if (m && !m.ok && m.reason === 'not_side_on') return SKIP_ANGLE_TIP
  return SKIP_DEVICE_TIP
}

function skipFallback(m: Extract<SkipMeasure, { ok: true }>, g: SkipGrade): { seen: string; fix: string } {
  return {
    seen: m.legLengthAssumed
      ? `From the side, between contact and the Plant Skip frame: ${plantSkipFaultText(g)}.`
      : `From the side, ${skipMove(m)} between contact and the Plant Skip frame: ${plantSkipFaultText(g)}.`,
    fix: g.fault === null ? 'Keep carrying your momentum through the ball and let the skip happen on its own.'
      : 'Keep your forward momentum going through the ball with your javelin, and let the follow-through lift the plant foot so momentum carries it downfield. The skip is a result: never force it.',
  }
}

/** What the AI is told about the measured javelin (it must not estimate the angle itself). */
function javelinText(j: JavelinMeasure | undefined): string {
  if (!j) return ''
  if (!j.ok) return '\nJavelin: could not be measured from the contact frame. Set the javelin check gradable false.'
  const g = gradeJavelin(j)
  return `\nJavelin is MEASURED by pose estimation on the side-view contact frame, from the kicking-side shoulder through the hip to the plant knee: lean ${Math.round(j.leanDeg)}° off vertical (${j.leaningBack ? 'leaning back' : 'leaning FORWARD, over the ball'}), hip bend ${Math.round(j.hipBendDeg)}° (180° is a perfectly straight shaft; Mike's references are about 178°). The javelin grade is ${g.grade}: ${javelinFaultText(g)}. Use these numbers and this grade; do not estimate the angle yourself. Write the javelin "seen" and "fix" to match them.`
}

/** Why the javelin couldn't be graded, as a filming tip. */
function javelinNote(j: JavelinMeasure | undefined): string {
  if (j && !j.ok && j.reason === 'low_confidence') return 'Too blurry to measure the javelin: film in slow motion or brighter light, with the camera still'
  if (j && !j.ok && j.reason === 'not_side_on') return "The camera wasn't square to the side, so the javelin angle can't be measured: film from the side at a right angle to the kick"
  if (j && !j.ok && j.reason === 'no_person') return "Couldn't find your body in the Contact frame to measure the javelin: film closer, with your whole body in view"
  return "Couldn't measure the javelin on this device: try again in an up-to-date browser"
}

/** Fallback wording when the AI's own javelin text can't be used. */
function javelinFallback(j: Extract<JavelinMeasure, { ok: true }>, g: JavelinGrade): { seen: string; fix: string } {
  const seen = `From the side at contact, your shoulder-to-plant-knee line measures ${Math.round(j.leanDeg)}° off vertical with a ${Math.round(j.hipBendDeg)}° bend at the hip: ${javelinFaultText(g)}.`
  const fix = g.fault === null ? 'Keep this straight javelin through contact.'
    : g.fault === 'bent' ? 'Keep the shaft rigid: no fold at the waist, so shoulder, hip and plant knee stay in one straight line.'
    : g.fault === 'forward' ? 'Get your head and chest back behind the ball at contact and lean into the javelin.'
    : g.fault === 'over' || g.fault === 'close-over' ? 'Lean back a little less: keep the shaft at about 37° with your head just behind the ball.'
    : 'Lean back into the javelin at contact: shoulder, hip and plant knee in one straight line, head behind the ball.'
  return { seen, fix }
}

function checkListText(frames: FrameInfo[], kickType: string, twoStep = false): string {
  return CHECKS.map((c, i) => {
    const have = viewsFor(c.key, frames)
    const avail = kickType === 'Punt' && (c.key === 'plantDepth' || c.key === 'lateralPlant')
      ? 'not graded for punts: set gradable false'
      : twoStep && c.key === 'firstStep' ? 'not graded for a 2-step approach: set gradable false'
      : have.length === 0 ? 'no usable frame here: set gradable false'
      : have.length < c.views.length ? `only the ${VIEW_LABEL[have[0]].toUpperCase()} view is available: grade only what it shows (${VIEW_PARTS[c.key]?.[have[0]] ?? ''})`
      : `available: ${viewsText(have)}`
    return `${i + 1}. ${c.name} (key "${c.key}"): graded from the "${c.moment}" frame, views ${viewsText(c.views)}. Here: ${avail}.`
  }).join('\n')
}

function checkRules(frames: FrameInfo[], inputs: CheckInputs, kickType: string): string {
  return `${inputsText(inputs)}

Return "checks": exactly these 10 checkpoints from Coach Mike's technique reference, one item each, in this order, with "key" as given:
${checkListText(frames, kickType, inputs.approachSteps === 2)}

HARD RULE — can't grade: set "gradable": false ("grade" "", score 0, "seen" and "fix" "", measure 0) when the check's view or frame is not available (see above), the frame is blurry, or the body part is blocked or out of frame. Never grade a check from a view it isn't assigned. Text containing words like ${HEDGE_WORDS} is discarded, so either state what you see as plain fact or set gradable false. Never guess.

For each gradable check:
- "grade": "Correct" or "Needs work".
- "score": 0-100 against Mike's reference: 90-100 matches the reference; 80-89 correct with a small detail to tidy; 60-79 needs work; under 60 a clear miss. Correct means 80 or more.
- "seen": one sentence, written to the athlete, on what their frame shows compared with Mike's reference. Say "from the side" or "from behind", never "the SIDE frame" or "the BACK frame".
- "fix": one fix in Mike's language (tall body, javelin, plant foot depth, lateral plant foot location, follow through, plant foot skip). If correct, a short cue to keep it.
- "measure": lateralPlant: your estimate of the gap in inches from the inside edge of the plant foot to where the ball sits on the ground or tee (a football is about 11 in. long and about 6.7 in. across the middle; use it as the size reference). javelin: 0 (it is measured separately). skipDistance: 0 (it is measured separately). Every other check, or when you cannot estimate: 0.

Feedback is 100% about form. Never mention yards, field goal distance, made/missed or hang time, and never suggest changing technique based on distance. Never tell a kicker to adjust swing, speed or effort for a shorter or longer kick.
Rules from the technique reference and the ProForm Method: don't grade approach speed, leg speed or arm position (mention the arms only if they clearly throw the kicker off balance). A forward plant foot at contact is never a mistake. Bending at the waist is a mistake in every phase. Judge each checkpoint as part of one coordinated motion where the frames support it. Describe only what the frames show; if you name a likely cause you cannot see directly (for example interrupted momentum), say it is the likely cause. Never score the outcome (accuracy, made or missed, distance, ball flight).
Touch step ball check (back view only): in the BACK Touch Step frame, note whether the ball is visible right next to the kicking leg (straight approach), hidden behind the body (stepped in) or separated by a clear gap (drifted out, to the left for a right-footer), as described in the technique reference. Put it in the touchStep "seen" (and the "fix" when the approach wasn't straight). It never changes the touchStep grade or score. If the ball isn't in the frame, say nothing about it.
Backswing: judge it in context (forward momentum, body movement, timing, coordination, continuing through the ball). Excessive backswing interferes with the body and the forward swing. No numerical limits.
Follow Through: judge its overall quality, not height alone: the kicking leg continues through the ball, through the inside panel toward about 1 o'clock (right-footed; 11 o'clock left-footed), in the same general direction as the approach, with a tall torso. From behind, a swing that wraps across the body (to the left for a right-footer) is "Needs work". Swing direction is a swing cue, not aiming: never tell the kicker to aim or steer, and never cue redirecting the leg toward the target line. Never cue finishing to a shoulder.
Plant Foot Skip Direction (back view only): compare where the plant foot is in the BACK Contact frame with where it lands in the BACK Plant Skip frame. Use Mike's 09_plant_skip_back reference: the line from the original plant spot to the landing spot shows the direction. From behind, a foot that skips straight forward lands in about the same left-right position, only farther downfield, so it barely moves sideways on screen. That is the normal, correct result: grade it Correct. Grade it 'Needs work' only when the foot clearly lands to the side of where it planted (to the left for a right-footed kicker; to the right for a left-footed kicker). Set gradable false only if the plant foot is hidden, out of frame, still on its spot, or the camera moved.
Plant Foot Skip Distance (side view only): how far the plant foot travels forward from its planted spot to where it lands. It is a natural result of the coordinated kick, never something to force. Do not confuse it with foot height, body travel, sideways movement or leg swing. If the plant foot is still on its spot, still in the air, or the background has shifted because the camera moved, set skipDistance gradable false; never estimate a skip you cannot see.
Distance and direction are judged separately: a good distance does not mean a good direction, or the other way round. Do not double-penalize several symptoms of one root cause: grade each checkpoint on what it shows, and put the root cause in the Top Fix. A short skip usually traces back to interrupted momentum, the javelin, an excessive backswing, an inefficient forward swing, body-leg coordination or the follow through: name one only when the frames show it.

Top fix: "topFixKey" = the EARLIEST check in the order above that is gradable and graded "Needs work"; "none" if there is none. (So Follow Through and the two skip checkpoints are the Top Fix only when no earlier checkpoint needs work. When the skip goes sideways and a swing across the body is visible from behind, Follow Through is "Needs work" and is the Top Fix, with the swing direction cue.) "topFixDetail": 2-3 sentences: what is wrong compared with Mike's reference, why it matters, and one cue.`
}

// ─── Rules applied to the model output ───────────────────────────────────────
const cantGrade = (key: CheckKey, note: string): CheckResult =>
  ({ key, name: checkName(key), gradable: false, grade: null, score: null, seen: CANT_GRADE_TEXT, fix: '', note })

function missingNote(key: CheckKey, frames: FrameInfo[]): string {
  const def = CHECKS.find(c => c.key === key)!
  const filmed = (def.views as readonly View[]).filter(v => frames.some(f => f.view === v))
  if (!filmed.length) return def.views.length > 1 ? 'Needs a side or back view' : `Needs a view ${VIEW_PHRASE[def.views[0]]}`
  if (isSkipKey(key) && frames.some(f => f.moment === def.moment && f.cameraMoved)) return SKIP_CAMERA_TIP
  return `Mark the ${def.moment} frame in your ${VIEW_LABEL[filmed[0]].toLowerCase()} clip`
}

const LATERAL_LABEL: Record<ReturnType<typeof lateralBand>, string> = {
  'correct': 'correct', 'close-short': 'close: slightly close, fine-tune wider', 'close-wide': 'close: slightly wide, fine-tune',
  'too-close': 'too close', 'too-wide': 'too wide',
}

function buildChecks(list: unknown, frames: FrameInfo[], inputs: CheckInputs, kickType: string): CheckResult[] | string {
  if (!Array.isArray(list) || list.length === 0) return 'missing checks'
  const byKey = new Map<string, any>()
  for (const item of list) if (item && typeof item.key === 'string' && !byKey.has(item.key)) byKey.set(item.key, item)
  if (byKey.size < Math.ceil(CHECKS.length / 2)) return `only ${byKey.size} checks returned`

  return CHECKS.map((def): CheckResult => {
    const key = def.key as CheckKey
    if (kickType === 'Punt' && (key === 'plantDepth' || key === 'lateralPlant')) return cantGrade(key, 'Not graded for punts')
    if (inputs.approachSteps === 2 && key === 'firstStep') return cantGrade(key, TWO_STEP_NOTE)
    const have = viewsFor(key, frames)
    if (!have.length) return cantGrade(key, missingNote(key, frames))
    const m = byKey.get(key)
    const seen = typeof m?.seen === 'string' ? m.seen.trim() : ''
    const fix = typeof m?.fix === 'string' ? dropShoulderCue(m.fix.trim()) : ''
    if (key === 'javelin') {
      // Graded from the pose measurement only, never from the AI's estimate.
      const j = inputs.javelin
      if (!j || !j.ok) return cantGrade(key, javelinNote(j))
      const g = gradeJavelin(j)
      const usable = m?.gradable === true && seen && !isHedged(seen, fix)
      const text = usable ? { seen, fix: fix || javelinFallback(j, g).fix } : javelinFallback(j, g)
      return finishCheck(key, { grade: g.grade, score: g.score, ...text }, j.leanDeg, inputs, have)
    }
    if (key === 'skipDistance' && inputs.plantSkip && have.includes('side')) {
      // Measured by pose from the side (camera still): never the AI's estimate.
      const sk = inputs.plantSkip
      if (!sk.ok) return cantGrade(key, skipNote(sk))
      const g = gradePlantSkip(sk)
      // "Seen" states the measurement itself; the AI's fix is kept when it's usable.
      const fb = skipFallback(sk, g)
      const usable = m?.gradable === true && fix && !isHedged(seen, fix)
      return finishCheck(key, { grade: g.grade, score: g.score, seen: fb.seen, fix: usable ? fix : fb.fix }, sk.skipIn, inputs, have)
    }
    if (!m) return cantGrade(key, 'Not graded in this analysis')
    // Skip Direction: "appears to skip straight ahead" still means straight ahead, so it counts as Correct.
    if (key === 'skipDirection' && m.gradable === true && seen && isHedged(seen, fix) && skippedStraight(seen, m.grade)) {
      const score = Number.isFinite(Number(m.score)) ? clampScore(m.score) : 85
      return finishCheck(key, {
        grade: 'Correct', score,
        seen: 'From behind, your plant foot skips straight forward after contact, like Mike\'s reference.',
        fix: isHedged(fix) || !fix ? 'Keep your momentum carrying through the ball so the plant foot skips straight forward.' : fix,
      }, undefined, inputs, have)
    }
    if (m.gradable !== true || !seen || !Number.isFinite(Number(m.score)) || isHedged(seen, fix)) {
      return cantGrade(key, key === 'skipDistance' ? SKIP_NOT_SEEN_TIP : key === 'skipDirection' ? SKIP_DIRECTION_NOT_SEEN_TIP : 'Not clear enough in these frames')
    }
    const grade: Grade = /correct/i.test(String(m.grade)) ? 'Correct' : 'Needs work'
    const measure = Number(m.measure)
    return finishCheck(key, { grade, score: clampScore(m.score), seen, fix }, Number.isFinite(measure) && measure > 0 ? measure : undefined, inputs, have)
  })
}

/**
 * Turns a grade, score and optional measurement into the final check: measurement text,
 * Mike's lateral bands (which decide that grade), grade/score consistency and view notes.
 * Used for each run and again for the voted result.
 */
function finishCheck(
  key: CheckKey, base: { grade: Grade; score: number; seen: string; fix: string },
  measure: number | undefined, inputs: CheckInputs, have: View[],
): CheckResult {
  const def = CHECKS.find(c => c.key === key)!
  let { grade, score } = base
  const res: CheckResult = { key, name: def.name, gradable: true, grade, score, seen: base.seen, fix: base.fix }

  if (key === 'lateralPlant' && measure !== undefined) {
    const gap = Math.round(measure * 10) / 10
    res.measureValue = gap
    if (inputs.legLengthIn) {
      // Mike's bands decide the grade; the model only estimates the gap.
      const band = lateralBand(gap, inputs.legLengthIn)
      const target = lateralBands(inputs.legLengthIn).target
      res.measure = `Gap about ${gap} in. vs your ${target} in. target (${LATERAL_LABEL[band]})`
      grade = band === 'correct' ? 'Correct' : 'Needs work'
      score = band === 'correct' ? Math.max(score, 85)
        : band.startsWith('close') ? Math.min(Math.max(score, 65), 79)
        : band === 'too-close' ? Math.min(score, 55) : Math.min(score, 64)
    } else {
      res.measure = `Gap about ${gap} in. Add your leg length in your profile for your exact target.`
    }
  }
  if (key === 'javelin' && inputs.javelin?.ok) {
    // Measured by pose: the bands decide the grade (also for the voted result).
    const g = gradeJavelin(inputs.javelin)
    grade = g.grade
    score = g.score
    res.measure = g.measure
    res.measureValue = Math.round(inputs.javelin.leanDeg)
  }
  if (key === 'skipDistance' && inputs.plantSkip?.ok && have.includes('side')) {
    // Measured by pose: the bands decide the grade (also for the voted result).
    const g = gradePlantSkip(inputs.plantSkip)
    grade = g.grade
    score = g.score
    res.measure = g.measure
    res.measureValue = Math.round(inputs.plantSkip.skipIn)
  }
  if (key === 'plantDepth') res.note = `Target: ${depthTarget(inputs.teeHeightIn)}`

  // Keep grade and score consistent: Correct is 80+, Needs work is under 80.
  res.grade = grade
  res.score = grade === 'Correct' ? Math.max(score, 80) : Math.min(score, 79)

  if (have.length < def.views.length) {
    const other = (def.views as readonly View[]).find(v => !have.includes(v))!
    res.note = `Graded from the ${VIEW_LABEL[have[0]].toLowerCase()} view only: a ${VIEW_LABEL[other].toLowerCase()} view also shows ${VIEW_PARTS[key]?.[other] ?? 'more'}.`
  }
  return res
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}
const runLabel = (c: CheckResult) => c.gradable ? `${c.grade} ${c.score}` : "Can't grade"

/**
 * Combines one check across the runs. Gradable only if most runs could grade it; then the
 * majority grade wins (a tie goes by the median score), the score and measurement are
 * medians, and the wording comes from the run that agrees with the result and sits
 * closest to the median score.
 */
function voteCheck(key: CheckKey, runs: CheckResult[], inputs: CheckInputs, have: View[]): { check: CheckResult; borderline?: BorderlineCheck } {
  const name = checkName(key)
  const graded = runs.filter(r => r.gradable && r.grade && r.score !== null)
  const measures = graded.map(r => r.measureValue).filter((x): x is number => typeof x === 'number')
  const flag = (reason: BorderlineCheck['reason']): BorderlineCheck =>
    ({ key, name, reason, runs: runs.map(runLabel), ...(measures.length ? { measures } : {}) })

  // Skip Distance is graded only if every run saw the skip: one "can't see it" means it wasn't clear.
  // Skip Direction uses the same majority rule as the other checkpoints.
  if (graded.length * 2 <= runs.length || (key === 'skipDistance' && graded.length < runs.length)) {
    const check = runs.find(r => !r.gradable) ?? runs[0]
    return { check, borderline: graded.length ? flag('gradable') : undefined }
  }
  const correct = graded.filter(r => r.grade === 'Correct').length
  const work = graded.length - correct
  const score = Math.round(median(graded.map(r => r.score as number)))
  const grade: Grade = correct > work ? 'Correct' : work > correct ? 'Needs work' : score >= 80 ? 'Correct' : 'Needs work'
  const check = finishCheck(key, { grade, score, seen: '', fix: '' }, measures.length ? median(measures) : undefined, inputs, have)
  const rep = [...graded].sort((a, b) =>
    Number(a.grade !== check.grade) - Number(b.grade !== check.grade) || Math.abs((a.score as number) - score) - Math.abs((b.score as number) - score))[0]
  check.seen = rep.seen
  check.fix = rep.fix
  const split = correct > 0 && work > 0
  return { check, borderline: split ? flag('grade') : graded.length < runs.length ? flag('gradable') : undefined }
}

/** "Film from the side to get feedback on Back Swing and Javelin." */
export function unlockTips(checks: CheckResult[], frames: FrameInfo[]): string[] {
  const filmed = VIEWS.filter(v => frames.some(f => f.view === v))
  const needView = new Map<View, string[]>()
  const markFrame: string[] = []
  const partial = new Map<View, string[]>()
  const unclear: string[] = []
  for (const c of checks) {
    const def = CHECKS.find(d => d.key === c.key)!
    const views = def.views as readonly View[]
    if (c.gradable) {
      const missing = views.find(v => !filmed.includes(v))
      if (views.length > 1 && missing) partial.set(missing, [...(partial.get(missing) ?? []), c.name])
      continue
    }
    if (c.note && NOT_APPLICABLE_NOTES.includes(c.note)) continue
    if (!views.some(v => filmed.includes(v))) {
      const v = views.length > 1 ? (filmed.includes('side') ? 'back' : 'side') : views[0]
      needView.set(v, [...(needView.get(v) ?? []), c.name])
    } else if (isSkipKey(c.key) && c.note && SKIP_TIPS.includes(c.note)) {
      markFrame.push(`${c.note}.`)
    } else if (c.note?.startsWith('Mark the')) {
      markFrame.push(`${c.note} to get feedback on ${c.name}.`)
    } else {
      unclear.push(c.name)
    }
  }
  const tips: string[] = []
  needView.forEach((names, v) => { tips.push(`Film ${filmPhrase(v)} to get feedback on ${joinNames(names)}.`) })
  partial.forEach((names, v) => { tips.push(`Add a clip ${filmPhrase(v)} to complete ${joinNames(names)}.`) })
  tips.push(...markFrame.filter((t, i) => markFrame.indexOf(t) === i))
  if (unclear.length) tips.push(`Film closer, steadier or in slow motion to get clearer feedback on ${joinNames(unclear)}.`)
  return tips
}

/** One tip per frame the kicker marked, built from the checks graded at that moment. */
function frameTips(checks: CheckResult[], frames: FrameInfo[], twoViews: boolean): FrameTip[] {
  return frames.map(({ moment, view }) => {
    const phase = twoViews ? `${moment} (${VIEW_LABEL[view]})` : moment
    const atMoment = CHECKS.filter(d => d.moment === moment)
    const inView = atMoment.filter(d => (d.views as readonly View[]).includes(view))
    const results = inView.map(d => checks.find(c => c.key === d.key)!).filter(c => c.gradable)
    if (!results.length) {
      const other = atMoment.find(d => !(d.views as readonly View[]).includes(view))
      const skipNote = moment === 'Plant Skip' ? checks.find(c => c.key === (view === 'side' ? 'skipDistance' : 'skipDirection'))?.note : undefined
      const tip = !inView.length && other
        ? `Film ${filmPhrase(other.views[0] as View)} to get feedback on ${joinNames(atMoment.map(d => d.name))}.`
        : skipNote && SKIP_TIPS.includes(skipNote) ? `${skipNote}.`
        : 'Nothing in this frame could be graded. Film closer, steadier or in slow motion.'
      return { phase, whatLooksCorrect: '', whatNeedsWork: tip, actionableFix: '', rating: 'Not scored' }
    }
    const good = results.filter(c => c.grade === 'Correct')
    const work = results.filter(c => c.grade === 'Needs work')
    return {
      phase,
      whatLooksCorrect: good.map(c => c.seen).join(' '),
      whatNeedsWork: work.map(c => c.seen).join(' '),
      actionableFix: work[0]?.fix ?? '',
      rating: !work.length ? 'Good' : work.some(c => (c.score ?? 100) < 60) ? 'Fix this' : 'Needs work',
    }
  })
}

/** One run's checks plus the model's own Top Fix pick. */
type RunResult = { checks: CheckResult[]; topFixKey: unknown; topFixDetail: unknown }

function parseRun(v: any, frames: FrameInfo[], inputs: CheckInputs, kickType: string): RunResult | string {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return 'not an object'
  const checks = buildChecks(v.checks, frames, inputs, kickType)
  if (typeof checks === 'string') return checks
  return { checks, topFixKey: v.topFixKey, topFixDetail: v.topFixDetail }
}

/** Combines the runs check by check and records the borderline ones for review. */
function voteRuns(runs: RunResult[], frames: FrameInfo[], inputs: CheckInputs): AnalysisV3 {
  const borderline: BorderlineCheck[] = []
  const checks = CHECKS.map(def => {
    const key = def.key as CheckKey
    const voted = voteCheck(key, runs.map(r => r.checks.find(c => c.key === key)!), inputs, viewsFor(key, frames))
    if (voted.borderline) borderline.push(voted.borderline)
    return voted.check
  })
  return assembleAnalysis(checks, frames, inputs, runs, { runs: runs.length, borderline })
}

function assembleAnalysis(checks: CheckResult[], frames: FrameInfo[], inputs: CheckInputs, runs: RunResult[], review?: AnalysisReview): AnalysisV3 {
  const graded = checks.filter(c => c.gradable && c.score !== null)
  const techniqueScore = weightedTechniqueScore(checks)
  const views = VIEWS.filter(x => frames.some(f => f.view === x))
  const tips = unlockTips(checks, frames)

  // Top Fix: the earliest gradable check that needs work, whatever the model picked.
  const top = checks.find(c => c.gradable && c.grade === 'Needs work') ?? null
  // Use a run's own Top Fix wording if that run picked the same check.
  const modelRun = top ? runs.find(r => r.topFixKey === top.key && nonEmptyString(r.topFixDetail) && !isHedged(r.topFixDetail)) : undefined
  const modelDetail = modelRun ? dropShoulderCue(String(modelRun.topFixDetail).trim()) : ''
  const topFixDetail = top
    ? (modelDetail || [sentence(top.seen), top.fix].filter(Boolean).join(' '))
    : `Every check this footage shows is correct.${tips.length ? ` ${tips[0]}` : ' Keep repeating this form.'}`

  // Strength: the best correct check (never the Top Fix).
  const strengthCheck = [...graded].filter(c => c.grade === 'Correct').sort((a, b) => (b.score as number) - (a.score as number))[0]

  return {
    version: 3,
    scoringVersion: SCORING_VERSION,
    checks,
    views,
    inputs,
    unlockTips: tips,
    topFixKey: top?.key ?? null,
    topFix: top?.name ?? 'No check needs work in this footage',
    topFixDetail,
    strength: strengthCheck?.name ?? '',
    strengthDetail: strengthCheck?.seen ?? '',
    techniqueScore, score: techniqueScore, ovr: techniqueScore,
    phaseAnalyses: frameTips(checks, frames, views.length > 1),
    ...(review ? { review } : {}),
  }
}

function finishTextAnalysis(v: any, inputs: CheckInputs): AnalysisV3 | string {
  if (!v || typeof v !== 'object' || !v.checks) return 'not an object'
  const checks: CheckResult[] = []
  for (const def of CHECKS) {
    const check = v.checks[def.key]?.check
    if (!nonEmptyString(check)) return `missing check for ${def.key}`
    checks.push({ key: def.key, name: def.name, gradable: false, grade: null, score: null, seen: NO_VIDEO_TEXT, fix: dropShoulderCue(check.trim()) })
  }
  const priority = (CHECK_KEYS as string[]).includes(v.priorityKey) ? (v.priorityKey as CheckKey) : null
  return {
    version: 3,
    scoringVersion: SCORING_VERSION,
    noVideo: true,
    checks,
    views: [],
    inputs,
    unlockTips: ['Film one rep from the side and one from behind to get all 10 checkpoints graded.'],
    topFixKey: null,
    topFix: priority ? `Check first: ${checkName(priority)}` : 'Upload video for a full diagnosis',
    topFixDetail: nonEmptyString(v.priorityDetail) ? dropShoulderCue(v.priorityDetail.trim()) || 'Upload a video so each check can be graded.' : 'Upload a video so each check can be graded.',
    strength: '',
    strengthDetail: '',
    techniqueScore: null, score: null, ovr: null,
  }
}

// ─── Text-only analysis (free tier / no video) ───────────────────────────────
// Nothing can be seen, so nothing is graded: every check is "Can't grade without
// video" with what to check next time, and the kick is saved unscored.
export async function textOnlyAnalysis(
  kickType: string, apiKey: string, inputs: CheckInputs, cfg: ModelConfig = {}
): Promise<AIResult<AnalysisV3>> {
  const list = CHECKS.map((c, i) => `${i + 1}. ${c.name} (key "${c.key}")`).join('\n')

  const prompt = `A kicker logged a ${kickType}.

${inputsText(inputs)}

No video is available, so none of Coach Mike's 10 checkpoints can be graded and nothing will be scored. Do not ask for video and do not refuse. For each check, write "check": 1-2 sentences on what this kicker should look for on their next filmed rep, in Mike's language, from the technique reference:
${list}

Never cue finishing to a shoulder. Never tell the kicker to aim the ball or steer.

"priorityKey": the check most worth looking at first for this kick (earliest in kick order among the likely causes). "priorityDetail": 2 sentences on why, and one cue.`

  return callClaudeJSON({
    route: 'analyze:text_only', apiKey, model: cfg.model ?? TEXT_MODEL, extra: cfg.extra, maxTokens: cfg.maxTokens ?? MAX_TOKENS.text,
    system: KICKING_SYSTEM_PROMPT,
    content: [{ type: 'text', text: prompt }],
    schema: TEXT_SCHEMA,
    validate: v => finishTextAnalysis(v, inputs),
    meta: { kickType },
  })
}

// ─── Video analysis (paid): the kicker's marked frames from 1 or 2 clips ────
export async function visionAnalysisWithPhases(
  kickType: string, phasedFrames: PhasedFrame[], apiKey: string,
  inputs: CheckInputs, cfg: ModelConfig = {}
): Promise<AIResult<AnalysisV3> | null> {

  // Interleave text labels + image blocks so the model knows which frame is which.
  // Only frames with a known moment, a view and a valid image are used.
  const usable: FrameInfo[] = []
  const contentBlocks: Anthropic.ContentBlockParam[] = []
  for (const pf of phasedFrames.slice(0, MAX_FRAMES)) {
    const moment = CHECKS.find(c => c.moment === pf?.phase)?.moment
    const view = cleanView(pf?.view)
    const img = imageBlockFromDataUrl(pf?.frameDataUrl)
    if (!moment || !view || !img) continue
    if (usable.some(f => f.moment === moment && f.view === view)) continue
    const cameraMoved = moment === 'Plant Skip' && pf?.cameraMoved === true
    usable.push({ moment, view, cameraMoved })
    if (cameraMoved) continue // the AI never sees a skip frame it can't judge
    contentBlocks.push({ type: 'text', text: `Frame: ${moment} — ${VIEW_LABEL[view].toUpperCase()} view (at ${(Number(pf.timestampSec) || 0).toFixed(2)}s into the ${VIEW_LABEL[view].toLowerCase()} clip)` })
    // Skip Direction compares this frame with the back Contact frame: say so right next to it.
    if (moment === 'Plant Skip' && view === 'back') {
      const backContact = phasedFrames.find(f => f?.phase === 'Contact' && cleanView(f?.view) === 'back' && imageBlockFromDataUrl(f?.frameDataUrl))
      contentBlocks.push({ type: 'text', text: backContact
        ? 'For Plant Foot Skip Direction, compare this BACK Plant Skip frame with the "Frame: Contact — BACK view" frame above: where the plant foot was at contact versus where it lands now.'
        : 'No BACK Contact frame was marked, so judge Plant Foot Skip Direction from this frame alone only if the original plant spot is clear.' })
    }
    contentBlocks.push(img)
  }
  if (!contentBlocks.length) return null // caller falls back to text-only

  const views = VIEWS.filter(v => usable.some(f => f.view === v))
  const prompt = `Compare each of the athlete's frames with Coach Mike's annotated reference photos for the same check and view, named as in the technique reference. The red lines and brackets exist only on Mike's photos; the athlete's frames have none.

You are grading a ${kickType} against Coach Mike's technique reference.

The kicker filmed ${views.map(v => `a ${VIEW_LABEL[v].toUpperCase()} clip`).join(' and ')} and marked each frame above with its moment and view; trust those labels.${views.length > 1 ? ' The two clips may be different reps, so do not compare positions across clips.' : ''}

${checkRules(usable, inputs, kickType)}`

  // Same request VOTE_RUNS times in parallel; the runs are combined by vote below.
  const content: Anthropic.ContentBlockParam[] = [...referenceBlocks(), { type: 'text', text: "The athlete's frames:" }, ...contentBlocks, { type: 'text', text: prompt }]
  const n = Math.max(1, cfg.runs ?? VOTE_RUNS)
  const results = await Promise.all(Array.from({ length: n }, (_, run) => callClaudeJSON({
    route: 'analyze:vision_checks', apiKey, ...visionModel(cfg), maxTokens: cfg.maxTokens ?? MAX_TOKENS.vision,
    system: KICKING_SYSTEM_PROMPT,
    content,
    schema: VIDEO_SCHEMA,
    validate: v => parseRun(v, usable, inputs, kickType),
    meta: { kickType, frameCount: usable.length, views, run: run + 1, of: n },
  })))
  const ok = results.flatMap(r => (r.ok ? [r.value] : []))
  if (!ok.length) return results[0] as AIResult<AnalysisV3>
  const analysis = voteRuns(ok, usable, inputs)
  if (analysis.review?.borderline.length) {
    console.log(JSON.stringify({ event: 'analysis_borderline', kickType, views, runs: ok.length, borderline: analysis.review.borderline }))
  }
  return { ok: true, value: analysis }
}
