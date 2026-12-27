// Safari (Mac and iPhone) shows a blank box for a video until it plays, unless the video has a
// poster image or its address names a moment to show. Use these on every kick video.

/** The video address with "#t=0.1" added, so Safari loads and shows the first frame. */
export function firstFrameSrc(url: string): string {
  return url.includes('#') ? url : `${url}#t=0.1`
}

/**
 * src, poster, controls, playsInline and preload for a kick video. With a thumbnail it is the
 * poster; without one, Safari is pointed at the first frame instead.
 */
export function kickVideoProps(url: string, thumbnail?: string | null) {
  return {
    src: thumbnail ? url : firstFrameSrc(url),
    poster: thumbnail || undefined,
    controls: true,
    playsInline: true,
    preload: 'metadata' as const,
  }
}
