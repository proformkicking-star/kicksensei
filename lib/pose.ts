// Pose-based measurements (MediaPipe Pose Landmarker, 33 body points per person).
//
// The browser runs the pose model on the kicker's side-view Contact frame and sends
// the points; the measurement and grading here run on the server, so the numbers
// the AI is given are measured, not estimated.
//
// Javelin (Coach Mike, 2026-12-21): the shaft runs from the kicking-side shoulder /
// base of the neck, through the hip, to the plant knee.
//   lean     = angle of the shoulder -> plant knee line off vertical (correct 32-42 deg)
//   hip bend = angle at the hip between shoulder-hip and hip-knee (180 = straight shaft)
// Measured with the Full pose model (lib/poseClient.ts) on Mike's two javelin reference photos:
// 39.5 and 41.3 deg (his ~37; the Heavy model read 37.7 and 39.1), hip 174-179.

import type { Grade, KickingFoot } from '@/lib/checks'

/** One body point, normalized to the image (0-1), as MediaPipe returns it. */
export type Landmark = { x: number; y: number; visibility?: number }
/** One person's 33 points plus the size of the image they came from (needed for true angles). */
export type PoseFrame = { landmarks: Landmark[]; width: number; height: number }

// MediaPipe Pose indices.
const L_SHOULDER = 11, R_SHOULDER = 12, L_HIP = 23, R_HIP = 24, L_KNEE = 25, R_KNEE = 26
const L_ANKLE = 27, R_ANKLE = 28, L_HEEL = 29, R_HEEL = 30, L_TOE = 31, R_TOE = 32

/** Points below this visibility are treated as guesses (blur, hidden): the javelin is not graded. */
export const POSE_MIN_VISIBILITY = 0.5

/**
 * Side-on check. At contact the plant foot points at the target, so filmed square from the
 * side it looks long (heel-to-toe across the picture 0.39-0.69 of the shin on Mike's side
 * photos and Henry's side clip); filmed from behind, in front or at an angle it shrinks
 * (Mike's back photos 0.04-0.31, Henry's angled IMG_4343 0.26). Below this, angles and
 * distances along the kick can't be read off the picture.
 */
export const SIDE_ON_MIN_FOOT = 0.35

/** Horizontal heel-to-toe length over shin length for one foot, or null if the foot isn't clearly seen. */
function sideOnRatio(f: PoseFrame, s: { knee: number; ankle: number; heel: number; toe: number }): number | null {
  const knee = px(f, s.knee), ankle = px(f, s.ankle), heel = px(f, s.heel), toe = px(f, s.toe)
  if (Math.min(ankle.v, heel.v, toe.v) < POSE_MIN_VISIBILITY) return null
  const shin = Math.hypot(knee.x - ankle.x, knee.y - ankle.y)
  return shin > 5 ? Math.abs(toe.x - heel.x) / shin : null
}

export const JAVELIN_BANDS = {
  target: 37,
  correctMin: 32, correctMax: 42,
  /** Under this: too upright. Over overAbove: over-leaning. Between the edges: close. */
  uprightBelow: 30, overAbove: 45,
  /** Hip bend under this many degrees = bent shaft (Mike's references measure 178-180). Starting value: tune with real kicks. */
  bentBelow: 165,
} as const

export type JavelinMeasure =
  | { ok: true; leanDeg: number; hipBendDeg: number; leaningBack: boolean; plantSide: 'left' | 'right'; minVisibility: number }
  | { ok: false; reason: 'low_confidence' | 'no_person' | 'not_measured' | 'not_side_on'; minVisibility?: number }

type Pt = { x: number; y: number; v: number }

const px = (f: PoseFrame, i: number): Pt => {
  const l = f.landmarks[i]
  return { x: l.x * f.width, y: l.y * f.height, v: typeof l.visibility === 'number' ? l.visibility : 0 }
}
const degOffVertical = (top: Pt, bottom: Pt) => (Math.atan2(Math.abs(top.x - bottom.x), bottom.y - top.y) * 180) / Math.PI
const angleAt = (a: Pt, b: Pt, c: Pt) => {
  const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y }
  const cos = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y))
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI
}
const round1 = (n: number) => Math.round(n * 10) / 10

