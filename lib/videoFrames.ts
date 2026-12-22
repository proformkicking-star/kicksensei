// Browser helpers for reading frames out of the kicker's video: finding the moment of
// contact from the ball, and spotting a camera that moved. The comparisons themselves
// live in lib/momentChecks.ts.
import { cameraMoved, patchDiff, type FramePoint } from '@/lib/momentChecks'

let canvas: HTMLCanvasElement | null = null
function ctx2d(w: number, h: number): CanvasRenderingContext2D {
  if (!canvas) canvas = document.createElement('canvas')
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  return canvas.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings)!
}

/** Grayscale copy of part of an image or video frame, scaled to ow x oh. */
function grayOf(src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, ow: number, oh: number): Float32Array {
  const c = ctx2d(ow, oh)
  c.drawImage(src, sx, sy, sw, sh, 0, 0, ow, oh)
  const px = c.getImageData(0, 0, ow, oh).data
  const out = new Float32Array(ow * oh)
  for (let i = 0; i < out.length; i++) out[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]
  return out
}

/** Seek and wait until the new frame can be drawn. */
export function seekVideo(vid: HTMLVideoElement, t: number): Promise<void> {
  const target = Math.max(0, Math.min(t, Number.isFinite(vid.duration) ? vid.duration : t))
  return new Promise(resolve => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      vid.removeEventListener('seeked', finish)
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, 2500)
    vid.addEventListener('seeked', finish)
    vid.currentTime = target
  })
}

export type ContactSnap = {
  /** Time to show: the middle of the first frame where the ball has been hit. */
  time: number
  /** Length of one video frame in seconds (1/30 for normal video, shorter for slow motion). */
  framePeriod: number
}

/**
 * Template-match cutoff (mean gray difference, 0-255): above it the ball is no longer there.
 * It rises with the clip's own frame-to-frame noise before contact (1.5x the largest still
 * difference + 5, capped at 23 so a plant foot landing beside the ball can't hide contact).
 * Tuned on Henry's clips: IMG_4353 (camera pans through contact) still frames 6-16, contact
 * 18-36, ball gone 34-47; IMG_4343 (still camera, wide) still 6-15, contact 26-27, gone 32-40.
 */
export const BALL_GONE_DIFF = 18
/** Template size as a fraction of the frame's long side (a football on the tee, filmed from 5-10 yards). */
export const BALL_SIZE_FRAC = 0.03

/**
 * Finds the first frame after `fromT` where the ball the kicker tapped is no longer where it
 * was: the foot covering it at contact, or the ball gone. The ball is tracked frame to frame
 * within a small search area, so a camera that follows the kicker doesn't count as the ball
 * moving. Searches up to `toT`; returns null if the ball never changes there.
 */
