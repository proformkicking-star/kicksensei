'use client'
import Glyph from '@/components/ui/Glyph'
import { useMemo } from 'react'

// ─── Helpers ─────────────────────────────────────────────────

function OrbitingOrbs({ radius = 46 }: { radius?: number }) {
  const orbs = [
    { color: '#FFD700', anim: 'orbitA', dur: '3.5s' },
    { color: '#00CFFF', anim: 'orbitB', dur: '4.8s' },
    { color: '#FF69B4', anim: 'orbitC', dur: '5.8s' },
  ]
  return (
    <>
      {orbs.map((o, i) => (
        <div key={i} style={{
          position: 'absolute', top: '50%', left: '50%',
          width: 7, height: 7, borderRadius: '50%',
          background: o.color,
          boxShadow: `0 0 8px ${o.color}, 0 0 16px ${o.color}66`,
          marginTop: -3.5, marginLeft: -3.5,
          animationName: o.anim,
          animationDuration: o.dur,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'linear',
        }} />
      ))}
    </>
  )
}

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

// ─── TRANSCENDENT (OVR 95+ AND top 3) ─────────────────────────

function StarField() {
  const stars = useMemo(() => Array.from({ length: 60 }, (_, i) => ({
    x: ((i * 53 + 7) % 100), y: ((i * 71 + 11) % 100),
    size: i % 5 === 0 ? 2.5 : i % 3 === 0 ? 1.8 : 1.2,
    lo: 0.15 + (i % 4) * 0.08, hi: 0.55 + (i % 4) * 0.15,
    dur: `${1.4 + (i % 6) * 0.5}s`, delay: `${(i % 8) * 0.28}s`,
  })), [])
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {stars.map((s, i) => (
        <div key={i} style={{
          position: 'absolute', left: `${s.x}%`, top: `${s.y}%`,
          width: s.size, height: s.size, borderRadius: '50%', background: 'white',
          animationName: 'starTwinkle', animationDuration: s.dur, animationDelay: s.delay,
          animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out',
          '--s-lo': s.lo, '--s-hi': s.hi,
        } as any} />
      ))}
    </div>
  )
}

function NebulaBlobs() {
  const blobs = [
    { top: '8%',  left: '15%', w: 130, h: 80, color: 'rgba(124,58,237,0.28)', dur: '9s',  delay: '0s' },
    { top: '55%', left: '60%', w: 100, h: 65, color: 'rgba(6,182,212,0.22)',  dur: '12s', delay: '3s' },
    { top: '72%', left: '8%',  w: 90,  h: 55, color: 'rgba(245,158,11,0.18)', dur: '10s', delay: '1.5s' },
  ]
  return (
    <>
      {blobs.map((b, i) => (
        <div key={i} style={{
          position: 'absolute', top: b.top, left: b.left, width: b.w, height: b.h,
          borderRadius: '50%',
          background: `radial-gradient(ellipse, ${b.color} 0%, transparent 70%)`,
          filter: 'blur(14px)', pointerEvents: 'none',
          animationName: 'nebulaDrift', animationDuration: b.dur, animationDelay: b.delay,
          animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out',
        }} />
      ))}
    </>
  )
}

export function TranscendentBanner({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(180deg, #050510 0%, #0b0b22 60%, #050510 100%)' }}>
      <StarField />
      <NebulaBlobs />
      <div style={{
        position: 'absolute', inset: '-30px',
        background: 'linear-gradient(135deg, rgba(124,58,237,0.14) 0%, rgba(6,182,212,0.1) 25%, rgba(29,158,117,0.14) 50%, rgba(124,58,237,0.08) 100%)',
        backgroundSize: '400% 400%',
        animationName: 'auroraFlow', animationDuration: '16s',
        animationIterationCount: 'infinite', filter: 'blur(3px)',
      }} />
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  )
}

export function TranscendentOVRRing({ ovr }: { ovr: number }) {
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {/* Rainbow conic outer ring */}
      <div style={{
        position: 'absolute', inset: -14, borderRadius: '50%',
        background: 'conic-gradient(from 0deg, #FFD700, #FF4500, #FF69B4, #00CFFF, #7C3AED, #FFD700)',
        animationName: 'goldRingCW', animationDuration: '4s',
        animationIterationCount: 'infinite', animationTimingFunction: 'linear',
        filter: 'blur(1px)', opacity: 0.75,
      }} />
      {/* Outer pulse ring */}
      <div style={{
        position: 'absolute', inset: -18, borderRadius: '50%',
        border: '1.5px solid rgba(255,215,0,0.28)',
        animationName: 'goldRingCCW', animationDuration: '8s',
        animationIterationCount: 'infinite', animationTimingFunction: 'linear',
      }} />
      {/* OVR circle */}
      <div className="ovr-ring" style={{
        position: 'relative', zIndex: 1,
        background: 'linear-gradient(135deg, #1a0800 0%, #3a1800 100%)',
        animationName: 'supernovaPulse', animationDuration: '2.5s',
        animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out',
      }}>
        <span className="ovr-num" style={{ color: '#FFD700' }}>{ovr}</span>
        <span className="ovr-label" style={{ color: 'rgba(255,215,0,0.55)' }}>OVR</span>
      </div>
      <OrbitingOrbs />
    </div>
  )
}

