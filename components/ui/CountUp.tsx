'use client'
// A number that counts up when it first appears (and glides to a new value when it changes).
// With "Reduce motion" on, it shows the final number straight away.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function CountUp({ value, duration = 900, delay = 0 }: { value: number; duration?: number; delay?: number }) {
  const [shown, setShown] = useState(0)
  const shownRef = useRef(0)
  useIsoLayoutEffect(() => {
    if (reduced() || !Number.isFinite(value)) { shownRef.current = value; setShown(value); return }
    const from = shownRef.current
    if (from === value) return
    let raf = 0
    let start = 0
    const tick = (now: number) => {
      if (!start) start = now
      const p = Math.min(1, (now - start) / duration)
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)))
      shownRef.current = v
      setShown(v)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    const t = setTimeout(() => { raf = requestAnimationFrame(tick) }, delay)
    return () => { clearTimeout(t); cancelAnimationFrame(raf); shownRef.current = value }
  }, [value, duration, delay])
  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{shown}</span>
}

/** CountUp for numbers; anything else (a dash, "Building") is shown as it is. */
export function MaybeCountUp({ value, delay }: { value: unknown; delay?: number }) {
  return typeof value === 'number' ? <CountUp value={value} delay={delay} /> : <>{value as React.ReactNode}</>
}