/** Checks a pose frame from the browser: 33 finite points and a sane image size. */
export function cleanPoseFrame(v: unknown): PoseFrame | null {
  const f = v as PoseFrame
  if (!f || !Array.isArray(f.landmarks) || f.landmarks.length !== 33) return null
  const w = Number(f.width), h = Number(f.height)
  if (!(w > 0 && h > 0 && w <= 8192 && h <= 8192)) return null
  const landmarks = f.landmarks.map(l => ({ x: Number(l?.x), y: Number(l?.y), visibility: Number(l?.visibility) }))
  if (landmarks.some(l => !Number.isFinite(l.x) || !Number.isFinite(l.y) || !Number.isFinite(l.visibility))) return null
  return { landmarks, width: w, height: h }
}

/** Measures the javelin on a side-view contact frame. */
export function measureJavelin(f: PoseFrame | null, kickingFoot: KickingFoot | null): JavelinMeasure {
  if (!f) return { ok: false, reason: 'no_person' }

  // Plant leg: at contact the plant foot is on the ground, so its ankle is lower in the
  // image than the kicking foot's. If they're level, fall back to the profile's kicking foot.
  const la = px(f, L_ANKLE), ra = px(f, R_ANKLE)
  const plantSide: 'left' | 'right' = Math.abs(la.y - ra.y) > 0.04 * f.height
    ? (la.y > ra.y ? 'left' : 'right')
    : (kickingFoot === 'left' ? 'right' : 'left')
  const P = plantSide === 'left'
    ? { hip: L_HIP, knee: L_KNEE, heel: L_HEEL, toe: L_TOE, ankle: L_ANKLE }
    : { hip: R_HIP, knee: R_KNEE, heel: R_HEEL, toe: R_TOE, ankle: R_ANKLE }
  const knee = px(f, P.knee), hip = px(f, P.hip)

  // Direction of the kick in the image (+1 = toward the right): the plant toes point at the target.
  const toe = px(f, P.toe), heel = px(f, P.heel)
  const hipMid = { x: (px(f, L_HIP).x + px(f, R_HIP).x) / 2 }
  const dir = Math.abs(toe.x - heel.x) > 2 ? Math.sign(toe.x - heel.x) : Math.sign(px(f, P.ankle).x - hipMid.x) || -1

  // Kicking-side shoulder = the one further back from the target (Mike's line runs to it).
  const ls = px(f, L_SHOULDER), rs = px(f, R_SHOULDER)
  const shoulder = (ls.x - rs.x) * dir < 0 ? ls : rs

  const minVisibility = Math.min(shoulder.v, hip.v, knee.v)
  if (minVisibility < POSE_MIN_VISIBILITY) return { ok: false, reason: 'low_confidence', minVisibility: round1(minVisibility * 100) / 100 }
  // An angled camera bends the lean; only measured when filmed square from the side
  // (when the plant foot is too hidden to tell, the measurement goes ahead).
  const side = sideOnRatio(f, P)
  if (side !== null && side < SIDE_ON_MIN_FOOT) return { ok: false, reason: 'not_side_on' }

  return {
    ok: true,
    leanDeg: round1(degOffVertical(shoulder, knee)),
    hipBendDeg: round1(angleAt(shoulder, hip, knee)),
    leaningBack: (shoulder.x - knee.x) * dir < 0,
    plantSide,
    minVisibility: Math.round(minVisibility * 100) / 100,
  }
}

export type JavelinGrade = {
  grade: Grade
  score: number
  /** upright / close / over / forward / bent, or null when correct. */
  fault: 'upright' | 'close-upright' | 'close-over' | 'over' | 'forward' | 'bent' | null
  measure: string
}

