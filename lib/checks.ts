// Coach Mike's 10 ProForm checkpoints (lib/ai/techniqueReference.ts), in kick order.
// Analyses saved with version 3 use these. Version 3 analyses from before scoring
// version 2 (2026-12-25) have 9 checks with one combined "plantSkip" check, shown as a
// legacy result and never split. Older kicks keep their own format:
// version 2 = the 10 ProForm attributes (lib/attributes.ts), no version = the
// original 5 sections.

import type { JavelinMeasure, SkipMeasure } from '@/lib/pose'

export type View = 'side' | 'back'
export const VIEWS: readonly View[] = ['side', 'back']
export const VIEW_LABEL: Record<View, string> = { side: 'Side', back: 'Back' }
export const VIEW_PHRASE: Record<View, string> = { side: 'from the side', back: 'from behind' }

/** The frames the kicker marks in each clip, in kick order (one per moment). */
export const MOMENTS = ['Stance', 'First Step', 'Touch Step', 'Backswing Top', 'Contact', 'High Leg', 'Plant Skip'] as const
export type Moment = (typeof MOMENTS)[number]

export const MOMENT_DESCRIPTIONS: Record<Moment, string> = {
  'Stance': 'Standing still at your start position, before the first step.',
  'First Step': 'Your first step toward the ball (3-step kickers only). Mark the frame where your kicking foot\'s toes are just leaving the ground behind you as you take that first step.',
  'Touch Step': 'The touch step is the step your kicking foot takes right before your plant foot goes down next to the ball (for 2-step kickers, it\'s your first step). Mark the frame where your kicking foot\'s toes are just leaving the ground off that step, as you go into your plant.',
  'Backswing Top': 'Kicking leg at the top of its backswing, plant foot still on its way down.',
  'Contact': 'Foot meets ball. Plant foot fully down.',
  'High Leg': 'Kicking leg at its highest point after contact.',
  'Plant Skip': 'After contact: the frame where your plant foot lands after it skips forward.',
}

export const CHECKS = [
  { key: 'stance',       name: 'Stance',                               short: 'STN', moment: 'Stance',        views: ['side', 'back'] },
  { key: 'firstStep',    name: 'Tall Body Off First Step',             short: 'FST', moment: 'First Step',    views: ['side', 'back'] },
  { key: 'touchStep',    name: 'Tall Body Off Touch Step',             short: 'TCH', moment: 'Touch Step',    views: ['side', 'back'] },
  { key: 'backswing',    name: 'Back Swing: Highest Position',         short: 'BSW', moment: 'Backswing Top', views: ['side'] },
  { key: 'plantDepth',   name: 'Plant Foot Depth',                     short: 'DEP', moment: 'Contact',       views: ['side'] },
  { key: 'lateralPlant', name: 'Lateral Plant Foot Location',          short: 'LAT', moment: 'Contact',       views: ['back'] },
  { key: 'javelin',      name: 'Javelin (Body Position at Impact)',    short: 'JAV', moment: 'Contact',       views: ['side'] },
  // "highLeg" stays the internal key (it names the marked High Leg moment); athletes see "Follow Through".
  { key: 'highLeg',      name: 'Follow Through',                       short: 'FTH', moment: 'High Leg',      views: ['side', 'back'] },
  { key: 'skipDirection', name: 'Plant Foot Skip Direction',           short: 'SDR', moment: 'Plant Skip',    views: ['back'] },
  { key: 'skipDistance', name: 'Plant Foot Skip Distance',             short: 'SDS', moment: 'Plant Skip',    views: ['side'] },
] as const satisfies readonly { key: string; name: string; short: string; moment: Moment; views: readonly View[] }[]

/** The single skip check of analyses saved before scoring version 2. Shown, never re-graded or split. */
export const LEGACY_CHECKS = [
  { key: 'plantSkip', name: 'Plant Foot Skip (earlier version)', short: 'SKP', moment: 'Plant Skip', views: ['side', 'back'] },
] as const satisfies readonly { key: string; name: string; short: string; moment: Moment; views: readonly View[] }[]

/** Keys graded by new analyses. */
export type CurrentCheckKey = (typeof CHECKS)[number]['key']
/** Any key a saved version 3 analysis may hold. */
export type CheckKey = CurrentCheckKey | (typeof LEGACY_CHECKS)[number]['key']
export const CHECK_KEYS = CHECKS.map(c => c.key) as CurrentCheckKey[]
export const checkDef = (key: string | null | undefined) => CHECKS.find(c => c.key === key) ?? LEGACY_CHECKS.find(c => c.key === key)
export const checkName = (key: string | null | undefined) => checkDef(key)?.name ?? ''

/**
 * Scoring version recorded on every new analysis. 1 (or missing) = the 9 checks with one
 * plant skip check; 2 = the 10 checkpoints with Skip Direction and Skip Distance.
 */
