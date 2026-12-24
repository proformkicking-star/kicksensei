// Kick card thumbnails: one small JPEG per kick, taken from the kick's own video.
// The frame is the marked Contact moment, or Backswing Top when there is no Contact frame.
// scripts/backfill-thumbnails.mjs uses the same choice for older kicks.

export const THUMB_WIDTH = 400
export const THUMB_PHASES = ['Contact', 'Backswing Top'] as const

/** The capture to use: Contact first, then Backswing Top, from the earliest clip (the one saved as the kick's video). */
export function pickThumbnailCapture<T extends { phase: string }>(captures: T[]): T | null {
  for (const phase of THUMB_PHASES) {
    const c = captures.find(x => x.phase === phase)
    if (c) return c
  }
  return null
}

/** Shrinks an image (data URL) to THUMB_WIDTH wide, keeping its shape, as a compressed JPEG. */
export function makeThumbnail(dataUrl: string, width = THUMB_WIDTH): Promise<Blob | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, width / (img.naturalWidth || width))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.naturalWidth * scale))
      c.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const cx = c.getContext('2d')
      if (!cx) return resolve(null)
      cx.drawImage(img, 0, 0, c.width, c.height)
      c.toBlob(b => resolve(b), 'image/jpeg', 0.72)
    }
    img.onerror = () => resolve(null)
    img.src = dataUrl
  })
}

/** Shrinks a canvas-drawable source to THUMB_WIDTH wide as a JPEG. */
function sourceToJpeg(src: CanvasImageSource, w: number, h: number, width = THUMB_WIDTH): Promise<Blob | null> {
  if (!w || !h) return Promise.resolve(null)
  const scale = Math.min(1, width / w)
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale))
  const cx = c.getContext('2d')
  if (!cx) return Promise.resolve(null)
  cx.drawImage(src, 0, 0, c.width, c.height)
  return new Promise(resolve => c.toBlob(b => resolve(b), 'image/jpeg', 0.72))
}

/**
 * One frame of a stored video as a thumbnail: at `sec` (the marked moment), or the middle
 * of the clip when no moment was marked. Null if the video can't be loaded or drawn.
 */
export function thumbnailFromVideo(url: string, sec: number | null, timeoutMs = 20000): Promise<Blob | null> {
  return new Promise(resolve => {
    const vid = document.createElement('video')
    let done = false
    const finish = (b: Blob | null) => {
      if (done) return
      done = true; clearTimeout(timer)
      vid.removeAttribute('src'); vid.load()
      resolve(b)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    vid.crossOrigin = 'anonymous' // storage serves public files with CORS, so the canvas isn't tainted
    vid.muted = true; vid.playsInline = true; vid.preload = 'auto'
    vid.onerror = () => finish(null)
    vid.onloadedmetadata = () => {
      const d = Number.isFinite(vid.duration) ? vid.duration : 0
      const t = sec != null && Number.isFinite(sec) ? Math.min(Math.max(0, sec), Math.max(0, d - 0.05)) : d / 2
      vid.onseeked = () => { sourceToJpeg(vid, vid.videoWidth, vid.videoHeight).then(finish).catch(() => finish(null)) }
      // iOS only decodes frames after play(); muted inline playback is allowed without a tap.
      vid.play().then(() => { vid.pause(); vid.currentTime = t }).catch(() => { vid.currentTime = t })
    }
    vid.src = url
  })
}

/**
 * Uploads a kick's thumbnail and returns its public URL. Tries the kick-videos bucket (next to
 * the video), then the avatars bucket, in case kick-videos only accepts video files.
 */
export async function uploadKickThumbnail(sb: any, userId: string, kickId: string, blob: Blob): Promise<string | null> {
  const targets = [
    { bucket: 'kick-videos', path: `${userId}/${kickId}-thumb.jpg` },
    { bucket: 'avatars', path: `${userId}/kick-thumbs/${kickId}.jpg` },
  ]
  for (const t of targets) {
    const { error } = await sb.storage.from(t.bucket).upload(t.path, blob, { upsert: true, contentType: 'image/jpeg' })
    if (!error) return sb.storage.from(t.bucket).getPublicUrl(t.path).data.publicUrl
    console.error('[thumbnail] upload failed:', { bucket: t.bucket, kickId, error: error?.message ?? error })
  }
  return null
}

/** The saved frame to use for a kick: Contact first, then Backswing Top ("Contact (Side)" counts too). */
export function pickThumbnailFrame<T extends { phase_name?: string | null }>(frames: T[]): T | null {
  for (const p of THUMB_PHASES) {
    const f = frames.find(x => x.phase_name === p || String(x.phase_name ?? '').startsWith(`${p} (`))
    if (f) return f
  }
  return null
}

const FAILED_KEY = 'pf-thumb-failed'

/**
 * Makes thumbnails for the signed-in user's kicks that don't have one yet, one at a time, from
 * the kick's own video (at its marked Contact / Backswing Top time, else the middle of the
 * clip), or from its saved frame when there is no usable video. Saves each to
 * kicks.thumbnail_url and reports it through onSaved. Kicks that fail are skipped for the
 * rest of the browser session.
 */
export async function backfillKickThumbnails(
  sb: any, userId: string, kicks: any[], framesByKick: Record<string, any[]>,
  onSaved: (kickId: string, url: string) => void,
) {
  let failed: string[] = []
  try { failed = JSON.parse(sessionStorage.getItem(FAILED_KEY) || '[]') } catch {}
  const todo = kicks.filter(k => !k.thumbnail_url && !failed.includes(k.id))
  for (const k of todo) {
    const frame = pickThumbnailFrame(framesByKick[k.id] || [])
    let blob: Blob | null = null
    if (k.video_url) blob = await thumbnailFromVideo(k.video_url, frame ? Number(frame.timestamp_sec) : null)
    if (!blob && frame?.thumbnail_data_url) blob = await makeThumbnail(frame.thumbnail_data_url)
    const url = blob ? await uploadKickThumbnail(sb, userId, k.id, blob) : null
    if (url) {
      const { data: rows, error } = await sb.from('kicks').update({ thumbnail_url: url }).eq('id', k.id).eq('user_id', userId).select('id')
      if (error || !rows?.length) {
        // Only show it once it's saved, so every page shows the same thing.
        console.error('[thumbnail] saving thumbnail_url failed:', { kickId: k.id, error: error?.message, rowsChanged: rows?.length ?? 0 })
        failed.push(k.id)
        try { sessionStorage.setItem(FAILED_KEY, JSON.stringify(failed)) } catch {}
      } else {
        onSaved(k.id, url)
      }
    } else if (k.video_url || frame) {
      failed.push(k.id)
      try { sessionStorage.setItem(FAILED_KEY, JSON.stringify(failed)) } catch {}
    }
  }
}