/** Mike's bands: correct 32-42 deg leaning back with a straight shaft. */
export function gradeJavelin(m: Extract<JavelinMeasure, { ok: true }>): JavelinGrade {
  const B = JAVELIN_BANDS
  const lean = Math.round(m.leanDeg), bend = Math.round(m.hipBendDeg)
  const measure = m.leaningBack
    ? `Measured lean ${lean}° off vertical (correct ${B.correctMin}–${B.correctMax}°), hip bend ${bend}° (straight is about 180°)`
    : `Measured lean ${lean}° FORWARD of vertical (should lean back ${B.correctMin}–${B.correctMax}°), hip bend ${bend}°`
  if (!m.leaningBack) return { grade: 'Needs work', score: 50, fault: 'forward', measure }

  let res: JavelinGrade
  if (lean >= B.correctMin && lean <= B.correctMax) res = { grade: 'Correct', score: Math.round(95 - 2 * Math.abs(lean - B.target)), fault: null, measure }
  else if (lean < B.correctMin && lean >= B.uprightBelow) res = { grade: 'Needs work', score: 76, fault: 'close-upright', measure }
  else if (lean > B.correctMax && lean <= B.overAbove) res = { grade: 'Needs work', score: 76, fault: 'close-over', measure }
  else if (lean < B.uprightBelow) res = { grade: 'Needs work', score: Math.max(45, Math.round(70 - 2 * (B.uprightBelow - lean))), fault: 'upright', measure }
  else res = { grade: 'Needs work', score: Math.max(45, Math.round(70 - 2 * (lean - B.overAbove))), fault: 'over', measure }

  // A bent shaft is a miss even when the lean angle is in range.
  if (bend < B.bentBelow) res = { grade: 'Needs work', score: Math.min(res.score, 68), fault: 'bent', measure }
  return res
}

/** Plain-language description of a javelin result, for the AI prompt and as fallback text. */
export function javelinFaultText(g: JavelinGrade): string {
  switch (g.fault) {
    case null: return 'the shaft is in Mike\'s correct range and straight'
    case 'close-upright': return 'slightly too upright, just under Mike\'s correct range'
    case 'close-over': return 'leaning back slightly too far, just over Mike\'s correct range'
    case 'upright': return 'too upright: not enough lean back'
    case 'over': return 'over-leaning: leaning back too far'
    case 'forward': return 'leaning forward over the ball instead of back'
    case 'bent': return 'the shaft is bent at the hip (folding at the waist or the hip out of line)'
  }
}

// ─── Plant skip ──────────────────────────────────────────────────────────────
// How far the plant foot travels forward (along the kick) between the Contact frame and the
// Plant Skip frame (side view, camera still). Pixels become inches through the plant leg:
// hip joint to ankle is about 0.82 of leg length measured floor to waistline (hip joint
// ~0.49 of stature, waistline ~0.60), summed segment by segment so a bent knee doesn't
// shorten it.

export const SKIP_BANDS = {
  /** Under this is a short skip (Needs work). Not a target: see `reference`. */
  correctMin: 12,
  /** Coach Mike's coaching reference: about 18-24 in. A guide, never a pass/fail line, and more is not better. */
  reference: [18, 24],
  /** 8-12 in.: a short skip. */
  shortMin: 8,
  /** Under this the foot didn't really move: no skip (measurement noise is about 2-3 in.). */
  noSkipBelow: 3,
} as const
/** Hip-joint-to-ankle length as a fraction of leg length (floor to waistline). */
const HIP_TO_ANKLE_OF_LEG = 0.82
/** Used when the kicker hasn't entered a leg length (an average high-school kicker). */
export const DEFAULT_LEG_LENGTH_IN = 36

export type SkipMeasure =
  | { ok: true; skipIn: number; legLengthAssumed: boolean; minVisibility: number }
  | { ok: false; reason: 'low_confidence' | 'no_person' | 'not_measured' | 'not_side_on'; minVisibility?: number }

type FootIds = { hip: number; knee: number; ankle: number; heel: number; toe: number }
const LEFT: FootIds = { hip: L_HIP, knee: L_KNEE, ankle: L_ANKLE, heel: L_HEEL, toe: L_TOE }
const RIGHT: FootIds = { hip: R_HIP, knee: R_KNEE, ankle: R_ANKLE, heel: R_HEEL, toe: R_TOE }
const footX = (f: PoseFrame, s: FootIds) => (px(f, s.ankle).x + px(f, s.heel).x + px(f, s.toe).x) / 3
const footY = (f: PoseFrame, s: FootIds) => Math.max(px(f, s.ankle).y, px(f, s.heel).y, px(f, s.toe).y)
const footVis = (f: PoseFrame, s: FootIds) => Math.min(px(f, s.ankle).v, px(f, s.heel).v, px(f, s.toe).v)
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * Measures the plant foot skip from the side: Contact frame and Plant Skip frame of the
 * same still-camera clip (same image size). Positive = forward, along the kick.
 */
