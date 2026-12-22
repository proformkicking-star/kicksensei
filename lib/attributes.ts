// The 10 Pro Form attributes (see lib/ai/knowledgeBase.ts), in root-cause order.
// Analyses saved with version 2 use these; older kicks use the legacy 5-section
// format (approach / plantFoot / hipRotation / followThrough / contactTiming).

export const ATTRIBUTES = [
  { key: 'lineup',         name: 'Lineup',                              short: 'LNP' },
  { key: 'stance',         name: 'Stance',                              short: 'STN' },
  { key: 'steps',          name: 'Steps / Approach',                    short: 'STP' },
  { key: 'tallBody',       name: 'Tall Body',                           short: 'TAL' },
  { key: 'backswing',      name: 'Backswing',                           short: 'BSW' },
  { key: 'approachSpeed',  name: 'Approach Speed',                      short: 'SPD' },
  { key: 'plantFoot',      name: 'Plant Foot',                          short: 'PLT' },
  { key: 'ballContact',    name: 'Ball Contact',                        short: 'CON' },
  { key: 'javelin',        name: 'Javelin (Body Position at Impact)',   short: 'JAV' },
  { key: 'followThrough',  name: 'Follow-Through',                      short: 'FLW' },
] as const

export type AttributeKey = (typeof ATTRIBUTES)[number]['key']
export const ATTRIBUTE_KEYS = ATTRIBUTES.map(a => a.key) as AttributeKey[]
/** Attributes a follow-through fault can be traced back to (everything before it). */
export const CAUSE_KEYS = ATTRIBUTE_KEYS.filter(k => k !== 'followThrough')

export const NOT_VISIBLE_TEXT = 'Not visible from this angle'

// ─── Camera angles (from the knowledge base's detection notes) ───────────────
export const CAMERA_ANGLES = ['behind', 'side', 'front', 'overhead'] as const
export type CameraAngle = (typeof CAMERA_ANGLES)[number]
export const ANGLE_PHRASE: Record<CameraAngle, string> = {
  behind: 'from behind', side: 'from the side', front: 'from the front', overhead: 'from overhead',
}

/**
 * Hard rule: an attribute can only be scored when the clip includes one of these
 * angles. The first angle listed is the one recommended to unlock it.
 */
export const REQUIRED_ANGLES: Record<AttributeKey, readonly CameraAngle[]> = {
  lineup:        ['behind', 'overhead'],          // count steps back and over (lineup must be in the clip)
  stance:        ['side'],                        // rock, torso angle, weight on the front foot
  steps:         ['behind', 'overhead', 'front'], // path straightness, foot flare
  tallBody:      ['side'],                        // torso angle at each step
  backswing:     ['side'],                        // how far the foot travels behind the body
  approachSpeed: ['side', 'behind', 'front', 'overhead'], // step timing across several approach frames
  plantFoot:     ['behind', 'front', 'side'],     // width: behind/front; depth + heel weight: side
  ballContact:   ['behind', 'front'],             // swing path vs approach line, panel
  javelin:       ['side'],                        // knee-hip-neck line at contact
  followThrough: ['side', 'behind'],              // landing spot and final orientation
}
/** Plant Foot is judged in parts: which part each angle shows. */
export const PLANT_FOOT_PARTS = {
  width: ['behind', 'front'] as readonly CameraAngle[],
  depth: ['side'] as readonly CameraAngle[],
}
export const NO_VIDEO_TEXT = 'Not visible (no video)'

export type Rating = 'Good' | 'Needs work' | 'Fix this'

export type AttributeResult = {
  key: AttributeKey
  name: string
  /** false = could not be judged from the footage; score is null and it is left out of the overall score. */
  visible: boolean
  score: number | null
  rating: Rating | null
  seen: string
  /** Empty string when there is no fault. */
  fault: string
  fix: string
  /** Follow-Through only: the earlier attribute that caused it. */
  causedBy?: AttributeKey | null
  /** Not visible: why (e.g. "Needs a side view"). Plant Foot: which part could not be judged. */
  note?: string
}

/** One frame tip. "Not scored": nothing this frame shows can be judged from the camera angle. */
export type PhaseAnalysis = { phase: string; whatLooksCorrect: string; whatNeedsWork: string; actionableFix: string; rating: Rating | 'Not scored' }

export type AnalysisV2 = {
  version: 2
  attributes: AttributeResult[]
  topFix: string
  topFixKey: AttributeKey | null
  topFixDetail: string
  strength: string
  strengthDetail: string
  /** Overall technique score; null when nothing could be scored (no video). */
  techniqueScore: number | null
  score: number | null
  ovr: number | null
  /** Camera angles detected in the clip. */
  angles?: CameraAngle[]
  /** How to film to unlock the attributes that could not be judged. */
  unlockTips?: string[]
  /** true when the analysis had no video at all. */
  noVideo?: boolean
  videoAnalyzed?: boolean
  phaseAnalyses?: PhaseAnalysis[]
}

export const attributeName = (key: string | null | undefined) =>
  ATTRIBUTES.find(a => a.key === key)?.name ?? ''

export function ratingFromScore(score: number): Rating {
  return score >= 80 ? 'Good' : score >= 60 ? 'Needs work' : 'Fix this'
}

export function isV2Analysis(a: any): a is AnalysisV2 {
  return !!a && a.version === 2 && Array.isArray(a.attributes)
}

/** { lineup: 82, stance: null, ... } for the kicks.attribute_scores column and charts. */
export function attributeScoreMap(a: AnalysisV2): Record<AttributeKey, number | null> {
  return Object.fromEntries(a.attributes.map(x => [x.key, x.visible ? x.score : null])) as Record<AttributeKey, number | null>
}
