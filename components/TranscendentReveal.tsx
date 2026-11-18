'use client'
import { useEffect, useMemo } from 'react'
import { TranscendentBadgeComp } from './EliteEffects'

function playWhoosh() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.setValueAtTime(180, ctx.currentTime)
    filt.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime + 0.35)
    filt.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 1.0)
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(60, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.35)
    osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 1.0)
    gain.gain.setValueAtTime(0.001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.12)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.0)
    osc.connect(filt); filt.connect(gain); gain.connect(ctx.destination)
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 1.0)
  } catch {}
}

function MiniStars() {
  const stars = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    x: ((i * 53 + 7) % 100), y: ((i * 71 + 11) % 100),
    size: i % 4 === 0 ? 2.5 : 1.4,
    opacity: 0.3 + (i % 5) * 0.12,
  })), [])
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {stars.map((s, i) => (
        <div key={i} style={{
          position: 'absolute', left: `${s.x}%`, top: `${s.y}%`,
          width: s.size, height: s.size, borderRadius: '50%',
          background: 'white', opacity: s.opacity,
        }} />
      ))}
    </div>
  )
}

export default function TranscendentReveal({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    playWhoosh()
    const t = setTimeout(onDone, 5200)
    return () => clearTimeout(t)
  }, [])

  return (
    <div
      onClick={onDone}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'linear-gradient(180deg, #02020f 0%, #08082a 50%, #02020f 100%)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 36, padding: 40, cursor: 'pointer',
        animationName: 'transcendReveal', animationDuration: '5.2s',
        animationFillMode: 'forwards', animationTimingFunction: 'cubic-bezier(0.4,0,0.2,1)',
      }}
    >
      <MiniStars />

      {/* Nebula blobs */}
      <div style={{ position: 'absolute', top: '15%', left: '20%', width: 160, height: 100, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(124,58,237,0.35) 0%, transparent 70%)', filter: 'blur(20px)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', top: '60%', left: '55%', width: 120, height: 80,  borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(6,182,212,0.3)  0%, transparent 70%)', filter: 'blur(16px)', pointerEvents: 'none' }} />

      <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 5, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase' }}>
          ✦ &nbsp; Ultra Secret Unlocked &nbsp; ✦
        </div>

        {/* Big badge */}
        <div style={{ transform: 'scale(1.8)', margin: '20px 0' }}>
          <TranscendentBadgeComp />
        </div>

        <div>
          <div style={{
            fontSize: 44, fontWeight: 900, letterSpacing: -1, lineHeight: 1,
            background: 'linear-gradient(90deg, #FFD700, #00CFFF, #FF69B4, #7C3AED, #FFD700)',
            backgroundSize: '300% auto',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            animationName: 'holoShift', animationDuration: '3s',
            animationIterationCount: 'infinite',
          }}>
            TRANSCENDENT
          </div>
          <div style={{ fontSize: 15, color: 'rgba(255,255,255,0.45)', marginTop: 10, letterSpacing: 0.5 }}>
            Top 3 · OVR 95+ · The rarest status in KickSensei
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.22)', marginTop: 8 }}>Tap to continue</div>
      </div>
    </div>
  )
}
