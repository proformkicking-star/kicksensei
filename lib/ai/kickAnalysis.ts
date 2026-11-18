// Kick analysis prompts, output schemas and validation for /api/analyze and
// /api/analyze/frame. The Claude call itself lives in ./claudeJson.
import type Anthropic from '@anthropic-ai/sdk'
import { COACH_MIKE_PERSONA } from '@/lib/coachPersona'
import { callClaudeJSON, nonEmptyString, normalizeRating, RATINGS, type AIResult, type Rating } from './claudeJson'

// Models (unchanged from before this refactor).
export const TEXT_MODEL = 'claude-haiku-4-5-20251001'
export const VISION_MODEL = 'claude-sonnet-4-6'

// Output budgets. A full phased analysis with 6 frames is ~1.3k tokens, so these
// leave ~3x headroom. The previous 1024 / 1500 / 512 were too tight for verbose
// answers.
const MAX_TOKENS = { text: 2048, vision: 3000, phased: 4096, frame: 1024 }

// Safety limits on what the client can send us.
const MAX_FRAMES = 8
const MAX_FRAME_BASE64_CHARS = 2_000_000 // ~1.5 MB per frame; a 1024px JPEG @80% is ~100-250 KB
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
type ImageType = (typeof IMAGE_TYPES)[number]

const SECTIONS = ['approach', 'plantFoot', 'hipRotation', 'followThrough', 'contactTiming'] as const
type Section = (typeof SECTIONS)[number]
type Timestamps = Record<Section, number>

// ─── JSON schemas (enforced by the API via output_config.format) ─────────────
const ratingSchema = { type: 'string', enum: [...RATINGS] }
const sectionSchema = {
  type: 'object',
  properties: { rating: ratingSchema, feedback: { type: 'string' } },
  required: ['rating', 'feedback'],
  additionalProperties: false,
}
const mainProperties = {
  ...Object.fromEntries(SECTIONS.map(s => [s, sectionSchema])),
  topFix: { type: 'string' },
  topFixDetail: { type: 'string' },
  strength: { type: 'string' },
  strengthDetail: { type: 'string' },
}
const mainRequired = [...SECTIONS, 'topFix', 'topFixDetail', 'strength', 'strengthDetail']
const frameFields = {
  whatLooksCorrect: { type: 'string' },
  whatNeedsWork: { type: 'string' },
  actionableFix: { type: 'string' },
}

const ANALYSIS_SCHEMA = { type: 'object', properties: mainProperties, required: mainRequired, additionalProperties: false }
const PHASED_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    ...mainProperties,
    phaseAnalyses: {
      type: 'array',
      items: {
        type: 'object',
        properties: { phase: { type: 'string' }, ...frameFields, rating: ratingSchema },
        required: ['phase', 'whatLooksCorrect', 'whatNeedsWork', 'actionableFix', 'rating'],
        additionalProperties: false,
      },
    },
  },
  required: [...mainRequired, 'phaseAnalyses'],
  additionalProperties: false,
}
const FRAME_SCHEMA = {
  type: 'object',
  properties: frameFields,
  required: ['whatLooksCorrect', 'whatNeedsWork', 'actionableFix'],
  additionalProperties: false,
}

// ─── Validation ───────────────────────────────────────────────────────────────
// Returns a clean analysis object, or a string describing what's wrong.
// Timestamps are set by the server (they were only ever echoed back by the model).
function validateAnalysis(v: any, ts: Timestamps, expectPhases: boolean): any | string {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return 'not an object'
  const out: any = {}
  for (const s of SECTIONS) {
    const sec = v[s]
    const rating = normalizeRating(sec?.rating)
    if (!sec || !rating || !nonEmptyString(sec.feedback)) {
      // contactTiming has an existing fallback in buildAttributes; the rest are required
      if (s === 'contactTiming') continue
      return `missing/invalid ${s}`
    }
    out[s] = { rating, feedback: sec.feedback.trim(), timestamp: ts[s] }
  }
  for (const k of ['topFix', 'topFixDetail', 'strength', 'strengthDetail']) {
    if (!nonEmptyString(v[k])) return `missing/invalid ${k}`
    out[k] = v[k].trim()
  }
  if (expectPhases) {
    out.phaseAnalyses = Array.isArray(v.phaseAnalyses)
      ? v.phaseAnalyses
          .filter((p: any) => p && nonEmptyString(p.phase))
          .map((p: any) => ({
            phase: p.phase,
            whatLooksCorrect: String(p.whatLooksCorrect ?? ''),
            whatNeedsWork: String(p.whatNeedsWork ?? ''),
            actionableFix: String(p.actionableFix ?? ''),
            rating: normalizeRating(p.rating) ?? ('Needs work' as Rating),
          }))
      : []
  }
  return out
}

