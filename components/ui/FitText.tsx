'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

/**
 * One line of text that shrinks to fit its box, from `max` down to `min` px.
 * If it still doesn't fit at `min`, it wraps onto more lines. It is never cut off.
 */
export default function FitText({ children, max, min, className, style }: {
  children: ReactNode; max: number; min: number; className?: string; style?: CSSProperties
}) {
  const box = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  // Start wrapped so nothing can overflow before the first measurement.
  const [fit, setFit] = useState<{ size: number; wrap: boolean }>({ size: max, wrap: true })

  useIsoLayoutEffect(() => {
    const measure = () => {
      const b = box.current, p = probe.current
      if (!b || !p) return
      const avail = b.clientWidth
      const need = p.getBoundingClientRect().width // width of the text on one line at `max`
      if (!avail || !need) return
      // 0.97 leaves room for the italic overhang on the last letter.
      const size = need <= avail * 0.97 ? max : Math.floor((max * avail * 0.97 / need) * 10) / 10
      setFit(size >= min ? { size, wrap: false } : { size: min, wrap: true })
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [children, max, min])

  return (
    <div ref={box} className={className} style={{ position: 'relative', ...style }}>
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', visibility: 'hidden' }}>
        <span ref={probe} style={{ display: 'inline-block', whiteSpace: 'nowrap', fontSize: max }}>{children}</span>
      </span>
      <div style={{ fontSize: fit.size, whiteSpace: fit.wrap ? 'normal' : 'nowrap', overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  )
}
