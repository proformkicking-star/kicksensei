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
