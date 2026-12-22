// Checks that catch mis-marked moments before anything is sent for analysis.
// Pure functions (no DOM), so they run the same in the browser and in tests.
import { MOMENTS } from '@/lib/checks'
import type { PoseFrame } from '@/lib/pose'

/** A point in the video frame, 0..1 from the left / top. */
export type FramePoint = { x: number; y: number }

// ─── Timing ──────────────────────────────────────────────────────────────────
/** Backswing top to contact is about 0.1 s (Henry: 0.06 s); allow for marking a frame off. */
export const BACKSWING_TO_CONTACT_MAX_SEC = 0.15

export type MarkedMoment = { phase: string; timestampSec: number; skipped?: boolean }
export type TimingIssue = { phases: string[]; message: string }

/** Moments out of kick order, and a contact too far from the backswing top, within one clip. */
export function timingIssues(marks: MarkedMoment[]): TimingIssue[] {
  const t = (p: string) => marks.find(m => m.phase === p && !m.skipped)?.timestampSec
  const marked = MOMENTS.filter(p => t(p) !== undefined)
  const issues: TimingIssue[] = []
  for (let i = 1; i < marked.length; i++) {
    const prev = marked[i - 1], cur = marked[i]
    if ((t(cur) as number) <= (t(prev) as number) + 0.001) {
      issues.push({ phases: [prev, cur], message: `${cur} is marked at or before ${prev}. The moments must be in kick order.` })
    }
  }
  const top = t('Backswing Top'), contact = t('Contact')
  if (top !== undefined && contact !== undefined && contact > top && contact - top > BACKSWING_TO_CONTACT_MAX_SEC) {
    issues.push({
      phases: ['Backswing Top', 'Contact'],
      message: `Contact is ${(contact - top).toFixed(2)} s after Backswing Top. They are only about 0.1 s apart, so one of them is probably on the wrong frame.`,
    })
  }
  return issues
}

// ─── Pose at contact ─────────────────────────────────────────────────────────
/**
 * At contact both feet are at the ball: the plant foot beside it, the kicking foot on it.
 * Measured in torso lengths (shoulder mid to hip mid). On Henry's clip the contact frame
 * reads 0.3 and one frame either side 0.6-1.4; backswing top reads 1.6-2.0, touch step
 * about 3, high leg about 2.5.
 */
export const CONTACT_FOOT_MAX_TORSOS = 1.5

/** Why this frame doesn't look like contact, or null if it does (or pose can't tell). */
export function contactPoseProblem(f: PoseFrame | null, ball: FramePoint): string | null {
  if (!f) return null
  const P = (i: number) => ({ x: f.landmarks[i].x * f.width, y: f.landmarks[i].y * f.height })
  const mid = (a: number, b: number) => ({ x: (P(a).x + P(b).x) / 2, y: (P(a).y + P(b).y) / 2 })
  const sh = mid(11, 12), hip = mid(23, 24)
  const torso = Math.hypot(sh.x - hip.x, sh.y - hip.y)
  if (!(torso > 8)) return null
  const b = { x: ball.x * f.width, y: ball.y * f.height }
  // Each foot's nearest point (ankle, heel or toe) to the ball.
  const footDist = (ids: number[]) => Math.min(...ids.map(i => Math.hypot(P(i).x - b.x, P(i).y - b.y))) / torso
  const far = Math.max(footDist([27, 29, 31]), footDist([28, 30, 32]))
  if (far <= CONTACT_FOOT_MAX_TORSOS) return null
  return "This doesn't look like contact: one of your feet is still well away from the ball. At contact your plant foot is beside the ball and your kicking foot is on it."
}

// ─── Image comparisons (grayscale arrays, row by row) ───────────────────────
/** Mean absolute difference of two same-size grayscale patches (0-255). */
export function patchDiff(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
  return s / a.length
}

/**
 * How far the background shifted between two frames of the same clip, in pixels of the
 * small grayscale images given. Brute-force search for the best-matching shift; the
 * kicker covers a small part of the frame, so the background decides.
 */
export function cameraShift(a: ArrayLike<number>, b: ArrayLike<number>, w: number, h: number, maxDx = 40, maxDy = 12) {
  const score = (dx: number, dy: number) => {
    let s = 0, n = 0
    for (let y = Math.max(0, -dy); y < Math.min(h, h - dy); y += 1) {
      const ra = y * w, rb = (y + dy) * w
      for (let x = Math.max(0, -dx); x < Math.min(w, w - dx); x += 1) { s += Math.abs(a[ra + x] - b[rb + x + dx]); n++ }
    }
    return n > (w * h) / 3 ? s / n : Infinity
  }
  let best = { dx: 0, dy: 0, diff: score(0, 0) }
  const still = best.diff
  for (let dy = -maxDy; dy <= maxDy; dy++) {
    for (let dx = -maxDx; dx <= maxDx; dx++) {
      if (!dx && !dy) continue
      const d = score(dx, dy)
      if (d < best.diff) best = { dx, dy, diff: d }
    }
  }
  return { dx: best.dx, dy: best.dy, diff: best.diff, stillDiff: still }
}

/**
 * True when the camera clearly moved: the background shifted by at least 1.25% of the width
 * sideways (2 px at 160 px wide, about 4-5 in. when the frame spans 10 yards) or 3% of the
 * height, and that shift matches the background clearly better than no shift. Tested on
 * Henry's clips: still clips read 0-2 px, his panning clip 20+ px, handheld wobble 2-3 px.
 */
export function cameraMoved(a: ArrayLike<number>, b: ArrayLike<number>, w: number, h: number): boolean {
  const s = cameraShift(a, b, w, h)
  const big = Math.abs(s.dx) >= Math.max(2, w * 0.0125) || Math.abs(s.dy) >= Math.max(3, h * 0.03)
  return big && s.diff < s.stillDiff * 0.8
}