function validateFrame(v: any) {
  if (!v || typeof v !== 'object') return 'not an object'
  for (const k of ['whatLooksCorrect', 'whatNeedsWork', 'actionableFix']) {
    if (!nonEmptyString(v[k])) return `missing/invalid ${k}`
  }
  return { whatLooksCorrect: v.whatLooksCorrect.trim(), whatNeedsWork: v.whatNeedsWork.trim(), actionableFix: v.actionableFix.trim() }
}

// ─── Images ───────────────────────────────────────────────────────────────────
export function imageBlockFromDataUrl(dataUrl: unknown): Anthropic.ImageBlockParam | null {
  if (typeof dataUrl !== 'string') return null
  const m = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/)
  if (!m) return null
  const mediaType = (m[1] === 'image/jpg' ? 'image/jpeg' : m[1]) as ImageType
  if (!IMAGE_TYPES.includes(mediaType) || m[2].length > MAX_FRAME_BASE64_CHARS) return null
  return { type: 'image', source: { type: 'base64', media_type: mediaType, data: m[2] } }
}

function defaultTimestamps(kickType: string): Timestamps {
  return kickType === 'Kickoff'
    ? { approach: 1.8, plantFoot: 2.6, hipRotation: 3.0, contactTiming: 3.3, followThrough: 3.9 }
    : kickType === 'Punt'
    ? { approach: 0.8, plantFoot: 1.2, hipRotation: 1.6, contactTiming: 1.9, followThrough: 2.5 }
    : { approach: 1.2, plantFoot: 2.0, hipRotation: 2.4, contactTiming: 2.8, followThrough: 3.3 }
}

// ─── Text-only analysis (free tier / no video) ───────────────────────────────
export async function textOnlyAnalysis(
  kickType: string, distance: number, hangTime: number | null, apiKey: string, kickResult?: string | null
): Promise<AIResult<any>> {
  const hangLine = hangTime ? ` with ${hangTime}s hang time` : ''
  const resultLine = kickResult === 'missed' ? ' The kick was missed.' : kickResult === 'made' ? ' The kick was made.' : ''

  // CHANGED: the "No video" paragraph. Without it the model sometimes refused
  // ("I cannot provide this diagnostic without video evidence") in plain prose,
  // which is what produced "AI returned an unexpected response".
  const prompt = `${COACH_MIKE_PERSONA}

A kicker hit a ${kickType} of ${distance} yards${hangLine}.${resultLine}

No video or images are available for this kick. You only have the kick type, distance${hangTime ? ', hang time' : ''} and result above. Do not ask for video and do not say the kick can't be assessed. Instead, give the technique priorities that most commonly matter for a kicker at this distance and result, phrased as what to check and work on.

Using your diagnostic framework, give specific technique feedback grounded in approach line, contact point, and plant foot mechanics.

Respond with ONLY this JSON, no markdown:
{
  "approach": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>"},
  "plantFoot": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>"},
  "hipRotation": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences: evaluate forward momentum — is the approach straight, is the touch step long and committed, does body weight move through the ball? If hips opened early relative to the touch step, note the cost to forward momentum; never prescribe more rotation>"},
  "followThrough": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>"},
  "contactTiming": {"rating": "<Good|Needs work|Fix this>", "feedback": "<1-2 sentences>"},
  "topFix": "<the single most critical mechanical priority>",
  "topFixDetail": "<2-3 sentences explaining the fix and how to address it>",
  "strength": "<the technical element that is working well>",
  "strengthDetail": "<1-2 sentences on what makes this element effective>"
}

Rules: At least 2 "Good" ratings. At most 1 "Fix this". Tailor feedback to what matters most at ${distance} yards for a ${kickType}.${kickResult === 'missed' ? ' Since the kick was missed, the topFix must identify the most likely mechanical cause.' : ''}`

  const ts = defaultTimestamps(kickType)
  return callClaudeJSON({
    route: 'analyze:text_only', apiKey, model: TEXT_MODEL, maxTokens: MAX_TOKENS.text,
    content: [{ type: 'text', text: prompt }],
    schema: ANALYSIS_SCHEMA,
    validate: v => validateAnalysis(v, ts, false),
    meta: { kickType, distance, kickResult: kickResult ?? null },
  })
}