export function measurePlantSkip(
  contact: PoseFrame | null, skip: PoseFrame | null, kickingFoot: KickingFoot | null, legLengthIn: number | null,
): SkipMeasure {
  if (!contact || !skip) return { ok: false, reason: 'no_person' }
  if (contact.width !== skip.width || contact.height !== skip.height) return { ok: false, reason: 'not_measured' }

  // Plant foot at contact, and the kick direction, as for the javelin.
  const la = px(contact, L_ANKLE), ra = px(contact, R_ANKLE)
  const plantSide: 'left' | 'right' = Math.abs(la.y - ra.y) > 0.04 * contact.height
    ? (la.y > ra.y ? 'left' : 'right')
    : (kickingFoot === 'left' ? 'right' : 'left')
  const P = plantSide === 'left' ? LEFT : RIGHT
  const toe = px(contact, P.toe), heel = px(contact, P.heel)
  const hipMidX = (px(contact, L_HIP).x + px(contact, R_HIP).x) / 2
  const dir = Math.abs(toe.x - heel.x) > 2 ? Math.sign(toe.x - heel.x) : Math.sign(px(contact, P.ankle).x - hipMidX) || -1

  // Plant foot in the Skip frame: same side, unless that foot is clearly in the air and the
  // other is on the ground (left/right labels can swap between frames from the side; the
  // marked Plant Skip frame shows the plant foot landed).
  let S = P
  const other = P === LEFT ? RIGHT : LEFT
  if (footY(skip, P) < footY(skip, other) - 0.06 * skip.height) S = other

  const minVisibility = Math.min(px(contact, P.hip).v, px(contact, P.knee).v, footVis(contact, P), footVis(skip, S))
  if (minVisibility < POSE_MIN_VISIBILITY) return { ok: false, reason: 'low_confidence', minVisibility: Math.round(minVisibility * 100) / 100 }
  // Only the movement across the picture is measured, so the camera must be square to the
  // side: from an angle, sideways drift would read as forward or backward.
  const side = sideOnRatio(contact, P)
  if (side === null || side < SIDE_ON_MIN_FOOT) return { ok: false, reason: 'not_side_on' }

  const legPx = dist(px(contact, P.hip), px(contact, P.knee)) + dist(px(contact, P.knee), px(contact, P.ankle))
  if (!(legPx > 10)) return { ok: false, reason: 'not_measured' }
  const leg = legLengthIn && legLengthIn > 0 ? legLengthIn : DEFAULT_LEG_LENGTH_IN
  const inchesPerPx = (HIP_TO_ANKLE_OF_LEG * leg) / legPx
  const skipIn = (footX(skip, S) - footX(contact, P)) * dir * inchesPerPx
  return { ok: true, skipIn: round1(skipIn), legLengthAssumed: !(legLengthIn && legLengthIn > 0), minVisibility: Math.round(minVisibility * 100) / 100 }
}

export type SkipGrade = { grade: Grade; score: number; fault: 'none' | 'short' | 'close' | null; measure: string }

/**
 * Plant Foot Skip Distance (decision B1, 2026-12-25): under 12 in. forward is a short skip
 * (Needs work); 12 in. or more is Correct, and every Correct skip gets the same score, so a
 * longer skip never scores higher. Each skip is described against Coach Mike's 18-24 in.
 * reference. Inches are reported only when calibrated by the kicker's leg length.
 */