export function HoloName({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 22, fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.1,
      background: 'linear-gradient(90deg, #FFD700, #00CFFF, #FF69B4, #7C3AED, #FFD700)',
      backgroundSize: '300% auto',
      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
      animationName: 'holoShift', animationDuration: '3s',
      animationIterationCount: 'infinite', animationTimingFunction: 'linear',
    }}>
      {children}
    </div>
  )
}

export function TranscendentBadgeComp() {
  return (
    <div style={{ position: 'relative', width: 60, height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {/* Outer dashed ring */}
      <div style={{
        position: 'absolute', inset: -14, borderRadius: '50%',
        border: '2px dashed rgba(255,215,0,0.45)',
        animationName: 'goldRingCW', animationDuration: '9s',
        animationIterationCount: 'infinite', animationTimingFunction: 'linear',
      }} />
      {/* Lightning conic ring */}
      <div style={{
        position: 'absolute', inset: -18, borderRadius: '50%',
        background: 'conic-gradient(transparent 0deg, rgba(255,215,0,0.35) 8deg, transparent 18deg, transparent 68deg, rgba(255,215,0,0.25) 78deg, transparent 88deg, transparent 128deg, rgba(255,215,0,0.35) 138deg, transparent 148deg, transparent 188deg, rgba(255,215,0,0.25) 198deg, transparent 208deg, transparent 248deg, rgba(255,215,0,0.35) 258deg, transparent 268deg, transparent 308deg, rgba(255,215,0,0.25) 318deg, transparent 328deg)',
        animationName: 'goldRingCCW', animationDuration: '5s',
        animationIterationCount: 'infinite', animationTimingFunction: 'linear', filter: 'blur(1px)',
      }} />
      {/* Badge body */}
      <div style={{
        position: 'relative', zIndex: 2,
        width: 48, height: 48, borderRadius: '50%',
        background: 'linear-gradient(135deg, #060616 0%, #1a0a38 100%)',
        border: '1.5px solid rgba(255,215,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        animationName: 'supernovaPulse', animationDuration: '2.2s',
        animationIterationCount: 'infinite',
      }}>
        <div style={{
          width: 22, height: 22,
          background: 'linear-gradient(135deg, #FFD700, #FF4500, #00CFFF)',
          clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
          animationName: 'holoShift', animationDuration: '2.2s',
          animationIterationCount: 'infinite',
        }} />
      </div>
      <OrbitingOrbs />
    </div>
  )
}

export function TranscendentLabel() {
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '5px 14px', borderRadius: 9999, marginTop: 6,
      background: 'linear-gradient(90deg, #050510 0%, #1a0a38 50%, #050510 100%)',
      backgroundSize: '300% auto',
      border: '1px solid rgba(255,215,0,0.35)',
      fontSize: 10, fontWeight: 800, color: 'white', letterSpacing: 1.5, textTransform: 'uppercase',
      animationName: 'galaxyRow', animationDuration: '6s',
      animationIterationCount: 'infinite',
      boxShadow: '0 0 16px rgba(255,215,0,0.25), 0 0 32px rgba(124,58,237,0.15)',
    }}>
      <Glyph name="crown" size={12} style={{ color: '#FFD700' }} />
      <span style={{
        background: 'linear-gradient(90deg, #FFD700, #00CFFF, #FF69B4, #7C3AED, #FFD700)',
        backgroundSize: '300% auto',
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        animationName: 'holoShift', animationDuration: '3s',
        animationIterationCount: 'infinite',
      }}>TRANSCENDENT</span>
    </div>
  )
}

// ─── Animated Crown (leaderboard top 3) ──────────────────────

const CROWN_META = {
  0: { fill: '#F59E0B', gems: true,  size: 24, glow: 'crownGlowGold',   dur: '2.1s' },
  1: { fill: '#94A3B8', gems: false, size: 20, glow: 'crownGlowSilver', dur: '2.5s' },
  2: { fill: '#CD7C3A', gems: false, size: 18, glow: 'crownGlowBronze', dur: '2.8s' },
}

export function AnimatedCrown({ rank }: { rank: 0 | 1 | 2 }) {
  const m = CROWN_META[rank]
  const offset = rank === 0 ? -24 : -20
  return (
    <div style={{
      position: 'absolute', top: offset, left: '50%',
      animationName: 'crownFloat',
      animationDuration: m.dur,
      animationIterationCount: 'infinite',
      animationTimingFunction: 'ease-in-out',
      zIndex: 4,
    }}>
      <svg
        width={m.size} height={Math.round(m.size * 0.75)}
        viewBox="0 0 24 18"
        style={{ animationName: m.glow, animationDuration: `${parseFloat(m.dur) * 0.7}s`, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' }}
      >
        <path d="M2 16 L4.5 6 L8.5 12 L12 1 L15.5 12 L19.5 6 L22 16 Z" fill={m.fill} />
        <rect x="2" y="14.5" width="20" height="3.5" rx="1.5" fill={m.fill} opacity="0.85" />
        {m.gems && <>
          <circle cx="12" cy="1.8" r="1.6" fill="#FDE68A" />
          <circle cx="4.5"  cy="7"   r="1.1" fill="#FDE68A" />
          <circle cx="19.5" cy="7"   r="1.1" fill="#FDE68A" />
        </>}
      </svg>
    </div>
  )
}