// ─── Legacy vision analysis (evenly sampled frames; not used by the current UI) ─
export async function visionAnalysis(
  kickType: string, distance: number, hangTime: number | null, frames: unknown[], apiKey: string
): Promise<AIResult<any> | null> {
  const hangLine = hangTime ? ` with ${hangTime}s hang time` : ''
  const imageBlocks = frames.slice(0, MAX_FRAMES).map(imageBlockFromDataUrl).filter((b): b is Anthropic.ImageBlockParam => b !== null)
  if (imageBlocks.length === 0) return null // caller falls back to text-only

  const prompt = `${COACH_MIKE_PERSONA}

You are reviewing ${imageBlocks.length} video frames of a ${kickType} of ${distance} yards${hangLine}, sampled evenly through the kick sequence.

Using your diagnostic framework, analyze what you actually see in the frames — prioritize approach line, contact point, and plant foot exit direction.

Respond with ONLY this JSON, no markdown:
{
  "approach": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on what you see>"},
  "plantFoot": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on plant foot position and alignment>"},
  "hipRotation": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences: evaluate forward momentum — is the approach straight, is the touch step long and committed, does body weight drive through the ball? If hips opened early, note the stalling cost to forward momentum; never prescribe more rotation>"},
  "followThrough": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on finish height and body position>"},
  "contactTiming": {"rating": "<Good|Needs work|Fix this>", "feedback": "<2 sentences on contact point — inside panel preferred; a forward/closed foot at contact is correct, only flag an OPEN foot as a problem>"},
  "topFix": "<the single most important visible mechanical flaw>",
  "topFixDetail": "<2-3 sentences: what you see, why it matters, how to fix it>",
  "strength": "<the strongest visible technical element>",
  "strengthDetail": "<1-2 sentences on what looks correct>"
}

Rules: Only comment on what is actually visible. If something is not visible in the frames, give your best assessment from what is visible rather than refusing. At least 2 "Good" ratings. At most 1 "Fix this".`

  const ts = defaultTimestamps(kickType)
  return callClaudeJSON({
    route: 'analyze:vision_legacy', apiKey, model: VISION_MODEL, maxTokens: MAX_TOKENS.vision,
    content: [...imageBlocks, { type: 'text', text: prompt }],
    schema: ANALYSIS_SCHEMA,
    validate: v => validateAnalysis(v, ts, false),
    meta: { kickType, distance, frameCount: imageBlocks.length },
  })
}

// ─── Phased vision analysis (primary paid path) ──────────────────────────────
export type PhasedFrame = { phase: string; frameDataUrl: string; timestampSec: number }

