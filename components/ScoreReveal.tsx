'use client'
// Score Reveal: a short build-up, then the score ring fills while the number counts up.
// Gold confetti only for real technique progress: a new personal-best form score for this kick
// type, or the previous analysis's Top Fix now graded Correct. Tap to skip. With "Reduce motion"
// the final score shows at once and there is no confetti (the gold chip still shows).
import { useEffect, useMemo, useRef, useState } from 'react'
import { fxScore } from '@/lib/effects'

const BUILD_MS = 1000
const FILL_MS = 1200
const R = 54, C = 2 * Math.PI * R

import type { Celebration } from '@/lib/celebration'

function reducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

export default function ScoreReveal({ score, color, celebration, onDone }: {
  score: number
  color: string
  celebration: Celebration
  /** Called once the number has finished counting (or was skipped). */
  onDone?: () => void
}) {
  const [stage, setStage] = useState<'build' | 'fill' | 'done'>('build')
  const [shown, setShown] = useState(0)
  const [confetti, setConfetti] = useState(false)
  const raf = useRef<number | null>(null)
  const doneRef = useRef(false)
  const celebrate = celebration.personalBest || !!celebration.fixedName

  const finish = (withConfetti: boolean) => {
    if (doneRef.current) return
    doneRef.current = true
    if (raf.current) cancelAnimationFrame(raf.current)
    setShown(score); setStage('done')
    fxScore()
    if (celebrate && withConfetti) { setConfetti(true); setTimeout(() => setConfetti(false), 2600) }
    onDone?.()
  }

  useEffect(() => {
    if (reducedMotion()) { finish(false); return }
    const t = setTimeout(() => {
      setStage('fill')
      const start = performance.now()
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / FILL_MS)
        const eased = 1 - Math.pow(1 - p, 3)
        setShown(Math.round(eased * score))
        if (p < 1) raf.current = requestAnimationFrame(tick)
        else finish(true)
      }
      raf.current = requestAnimationFrame(tick)
    }, BUILD_MS)
    return () => { clearTimeout(t); if (raf.current) cancelAnimationFrame(raf.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score])

  const pieces = useMemo(() => Array.from({ length: 44 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 0.35, dur: 1.4 + Math.random() * 0.9,
    rot: Math.random() * 720 - 360, drift: Math.random() * 80 - 40, w: 6 + Math.random() * 6,
    color: i % 6 === 0 ? 'var(--primary-alt)' : i % 2 ? 'var(--gold-bright)' : 'var(--gold)',
  })), [])

  const frac = stage === 'build' ? 0 : shown / 100
  return (
    <div className="pf-reveal" onClick={() => stage !== 'done' && finish(true)} role="img"
      aria-label={`Form score ${score}`} style={{ cursor: stage !== 'done' ? 'pointer' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ position: 'relative', width: 128, height: 128, flexShrink: 0 }}>
          <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden="true">
            <circle cx="64" cy="64" r={R} fill="rgba(11,34,38,0.85)" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
            <circle cx="64" cy="64" r={R} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 64 64)"
              style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
            <circle cx="64" cy="64" r={R + 8} fill="none" stroke="var(--gold)" strokeOpacity={stage === 'done' ? 0.8 : 0.25} strokeWidth="1.5" style={{ transition: 'stroke-opacity 0.4s' }} />
          </svg>
          {stage === 'build' && <div className="pf-reveal-scan" aria-hidden="true" />}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-mono)', fontSize: 46, fontWeight: 900, color, letterSpacing: -1.5, fontVariantNumeric: 'tabular-nums' }}>
            {stage === 'build' ? '' : shown}
          </div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5 }}>Form score</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, minHeight: 18 }}>
            {stage === 'build' ? 'Calculating your ProForm form score…' : stage === 'fill' ? 'Tap to skip' : ''}
          </div>
        </div>
      </div>
      {stage === 'done' && celebrate && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {celebration.personalBest && <span className="pf-reveal-chip">New personal best</span>}
          {celebration.fixedName && <span className="pf-reveal-chip">Top Fix fixed · {celebration.fixedName}</span>}
        </div>
      )}
      {confetti && (
        <div className="pf-confetti" aria-hidden="true">
          {pieces.map((p, i) => (
            <span key={i} style={{ left: `${p.left}%`, width: p.w, height: p.w * 0.45, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
              ['--rot' as any]: `${p.rot}deg`, ['--drift' as any]: `${p.drift}px` }} />
          ))}
        </div>
      )}
    </div>
  )
}
