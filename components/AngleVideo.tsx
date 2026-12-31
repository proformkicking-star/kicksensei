'use client'
// A kick video with a clearly visible "Side view / Back view" switch for two-clip kicks.
// Used on the recruiting page, the coach page (/r/[id]) and My Kicks. Display only.
// Side always shows first. One-video kicks render exactly the player passed in, with no switch.
// Switching keeps the playback position when it can and starts playing the other angle.
import { useEffect, useRef, useState } from 'react'
import type { View } from '@/lib/checks'

export type AngleClip = { src: string; view: View | null; poster?: string | null }

const NAME: Record<View, string> = { side: 'SIDE', back: 'BACK' }

/** The clips in display order: Side first. A clip with no view saved counts as Side if it is the first. */
export function orderClips(clips: (AngleClip | null | undefined)[]): (AngleClip & { view: View })[] {
  const list = clips.filter((c): c is AngleClip => !!c && !!c.src)
  const named = list.map((c, i) => ({ ...c, view: (c.view ?? (i === 0 ? 'side' : 'back')) as View }))
  return named.sort((a, b) => Number(a.view !== 'side') - Number(b.view !== 'side'))
}

export default function AngleVideo({ clips, renderVideo, radius = 14 }: {
  clips: (AngleClip | null | undefined)[]
  /** Draws the player for one clip. autoPlay is true right after a switch; attached is true when the switch sits on top (square top corners). */
  renderVideo: (clip: AngleClip & { view: View }, autoPlay: boolean, attached: boolean) => React.ReactNode
  /** Corner radius of the player, so the switch sits flush on its top edge. */
  radius?: number
}) {
  const list = orderClips(clips)
  const [idx, setIdx] = useState(0)
  const [switched, setSwitched] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const resumeAt = useRef(0)

  // A different kick starts again on Side.
  const sig = list.map(c => c.src).join('|')
  useEffect(() => { setIdx(0); setSwitched(false); resumeAt.current = 0 }, [sig])

  // After a switch: jump to the same moment in the other angle and play it.
  useEffect(() => {
    if (!switched) return
    const v = box.current?.querySelector('video')
    if (!v) return
    const t = resumeAt.current
    // Safari can reset the position while the video loads (its "#t=0.1" first-frame fix), so the
    // position is set again at each loading step until it holds, then the video plays.
    const seek = () => {
      if (t > 0 && Number.isFinite(v.duration) && Math.abs(v.currentTime - t) > 0.3) v.currentTime = Math.min(t, Math.max(0, v.duration - 0.1))
    }
    const go = () => { seek(); v.play().catch(() => {}) }
    const steps = ['loadedmetadata', 'loadeddata', 'canplay'] as const
    if (v.readyState >= 1) go()
    steps.forEach(e => v.addEventListener(e, go, { once: true }))
    return () => steps.forEach(e => v.removeEventListener(e, go))
  }, [idx, switched])

  if (list.length < 2) return list[0] ? <>{renderVideo(list[0], false, false)}</> : null
  const clip = list[idx] ?? list[0]

  const choose = (i: number) => {
    if (i === idx) return
    const v = box.current?.querySelector('video')
    resumeAt.current = v ? v.currentTime : 0
    setSwitched(true)
    setIdx(i)
  }

  return (
    <div>
      <div role="tablist" aria-label="Camera angle" style={{ display: 'flex', borderRadius: `${radius}px ${radius}px 0 0`, overflow: 'hidden', border: '1px solid rgba(242,179,61,0.55)', borderBottom: 'none' }}>
        {list.map((c, i) => {
          const on = i === idx
          return (
            <button key={c.view + i} type="button" role="tab" aria-selected={on} onClick={() => choose(i)}
              style={{
                flex: 1, minHeight: 46, border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 800, letterSpacing: 1,
                background: on ? 'var(--gold)' : 'rgba(10,16,20,0.92)', color: on ? '#0B1418' : 'rgba(255,255,255,0.88)',
                borderLeft: i > 0 ? '1px solid rgba(242,179,61,0.55)' : 'none',
              }}>
              📹 {NAME[c.view]} VIEW
            </button>
          )
        })}
      </div>
      <div ref={box} style={{ position: 'relative' }}>
        <div style={{ borderRadius: `0 0 ${radius}px ${radius}px`, overflow: 'hidden' }}>
          {renderVideo(clip, switched, true)}
        </div>
        <span aria-hidden="true" style={{
          position: 'absolute', top: 8, left: 8, zIndex: 2, pointerEvents: 'none', fontSize: 11, fontWeight: 800, letterSpacing: 1.2,
          color: '#0B1418', background: 'var(--gold)', borderRadius: 6, padding: '3px 7px', boxShadow: '0 2px 8px rgba(0,0,0,0.45)', fontFamily: 'var(--font-body)',
        }}>{NAME[clip.view]}</span>
      </div>
      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6, padding: radius === 0 ? '0 16px 8px' : 0 }}>Two angles: tap Side View / Back View above the video.</div>
    </div>
  )
}