export async function visionAnalysisWithPhases(
  kickType: string, distance: number, hangTime: number | null, phasedFrames: PhasedFrame[], apiKey: string, kickResult?: string | null
): Promise<AIResult<any> | null> {
  const hangLine = hangTime ? ` with ${hangTime}s hang time` : ''
  const resultLine = kickResult === 'missed' ? ' The kick was missed — identify the primary technical cause.' : kickResult === 'made' ? ' The kick was made.' : ''

  // Interleave text labels + image blocks so the model knows which frame is which.
  // Only frames that are valid images are used (and listed in the prompt).
  const usable: PhasedFrame[] = []
  const contentBlocks: Anthropic.ContentBlockParam[] = []
  for (const pf of phasedFrames.slice(0, MAX_FRAMES)) {
    const img = imageBlockFromDataUrl(pf?.frameDataUrl)
    if (!img || !nonEmptyString(pf.phase)) continue
    const tsec = Number(pf.timestampSec) || 0
    usable.push({ ...pf, timestampSec: tsec })
    contentBlocks.push({ type: 'text', text: `Frame: ${pf.phase} phase (at ${tsec.toFixed(2)}s into clip)` })
    contentBlocks.push(img)
  }
  if (!usable.length) return null // caller falls back to text-only

  const t: Record<string, number> = {}
  for (const pf of usable) t[pf.phase] = pf.timestampSec
  const ts: Timestamps = {
    approach:      t['Jab Step']       ?? t['Pre-kick']     ?? t['Touch Step']    ?? 1.2,
    plantFoot:     t['Plant Foot']     ?? 2.0,
    hipRotation:   t['Touch Step']     ?? t['Contact']       ?? 2.4,
    contactTiming: t['Contact']        ?? 2.8,
    followThrough: t['Follow Through'] ?? 3.3,
  }

  const phaseList = usable.map(f => `- ${f.phase} (${f.timestampSec.toFixed(2)}s)`).join('\n')

  const prompt = `${COACH_MIKE_PERSONA}

You are analyzing ${usable.length} user-labeled phase frames from a ${distance}-yard ${kickType}${hangLine}.${resultLine}

The user manually scrubbed to each frame and labeled it — so each frame represents exactly that phase of the kick. Frames may be filmed from behind, from the side, or at an angle; evaluate what each camera angle shows, and if a detail isn't visible from that angle, give your best assessment from what is visible rather than refusing.

Frames captured:
${phaseList}

Using your diagnostic framework, evaluate each phase — prioritize approach line first, then contact point, then plant foot exit direction. Give specific, actionable feedback grounded in those mechanics.

Return ONLY this JSON (no markdown):
{
  "approach": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on what you see>"},
  "plantFoot": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on plant position, toes, knee flex>"},
  "hipRotation": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences: evaluate forward momentum — straightness of approach line, length and commitment of touch step, body weight moving through the ball at contact; if hips opened early relative to the touch step, explain the stalling cost; never cue more rotation>"},
  "followThrough": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on leg finish height and body posture>"},
  "contactTiming": {"rating": "Good|Needs work|Fix this", "feedback": "<1-2 sentences on contact point — inside panel preferred; a forward/closed foot is correct technique, only flag an OPEN foot>"},
  "topFix": "<the single highest-priority mechanical correction>",
  "topFixDetail": "<2-3 sentences: what is wrong, why it matters at ${distance} yards, one drill or cue to fix it>",
  "strength": "<the strongest technical element visible>",
  "strengthDetail": "<1-2 sentences on why this element is working>",
  "phaseAnalyses": [${usable.map(f => `
    {"phase": "${f.phase}", "whatLooksCorrect": "<1 sentence>", "whatNeedsWork": "<1 sentence>", "actionableFix": "<one specific coaching cue>", "rating": "Good|Needs work|Fix this"}`).join(',')}
  ]
}

Rules: At least 2 "Good" ratings in the main analysis. At most 1 "Fix this" in the main analysis.`

  return callClaudeJSON({
    route: 'analyze:vision_phased', apiKey, model: VISION_MODEL, maxTokens: MAX_TOKENS.phased,
    content: [...contentBlocks, { type: 'text', text: prompt }],
    schema: PHASED_ANALYSIS_SCHEMA,
    validate: v => validateAnalysis(v, ts, true),
    meta: { kickType, distance, kickResult: kickResult ?? null, frameCount: usable.length },
  })
}

// ─── Single-frame analysis (/api/analyze/frame) ──────────────────────────────
export async function singleFrameAnalysis(
  image: Anthropic.ImageBlockParam, kickType: string, timestampSec: unknown, phaseName: string | undefined, apiKey: string
): Promise<AIResult<{ whatLooksCorrect: string; whatNeedsWork: string; actionableFix: string }>> {
  const ts = typeof timestampSec === 'number' ? timestampSec.toFixed(1) : '?'
  const phaseLabel = phaseName ? `This frame was captured at the user's ${phaseName} phase.` : `This frame is from approximately ${ts} seconds into the clip.`

  const prompt = `${COACH_MIKE_PERSONA}

You are analyzing a single still frame from a ${kickType} video. ${phaseLabel}

The user manually scrubbed to this exact moment — they believe this represents their ${phaseName || 'kick'} phase. Evaluate only what is visible using your diagnostic framework. Be honest if the frame is blurry or hard to read.

Respond with ONLY this JSON, no markdown:
{
  "whatLooksCorrect": "<1-2 sentences on what looks technically sound in this frame for the ${phaseName || 'kick'} phase>",
  "whatNeedsWork": "<1-2 sentences on what could be improved based on exactly what is visible>",
  "actionableFix": "<one specific, concrete coaching cue tied directly to what you see>"
}`

  return callClaudeJSON({
    route: 'analyze:frame', apiKey, model: VISION_MODEL, maxTokens: MAX_TOKENS.frame,
    content: [image, { type: 'text', text: prompt }],
    schema: FRAME_SCHEMA,
    validate: validateFrame,
    meta: { kickType, phaseName: phaseName ?? null },
  })
}
