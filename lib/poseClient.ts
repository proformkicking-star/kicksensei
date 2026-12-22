// Browser-side pose detection (MediaPipe Pose Landmarker). Finds the kicker's 33 body
// points in a frame; the server measures and grades them (lib/pose.ts).
//
// The runtime (public/mediapipe/<version>/wasm) and the model (public/models) are served
// by the app itself. The model is downloaded once and kept in the browser's Cache Storage,
// so later visits load it from the phone, not the network. The runtime is cached by the
// browser (long-lived immutable headers, next.config.js).
import type { PoseFrame } from '@/lib/pose'
import type { FramePoint } from '@/lib/momentChecks'

/** Must match the installed @mediapipe/tasks-vision (scripts/copy-mediapipe.mjs checks it). */
export const MEDIAPIPE_VERSION = '1.5.0'
const WASM_BASE = `/mediapipe/${MEDIAPIPE_VERSION}/wasm`
/** Change the file name (and the cache name) whenever the model file changes. */
export const POSE_MODEL = { url: '/models/pose_landmarker_full.task', bytes: 9398198, cache: 'ks-pose-full-v1' }

// ─── Download state, for the loading indicator ───────────────────────────────
export type PoseLoadState = { status: 'idle' | 'downloading' | 'starting' | 'ready' | 'error'; loaded: number; total: number; cached: boolean }
let state: PoseLoadState = { status: 'idle', loaded: 0, total: POSE_MODEL.bytes, cached: false }
const listeners = new Set<(s: PoseLoadState) => void>()
const setState = (s: Partial<PoseLoadState>) => { state = { ...state, ...s }; listeners.forEach(l => l(state)) }
export const poseLoadState = () => state
export function subscribePoseLoad(l: (s: PoseLoadState) => void): () => void {
  listeners.add(l)
  l(state)
  return () => { listeners.delete(l) }
}

/** The model file: from Cache Storage if downloaded before, else downloaded with progress and stored. */
async function modelBytes(): Promise<Uint8Array> {
  const cache = typeof caches !== 'undefined' ? await caches.open(POSE_MODEL.cache).catch(() => null) : null
  const hit = await cache?.match(POSE_MODEL.url).catch(() => undefined)
  if (hit) {
    setState({ cached: true, loaded: POSE_MODEL.bytes })
    return new Uint8Array(await hit.arrayBuffer())
  }
  setState({ status: 'downloading', loaded: 0 })
  const res = await fetch(POSE_MODEL.url)
  if (!res.ok || !res.body) throw new Error(`model download failed (${res.status})`)
  const total = Number(res.headers.get('content-length')) || POSE_MODEL.bytes
  setState({ total })
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
    setState({ loaded })
  }
  const bytes = new Uint8Array(loaded)
  let at = 0
  chunks.forEach(c => { bytes.set(c, at); at += c.length })
  if (cache) {
    // Keep it for next time, and drop any older model versions.
    await cache.put(POSE_MODEL.url, new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {})
    const names = await caches.keys().catch(() => [] as string[])
    await Promise.all(names.filter(n => n.startsWith('ks-pose-') && n !== POSE_MODEL.cache).map(n => caches.delete(n)))
  }
  return bytes
}

type Raw = { x: number; y: number; visibility: number }[]
type Landmarker = { detect(image: HTMLCanvasElement | HTMLImageElement): { landmarks: Raw[] } }
let loading: Promise<Landmarker> | null = null

async function create(): Promise<Landmarker> {
  const [{ FilesetResolver, PoseLandmarker }, bytes] = await Promise.all([import('@mediapipe/tasks-vision'), modelBytes()])
  setState({ status: 'starting' })
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE)
  // Same settings as the offline calibration: up to 3 people, default confidences, single images.
  const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: bytes, delegate }, runningMode: 'IMAGE', numPoses: 3,
  })
  const lm = await make('GPU').catch(() => make('CPU'))
  setState({ status: 'ready' })
  return lm
}

/** Starts loading the pose model. Safe to call more than once; retries after a failure. */
export function preloadPose(): Promise<Landmarker> {
  if (!loading) {
    loading = create()
    loading.catch(() => { loading = null; setState({ status: 'error' }) })
  }
  return loading
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed'))
    img.src = dataUrl
  })
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms))])

const span = (p: Raw) => Math.max(...p.map(l => l.y)) - Math.min(...p.map(l => l.y))

/**
 * Square crop around the ball, a little above it: the kicker at contact fills it, which
 * finds him far more often than the whole frame (Henry: 22 of 22 frames vs 16-18).
 */
function cropAround(img: HTMLImageElement, ball: FramePoint) {
  const w = img.naturalWidth, h = img.naturalHeight
  const side = Math.round(Math.min(w, h, 0.8 * h))
  const x0 = Math.max(0, Math.min(w - side, Math.round(ball.x * w - side / 2)))
  const y0 = Math.max(0, Math.min(h - side, Math.round(ball.y * h - 0.3 * side - side / 2)))
  const c = document.createElement('canvas')
  c.width = side; c.height = side
  c.getContext('2d')!.drawImage(img, x0, y0, side, side, 0, 0, side, side)
  return { canvas: c, x0, y0, side }
}

export type PoseResult = { contact: PoseFrame | null } | { error: string }

/**
 * Pose points for the kicker in a frame, in whole-frame coordinates. With the ball's
 * position, looks in a crop around the ball first. The kicker is the largest person found.
 * Returns { contact: null } when nobody was found, or { error } if pose couldn't run.
 */
export async function detectKickerPose(dataUrl: string, opts: { ball?: FramePoint | null; timeoutMs?: number } = {}): Promise<PoseResult> {
  try {
    const [landmarker, img] = await withTimeout(Promise.all([preloadPose(), loadImage(dataUrl)]), opts.timeoutMs ?? 60000)
    const w = img.naturalWidth, h = img.naturalHeight
    const pick = (people: Raw[]) => people.length ? people.reduce((a, b) => (span(b) > span(a) ? b : a)) : null
    let best: Raw | null = null
    if (opts.ball) {
      const { canvas, x0, y0, side } = cropAround(img, opts.ball)
      const p = pick(landmarker.detect(canvas).landmarks)
      if (p) best = p.map(l => ({ x: (x0 + l.x * side) / w, y: (y0 + l.y * side) / h, visibility: l.visibility }))
    }
    if (!best) best = pick(landmarker.detect(img).landmarks)
    if (!best) return { contact: null }
    return { contact: { landmarks: best.map(l => ({ x: l.x, y: l.y, visibility: l.visibility })), width: w, height: h } }
  } catch (err) {
    return { error: String((err as Error)?.message || err).slice(0, 200) }
  }
}