export function gradePlantSkip(m: Extract<SkipMeasure, { ok: true }>): SkipGrade {
  const B = SKIP_BANDS
  const d = Math.round(m.skipIn)
  const ref = `Coach Mike's reference: about ${B.reference[0]}-${B.reference[1]} in., a guide, not a pass/fail line`
  const where = d < B.reference[0] ? 'shorter than' : d > B.reference[1] ? 'longer than' : 'within'
  const note = ' Add your leg length in your profile for a measurement in inches.'
  if (m.skipIn < B.noSkipBelow) {
    const what = m.legLengthAssumed ? 'the plant foot did not move forward' : m.skipIn <= -B.noSkipBelow ? `the plant foot moved back about ${-d} in.` : `about ${Math.max(0, d)} in.`
    return { grade: 'Needs work', score: 50, fault: 'none', measure: `Measured skip: ${what}, no forward skip (${ref}).${m.legLengthAssumed ? note : ''}` }
  }
  if (m.skipIn >= B.correctMin) {
    const measure = m.legLengthAssumed
      ? `A clear forward skip (${ref}).${note}`
      : `Measured skip about ${d} in., ${where} ${ref.replace("Coach Mike's reference: ", "Coach Mike's ")}.`
    return { grade: 'Correct', score: 88, fault: null, measure }
  }
  const measure = m.legLengthAssumed
    ? `A short forward skip (${ref}).${note}`
    : `Measured skip about ${d} in., shorter than Coach Mike's ${B.reference[0]}-${B.reference[1]} in. reference.`
  if (m.skipIn >= B.shortMin) return { grade: 'Needs work', score: Math.round(72 + (m.skipIn - B.shortMin) * 1.5), fault: 'close', measure }
  return { grade: 'Needs work', score: Math.round(55 + (m.skipIn - B.noSkipBelow) * 2.5), fault: 'short', measure }
}

/** Plain-language description of a skip result, for the AI prompt and as fallback text. */
export function plantSkipFaultText(g: SkipGrade): string {
  switch (g.fault) {
    case null: return 'a clear forward skip, the natural result of momentum carrying through the kick'
    case 'close': return 'a forward skip, but a short one'
    case 'short': return 'only a very short forward skip'
    case 'none': return 'no forward skip: the plant foot stays on its spot after contact'
  }
}

// ─── AI Vision overlay (display only) ────────────────────────────────────────────────
// Which points the measurements above used, so the results screen can draw them. These pick
// the same points the same way as measureJavelin / measurePlantSkip; they never grade anything.

export type OverlayPt = { x: number; y: number }
const toPt = (p: Pt): OverlayPt => ({ x: p.x, y: p.y })

/** Body points drawn as dots (shoulders, elbows, wrists, hips, knees, ankles, heels, toes). */
export const OVERLAY_JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32] as const
/** Faint lines joining them. */
export const OVERLAY_BONES: readonly [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31], [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
]

/** Pixel position of a body point, or null when the model isn't confident about it. */
export function overlayPoint(f: PoseFrame, i: number): OverlayPt | null {
  const p = px(f, i)
  return p.v >= POSE_MIN_VISIBILITY ? toPt(p) : null
}

/** The javelin's three points (kicking-side shoulder, plant hip, plant knee) and the plant foot, on the Contact frame. */
export function javelinOverlay(f: PoseFrame, kickingFoot: KickingFoot | null) {
  const la = px(f, L_ANKLE), ra = px(f, R_ANKLE)
  const plantSide: 'left' | 'right' = Math.abs(la.y - ra.y) > 0.04 * f.height
    ? (la.y > ra.y ? 'left' : 'right')
    : (kickingFoot === 'left' ? 'right' : 'left')
  const P = plantSide === 'left' ? LEFT : RIGHT
  const toe = px(f, P.toe), heel = px(f, P.heel)
  const hipMid = { x: (px(f, L_HIP).x + px(f, R_HIP).x) / 2 }
  const dir = Math.abs(toe.x - heel.x) > 2 ? Math.sign(toe.x - heel.x) : Math.sign(px(f, P.ankle).x - hipMid.x) || -1
  const ls = px(f, L_SHOULDER), rs = px(f, R_SHOULDER)
  const shoulder = (ls.x - rs.x) * dir < 0 ? ls : rs
  return {
    shoulder: toPt(shoulder), hip: toPt(px(f, P.hip)), knee: toPt(px(f, P.knee)),
    foot: { x: footX(f, P), y: footY(f, P) },
    footVisible: footVis(f, P) >= POSE_MIN_VISIBILITY,
  }
}

