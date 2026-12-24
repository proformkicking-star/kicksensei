'use client'
import Glyph from '@/components/ui/Glyph'
import { useMemo } from 'react'

// ─── LEGEND (OVR 90+) ─────────────────────────────────────────

export function LegendParticles() {
  const pts = useMemo(() => Array.from({ length: 8 }, (_, i) => {
    const a = (i * 45) * (Math.PI / 180)
    return { id: i, px: `${Math.round(Math.cos(a) * 30)}px`, py: `${Math.round(Math.sin(a) * -30 - 8)}px`, delay: `${i * 0.38}s`, dur: `${2 + (i % 3) * 0.5}s` }
  }), [])
  return (
    <>
      {pts.map(p => (
        <div key={p.id} style={{
          position: 'absolute', top: '50%', left: '50%',
          width: 4, height: 4, borderRadius: '50%',
          background: '#F59E0B', boxShadow: '0 0 4px #F59E0B',
          animationName: 'legendParticleFly',
          animationDuration: p.dur, animationDelay: p.delay,
          animationIterationCount: 'infinite', animationTimingFunction: 'ease-out',
          '--px': p.px, '--py': p.py,
        } as any} />
      ))}
    </>
  )
}

export function LegendTag() {
  return (
    <div style={{
      fontSize: 10, fontWeight: 900, letterSpacing: 2.5, textTransform: 'uppercase', marginTop: 5,
      background: 'linear-gradient(90deg, #92400e 0%, #F59E0B 30%, #FDE68A 50%, #F59E0B 70%, #92400e 100%)',
      backgroundSize: '300% auto',
      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
      animationName: 'legendShimmer', animationDuration: '2.5s',
      animationIterationCount: 'infinite', animationTimingFunction: 'linear',
    }}>
      LEGEND
    </div>
  )
}

// ─── ELITE (OVR 95+) ──────────────────────────────────────────

export function EliteRotatingRings() {
  return (
    <>
      <div style={{
        position: 'absolute', inset: -6, borderRadius: '50%',
        border: '2px solid transparent',
        borderTopColor: '#F59E0B', borderRightColor: '#FDE68A88',
        animationName: 'goldRingCW', animationDuration: '3s',
        animationIterationCount: 'infinite', animationTimingFunction: 'linear',
      }} />
      <div style={{
        position: 'absolute', inset: -11, borderRadius: '50%',
        border: '1.5px solid transparent',
        borderBottomColor: '#F59E0B66', borderLeftColor: '#FDE68A44',
        animationName: 'goldRingCCW', animationDuration: '5s',
        animationIterationCount: 'infinite', animationTimingFunction: 'linear',
      }} />
    </>
  )
}

export function EliteStatusBadge() {
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '4px 14px', borderRadius: 9999, marginTop: 6,
      background: 'linear-gradient(90deg, #7c3aed, #2563eb, #0891b2, #059669, #ca8a04, #7c3aed)',
      backgroundSize: '400% auto',
      fontSize: 10, fontWeight: 800, color: 'white', letterSpacing: 1.2, textTransform: 'uppercase',
      animationName: 'eliteRainbow', animationDuration: '5s',
      animationIterationCount: 'infinite', animationTimingFunction: 'linear',
      boxShadow: '0 0 14px rgba(124,58,237,0.5)',
    }}>
      Elite Status
    </div>
  )
}

export function GoldShimmerName({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 22, fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.1,
      background: 'linear-gradient(90deg, #92400e 0%, #F59E0B 28%, #FDE68A 50%, #F59E0B 72%, #92400e 100%)',
      backgroundSize: '300% auto',
      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
      animationName: 'goldShimmer', animationDuration: '3s',
      animationIterationCount: 'infinite', animationTimingFunction: 'linear',
    }}>
      {children}
    </div>
  )
}

function FloatingFootball({ top, left, delay, size }: { top: string; left: string; delay: string; size: number }) {
  return (
    <div style={{
      position: 'absolute', top, left, pointerEvents: 'none',
      animationName: 'footballFloat', animationDuration: `${3.5 + parseFloat(delay) * 0.3}s`,
      animationDelay: delay, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out',
      '--fb-op': '0.07',
    } as any}>
      <svg width={size} height={Math.round(size * 0.68)} viewBox="0 0 32 22">
        <ellipse cx="16" cy="11" rx="14" ry="9" fill="rgba(245,158,11,0.45)" stroke="rgba(245,158,11,0.25)" strokeWidth="1"/>
        <line x1="6" y1="11" x2="26" y2="11" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2"/>
        <line x1="12" y1="4" x2="12" y2="18" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9"/>
        <line x1="20" y1="4" x2="20" y2="18" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9"/>
      </svg>
    </div>
  )
}

export function EliteAuroraBanner({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden' }}>
      {/* Aurora layer */}
      <div style={{
        position: 'absolute', inset: '-30px',
        background: 'linear-gradient(135deg, rgba(29,158,117,0.28) 0%, rgba(245,158,11,0.2) 25%, rgba(29,158,117,0.32) 50%, rgba(245,158,11,0.16) 75%, rgba(29,158,117,0.22) 100%)',
        backgroundSize: '400% 400%',
        animationName: 'auroraFlow', animationDuration: '10s',
        animationIterationCount: 'infinite', animationTimingFunction: 'ease',
      }} />
      <FloatingFootball top="8%"  left="6%"  delay="0s"   size={30} />
      <FloatingFootball top="62%" left="78%" delay="1.6s"  size={22} />
      <FloatingFootball top="18%" left="72%" delay="3.2s"  size={18} />
      <FloatingFootball top="78%" left="14%" delay="2.1s"  size={26} />
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  )
}