export const SCORING_VERSION = 2

/**
 * Weight of each checkpoint in the Technique score (decision A, 2026-12-25). Every
 * checkpoint counts 1, except the two skip checkpoints, which count half each, so together
 * they weigh exactly what the single plant skip check did.
 */
export const CHECK_WEIGHTS: Record<CheckKey, number> = {
  stance: 1, firstStep: 1, touchStep: 1, backswing: 1, plantDepth: 1, lateralPlant: 1, javelin: 1, highLeg: 1,
  skipDirection: 0.5, skipDistance: 0.5,
  plantSkip: 1,
}

/** Weighted average of the graded checks (ungraded ones are left out, never zero); null when none. */
export function weightedTechniqueScore(checks: { key: string; gradable: boolean; score: number | null }[]): number | null {
  let sum = 0, w = 0
  for (const c of checks) {
    if (!c.gradable || typeof c.score !== 'number') continue
    const cw = CHECK_WEIGHTS[c.key as CheckKey] ?? 1
    sum += c.score * cw; w += cw
  }
  return w ? Math.round(sum / w) : null
}

/**
 * How well a check could be judged, shown on the results screen (no percentages):
 * - Evaluated: graded from every view it uses
 * - Limited visibility: graded, but from only one of its two views
 * - Additional angle recommended: not graded because the view it needs wasn't filmed
 * - Unable to evaluate: the view was filmed but the frame didn't show it clearly
 */
export type CheckStatus = 'Evaluated' | 'Limited visibility' | 'Additional angle recommended' | 'Unable to evaluate'
export function checkStatus(c: { key: string; gradable: boolean; note?: string }, filmed: readonly View[] | undefined, noVideo?: boolean): CheckStatus {
  const def = checkDef(c.key)
  const needed = (def?.views ?? []) as readonly View[]
  const have = needed.filter(v => (filmed ?? []).includes(v))
  if (c.gradable) return have.length && have.length < needed.length ? 'Limited visibility' : 'Evaluated'
  if (noVideo) return 'Unable to evaluate'
  return needed.length && have.length === 0 ? 'Additional angle recommended' : 'Unable to evaluate'
}

/** For side + back checks: what each view shows (used when only one of them was filmed). */
export const VIEW_PARTS: Partial<Record<CheckKey, Record<View, string>>> = {
  stance:    { side: 'tall posture and the 60/40 weight shift', back: 'level shoulders and hips with no lean to either side' },
  firstStep: { side: 'tall torso and the back foot pulling', back: 'no side tilt and stepping straight forward' },
  touchStep: { side: 'tall, vertical torso', back: 'no side lean and the foot landing under the body' },
  highLeg:   { side: 'how the leg continues through the ball with a tall torso', back: 'the swing continuing through the inside panel in the approach direction, with no wrap across the body' },
}

export type Grade = 'Correct' | 'Needs work'
export const CANT_GRADE_TEXT = "Can't grade from this footage"
export const NO_VIDEO_TEXT = "Can't grade without video"

export type CheckResult = {
  key: CheckKey
  name: string
  /** false = can't grade from this footage: no grade, no score, left out of the overall score. */
  gradable: boolean
  grade: Grade | null
  /** 0-100, kept for the overall score, OVR and progress charts. */
  score: number | null
  /** What the athlete's frame shows compared with Mike's reference (or why it can't be graded). */
  seen: string
  /** One fix in Mike's language. No video: what to check next time. */
  fix: string
  /** E.g. "Graded from the side only: a back view also shows ..." or the reason it can't be graded. */
  note?: string
  /** Measured estimate, e.g. "Gap about 11 in. vs your 13.7 in. target (too close)". */
  measure?: string
  /** The number behind `measure` (inches or degrees), for voting and progress. */
  measureValue?: number
}

/** One check the voting runs disagreed on. Internal: for Coach Mike's review, never shown to the kicker. */
export type BorderlineCheck = {
  key: CheckKey
  name: string
  /** grade = the runs gave different grades; gradable = some runs couldn't grade it. */
  reason: 'grade' | 'gradable'
  /** Each run's result, e.g. ["Correct 82", "Needs work 66", "Correct 80"]. */
  runs: string[]
  /** Each run's measurement, where the check has one. */
  measures?: number[]
}

/** How the analysis was voted. Internal: not rendered anywhere in the app. */
export type AnalysisReview = { runs: number; borderline: BorderlineCheck[] }

export type KickingFoot = 'right' | 'left'

