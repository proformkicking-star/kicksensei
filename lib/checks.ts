// Coach Mike's 9 technique checks (lib/ai/techniqueReference.ts), in kick order.
// Analyses saved with version 3 use these. Older kicks keep their own format:
// version 2 = the 10 Pro Form attributes (lib/attributes.ts), no version = the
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
  'First Step': 'Your first step is landing while the back foot pulls you forward.',
  'Touch Step': 'The step before the plant has landed and the trailing leg is long behind you.',
  'Backswing Top': 'Kicking leg at the top of its backswing, plant foot still on its way down.',
  'Contact': 'Foot meets ball. Plant foot fully down.',
  'High Leg': 'Kicking leg at its highest point after contact.',
  'Plant Skip': 'Right after contact, as the plant foot skips forward.',
}

export const CHECKS = [
  { key: 'stance',       name: 'Stance',                               short: 'STN', moment: 'Stance',        views: ['side', 'back'] },
  { key: 'firstStep',    name: 'Tall Body Off First Step',             short: 'FST', moment: 'First Step',    views: ['side', 'back'] },
  { key: 'touchStep',    name: 'Tall Body Off Touch Step',             short: 'TCH', moment: 'Touch Step',    views: ['side', 'back'] },
  { key: 'backswing',    name: 'Back Swing: Highest Position',         short: 'BSW', moment: 'Backswing Top', views: ['side'] },
  { key: 'plantDepth',   name: 'Plant Foot Depth',                     short: 'DEP', moment: 'Contact',       views: ['side'] },
  { key: 'lateralPlant', name: 'Lateral Plant Foot Location',          short: 'LAT', moment: 'Contact',       views: ['back'] },
  { key: 'javelin',      name: 'Javelin (Body Position at Impact)',    short: 'JAV', moment: 'Contact',       views: ['side'] },
  { key: 'highLeg',      name: 'Follow-Through: Highest Position of Leg', short: 'HGH', moment: 'High Leg',   views: ['side', 'back'] },
  { key: 'plantSkip',    name: 'Follow-Through: Forward Plant Foot Skip', short: 'SKP', moment: 'Plant Skip', views: ['side', 'back'] },
] as const satisfies readonly { key: string; name: string; short: string; moment: Moment; views: readonly View[] }[]

export type CheckKey = (typeof CHECKS)[number]['key']
export const CHECK_KEYS = CHECKS.map(c => c.key) as CheckKey[]
export const checkDef = (key: string | null | undefined) => CHECKS.find(c => c.key === key)
export const checkName = (key: string | null | undefined) => checkDef(key)?.name ?? ''

/** For side + back checks: what each view shows (used when only one of them was filmed). */
export const VIEW_PARTS: Partial<Record<CheckKey, Record<View, string>>> = {
  stance:    { side: 'tall posture and the 60/40 weight shift', back: 'level shoulders and hips with no lean to either side' },
  firstStep: { side: 'tall torso and the back foot pulling', back: 'no side tilt and stepping straight forward' },
  touchStep: { side: 'tall, vertical torso', back: 'no side lean and the foot landing under the body' },
  highLeg:   { side: 'leg height and a tall torso', back: 'a straight finish at 12 o\'clock' },
  plantSkip: { side: 'how far the plant foot skips', back: 'which way the plant foot skips' },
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

export type CheckInputs = {
  kickingFoot: KickingFoot | null
  legLengthIn: number | null
  teeHeightIn: number | null
  /** Javelin measured by pose estimation on the side-view contact frame (undefined: no side contact frame). */
  javelin?: JavelinMeasure
  /** Plant skip measured by pose between the side Contact and Plant Skip frames (undefined: not measurable, e.g. camera moved). */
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
  return `heel ${teeHeightIn} in. behind the seam of the ball (${teeHeightIn}-in. tee)`
}