/** The plant foot at Contact and where it landed on the Plant Skip frame (same still camera). */
export function skipOverlay(contact: PoseFrame, skip: PoseFrame, kickingFoot: KickingFoot | null) {
  const la = px(contact, L_ANKLE), ra = px(contact, R_ANKLE)
  const plantSide: 'left' | 'right' = Math.abs(la.y - ra.y) > 0.04 * contact.height
    ? (la.y > ra.y ? 'left' : 'right')
    : (kickingFoot === 'left' ? 'right' : 'left')
  const P = plantSide === 'left' ? LEFT : RIGHT
  let S = P
  const other = P === LEFT ? RIGHT : LEFT
  if (footY(skip, P) < footY(skip, other) - 0.06 * skip.height) S = other
  return {
    from: { x: footX(contact, P), y: footY(contact, P) },
    to: { x: footX(skip, S), y: footY(skip, S) },
    visible: footVis(contact, P) >= POSE_MIN_VISIBILITY && footVis(skip, S) >= POSE_MIN_VISIBILITY,
  }
}

// ─── AI Vision on every frame (display only) ─────────────────────────────────

/** The kicking leg on a frame where it is raised (Backswing Top, High Leg): the higher ankle, else the kicking foot. */
export function raisedLegSide(f: PoseFrame, kickingFoot: KickingFoot | null): 'left' | 'right' {
  const la = px(f, L_ANKLE), ra = px(f, R_ANKLE)
  if (la.v >= POSE_MIN_VISIBILITY && ra.v >= POSE_MIN_VISIBILITY && Math.abs(la.y - ra.y) > 0.04 * f.height) return la.y < ra.y ? 'left' : 'right'
  return kickingFoot === 'left' ? 'left' : 'right'
}

/** MediaPipe ids of one leg: hip, knee, ankle, heel, toe. */
export const legIds = (side: 'left' | 'right') => (side === 'left' ? LEFT : RIGHT)

/** Body points kept with a saved frame: only the ones AI Vision draws (head, arms, torso, legs, feet). */
export const SAVED_JOINTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32] as const

/** A frame's body points as saved (kick_frame_analyses.pose): about 0.5 KB. */
export type SavedPose = { w: number; h: number; p: Record<string, [number, number, number]>; ball?: [number, number]; moved?: true }

const r3 = (n: number) => Math.round(n * 1000) / 1000

export function packPose(f: PoseFrame, extra: { ball?: { x: number; y: number } | null; cameraMoved?: boolean } = {}): SavedPose {
  const p: SavedPose['p'] = {}
  for (const i of SAVED_JOINTS) {
    const l = f.landmarks[i]
    if (l && Number.isFinite(l.x) && Number.isFinite(l.y)) p[i] = [r3(l.x), r3(l.y), Math.round((l.visibility ?? 0) * 100) / 100]
  }
  return {
    w: Math.round(f.width), h: Math.round(f.height), p,
    ...(extra.ball ? { ball: [r3(extra.ball.x), r3(extra.ball.y)] as [number, number] } : {}),
    ...(extra.cameraMoved ? { moved: true as const } : {}),
  }
}

/** A saved frame's points back as a PoseFrame (points not saved count as unseen). */
export function unpackPose(v: unknown): { frame: PoseFrame; ball: { x: number; y: number } | null; cameraMoved: boolean } | null {
  const s = v as SavedPose | null
  if (!s || typeof s !== 'object' || !(s.w > 0) || !(s.h > 0) || !s.p || typeof s.p !== 'object') return null
  const landmarks: Landmark[] = Array.from({ length: 33 }, (_, i) => {
    const q = s.p[i]
    return Array.isArray(q) ? { x: Number(q[0]), y: Number(q[1]), visibility: Number(q[2]) } : { x: 0, y: 0, visibility: 0 }
  })
  const ball = Array.isArray(s.ball) ? { x: Number(s.ball[0]), y: Number(s.ball[1]) } : null
  return { frame: { landmarks, width: s.w, height: s.h }, ball, cameraMoved: s.moved === true }
}