/** Approach: 3 steps (first step, touch step, plant) or 2 steps (touch step, plant: no first step). */
export type ApproachSteps = 2 | 3
export const cleanApproachSteps = (v: unknown): ApproachSteps | null => v === 2 || v === 3 ? v : null
/** Note on the First Step check of a 2-step kick: not graded, not counted, no filming tip. */
export const TWO_STEP_NOTE = 'Not graded for a 2-step approach'
/** Notes for checks that don't apply to a kick at all (skipped in scores, tips and progress). */
export const NOT_APPLICABLE_NOTES = ['Not graded for punts', TWO_STEP_NOTE]

export type CheckInputs = {
  kickingFoot: KickingFoot | null
  legLengthIn: number | null
  teeHeightIn: number | null
  /** 2-step or 3-step approach (null/undefined: not given, treated as 3). */
  approachSteps?: ApproachSteps | null
  /** Javelin measured by pose estimation on the side-view contact frame (undefined: no side contact frame). */
  javelin?: JavelinMeasure
  /** Plant Foot Skip Distance measured by pose between the side Contact and Plant Skip frames (undefined: not measurable, e.g. camera moved). */
  plantSkip?: SkipMeasure
}

/** One frame tip on the results slideshow. "Not scored": nothing this frame shows can be graded. */
export type FrameTip = { phase: string; whatLooksCorrect: string; whatNeedsWork: string; actionableFix: string; rating: 'Good' | 'Needs work' | 'Fix this' | 'Not scored' }

export type AnalysisV3 = {
  version: 3
  checks: CheckResult[]
  topFix: string
  topFixKey: CheckKey | null
  topFixDetail: string
  strength: string
  strengthDetail: string
  /** Average score of the gradable checks; null when nothing could be graded. */
  techniqueScore: number | null
  score: number | null
  ovr: number | null
  /** 2 = the 10 checkpoints (SCORING_VERSION); missing = the earlier 9 checks. */
  scoringVersion?: number
  /** Views the kicker filmed (from the "Filmed from" choice on each clip). */
  views: View[]
  inputs: CheckInputs
  /** How to film to unlock the checks that could not be graded. */
  unlockTips: string[]
  noVideo?: boolean
  videoAnalyzed?: boolean
  phaseAnalyses?: FrameTip[]
  /** Voting details for Coach Mike's review. Server-side only: the analyze route moves it to analysis_reviews. */
  review?: AnalysisReview
  /** Id of this analysis's row in analysis_reviews (server-only table), when it was saved. */
  reviewId?: string
}

export function isV3Analysis(a: any): a is AnalysisV3 {
  return !!a && a.version === 3 && Array.isArray(a.checks)
}

/** { stance: 85, backswing: null, ... } for the kicks.attribute_scores column and charts. */
export function checkScoreMap(a: AnalysisV3): Record<CheckKey, number | null> {
  return Object.fromEntries(a.checks.map(c => [c.key, c.gradable ? c.score : null])) as Record<CheckKey, number | null>
}

// ─── Lateral plant foot location (Mike's 38% formula) ─────────────────────────
export type LateralBands = { target: number; correct: [number, number]; close: [number, number]; }
const round1 = (n: number) => Math.round(n * 10) / 10

/** Target gap and bands, in inches, for a leg length (floor to waistline). */
export function lateralBands(legLengthIn: number): LateralBands {
  return {
    target: round1(legLengthIn * 0.38),
    correct: [round1(legLengthIn * 0.36), round1(legLengthIn * 0.40)],
    close: [round1(legLengthIn * 0.34), round1(legLengthIn * 0.42)],
  }
}

export type LateralBand = 'correct' | 'close-short' | 'close-wide' | 'too-close' | 'too-wide'
export function lateralBand(gapIn: number, legLengthIn: number): LateralBand {
  const pct = gapIn / legLengthIn
  if (pct >= 0.36 && pct <= 0.40) return 'correct'
  if (pct >= 0.34 && pct < 0.36) return 'close-short'
  if (pct > 0.40 && pct <= 0.42) return 'close-wide'
  return pct < 0.34 ? 'too-close' : 'too-wide'
}

/** Plant foot depth target: heel even with the seam, 1 in. further back per inch of tee. */
export function depthTarget(teeHeightIn: number | null): string {
  if (teeHeightIn === null) return 'heel even with the seam of the ball (the target moves back 1 in. per inch of tee height, which was not given)'
  if (teeHeightIn <= 0) return 'heel even with the seam of the ball (no tee)'
  const h = teeInches(teeHeightIn)
  return `heel ${h} in. behind the seam of the ball (${h}-in. tee)`
}

/** Tee height for display: 0.5 -> "½", 1 -> "1", 1.5 -> "1½". */
export function teeInches(teeHeightIn: number): string {
  const whole = Math.floor(teeHeightIn)
  const half = Math.abs(teeHeightIn - whole - 0.5) < 0.01
  if (half) return whole ? `${whole}½` : '½'
  return String(Math.round(teeHeightIn * 100) / 100)
}