export async function findContactFrame(
  vid: HTMLVideoElement, ball: FramePoint, fromT: number, toT: number,
  onSample?: (t: number, diff: number) => void,
  tune: { sizeFrac?: number; goneDiff?: number; scanAll?: boolean } = {},
): Promise<ContactSnap | null> {
  const vw = vid.videoWidth, vh = vid.videoHeight
  if (!vw || !vh || !(toT > fromT)) return null
  const goneDiff = tune.goneDiff ?? BALL_GONE_DIFF
  // Template: a square about the size of a football on the tee, centred where the kicker tapped.
  const N = 16, K = 3
  const side = Math.max(12, Math.round((tune.sizeFrac ?? BALL_SIZE_FRAC) * Math.max(vw, vh)))
  const scale = side / N
  const area = side * K
  let cx = ball.x * vw, cy = ball.y * vh
  const grabArea = () => {
    const ax = Math.max(0, Math.min(vw - area, Math.round(cx - area / 2)))
    const ay = Math.max(0, Math.min(vh - area, Math.round(cy - area / 2)))
    return { ax, ay, px: grayOf(vid, ax, ay, area, area, N * K, N * K) }
  }
  await seekVideo(vid, fromT)
  const tpl = (() => {
    const { ax, ay, px } = grabArea()
    const ox = Math.round((cx - side / 2 - ax) / scale), oy = Math.round((cy - side / 2 - ay) / scale)
    const t = new Float32Array(N * N)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) t[y * N + x] = px[(oy + y) * N * K + ox + x]
    return t
  })()
  /** Best match of the ball in the current frame: its difference, and where it is. */
  const match = () => {
    const { ax, ay, px } = grabArea()
    let best = { d: Infinity, x: 0, y: 0 }
    const W = N * K
    for (let oy = 0; oy <= W - N; oy++) {
      for (let ox = 0; ox <= W - N; ox++) {
        let s = 0
        for (let y = 0; y < N && s < best.d * N * N; y++) {
          const r = (oy + y) * W + ox
          for (let x = 0; x < N; x++) s += Math.abs(px[r + x] - tpl[y * N + x])
        }
        const d = s / (N * N)
        if (d < best.d) best = { d, x: ax + (ox + N / 2) * scale, y: ay + (oy + N / 2) * scale }
      }
    }
    return best
  }
  /** Seek to t; true if the ball is gone or covered. Follows the ball while it's still there. */
  let stillMax = 0
  const gone = async (t: number) => {
    await seekVideo(vid, t)
    const m = match()
    onSample?.(t, m.d)
    if (m.d > Math.max(goneDiff, 1.5 * Math.min(stillMax, 12) + 5) && !tune.scanAll) return true
    stillMax = Math.max(stillMax, m.d)
    cx = m.x; cy = m.y
    return false
  }

  // Coarse pass at 1/60 s, then refine at 1/240 s (slow-motion clips have more frames).
  let hit = -1, lastStill = { t: fromT, cx, cy }
  for (let t = fromT + 1 / 60; t <= toT + 1e-6; t += 1 / 60) {
    if (await gone(t)) { hit = t; break }
    lastStill = { t, cx, cy }
  }
  if (hit < 0) return null
  cx = lastStill.cx; cy = lastStill.cy
  let first = hit
  for (let t = lastStill.t + 1 / 240; t < hit - 1e-6; t += 1 / 240) {
    if (await gone(t)) { first = t; break }
  }

  // Frame length: right after contact every real frame differs, so count the changes.
  const thumb = () => grayOf(vid, 0, 0, vw, vh, 32, 18)
  await seekVideo(vid, first)
  let prev = thumb()
  const starts = [first]
  for (let t = first + 1 / 240; t <= first + 0.1; t += 1 / 240) {
    await seekVideo(vid, t)
    const cur = thumb()
    if (patchDiff(cur, prev) > 0.6) starts.push(t)
    prev = cur
  }
  const gaps = starts.slice(1).map((t, i) => t - starts[i]).sort((a, b) => a - b)
  const period = gaps.length >= 2 ? gaps[Math.floor(gaps.length / 2)] : 1 / 30
  const framePeriod = Math.min(1 / 24, Math.max(1 / 240, period))
  return { time: first + framePeriod / 2 - 1 / 480, framePeriod }
}

/** Small grayscale version of a captured frame, for comparing backgrounds. */
async function grayFromDataUrl(url: string, w = 160): Promise<{ data: Float32Array; w: number; h: number }> {
  const img = new Image()
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('image')); img.src = url })
  const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth))
  return { data: grayOf(img, 0, 0, img.naturalWidth, img.naturalHeight, w, h), w, h }
}

/** Did the camera move between two captured frames of the same clip? null if unknown. */
export async function cameraMovedBetween(aUrl: string, bUrl: string): Promise<boolean | null> {
  try {
    const [a, b] = await Promise.all([grayFromDataUrl(aUrl), grayFromDataUrl(bUrl)])
    if (a.w !== b.w || a.h !== b.h) return null
    return cameraMoved(a.data, b.data, a.w, a.h)
  } catch {
    return null
  }
}
