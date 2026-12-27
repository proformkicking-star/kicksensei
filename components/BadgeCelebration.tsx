'use client'
import { useState, useEffect, useMemo } from 'react'
import { fxBadge } from '@/lib/effects'
import ShareCardSheet, { ShareButton } from '@/components/ShareCardSheet'
import { BadgeDef, badgeColors } from '@/lib/badges'
import BadgeIcon from './BadgeIcon'
import { BadgeMedallion } from './BadgeShelf'

function ConfettiPiece({ delay, left, color, dur }: { delay: number; left: number; color: string; dur: number }) {
  return (
    <div
      className="confetti-piece"
      style={{ left: `${left}%`, width: 9, height: 9, background: color, animationDelay: `${delay}s`, animationDuration: `${dur}s` }}
    />
  )
}

function Confetti({ count = 36 }: { count?: number }) {
  const colors = ['#F59E0B', '#4ADE80', '#60A5FA', '#F87171', '#A78BFA', '#FB923C', '#E2E8F0', '#F472B6']
  const pieces = useMemo(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      delay: (i / count) * 2.5,
      left: (i / count) * 100 + (Math.sin(i) * 5),
      color: colors[i % colors.length],
      dur: 2.8 + (i % 4) * 0.4,
    })), [count])

  return (
    <div className="confetti-wrapper">
      {pieces.map(p => <ConfettiPiece key={p.id} delay={p.delay} left={p.left} color={p.color} dur={p.dur} />)}
    </div>
  )
}

export default function BadgeCelebration({
  badges,
  goat,
  onDismiss,
}: {
  badges: BadgeDef[]
  goat: boolean
  onDismiss: () => void
}) {
  const [index, setIndex] = useState(0)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    setIndex(0)
  }, [badges])

  // A short buzz (Android) and, if turned on, a sparkle sound for each badge shown
  useEffect(() => {
    if (goat || badges.length > 0) fxBadge()
  }, [index, badges, goat])

  // Auto-advance through regular badges
  useEffect(() => {
    if (goat || badges.length === 0 || sharing) return // waits while the share screen is open
    const t = setTimeout(() => {
      if (index < badges.length - 1) setIndex(i => i + 1)
      else onDismiss()
    }, 3800)
    return () => clearTimeout(t)
  }, [index, badges.length, goat, sharing])

  if (goat) {
    return (
      <>
        <Confetti count={70} />
        <div
          onClick={onDismiss}
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.97)',
            zIndex: 500,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: 32, padding: 40, cursor: 'pointer',
            animation: 'fadeIn 0.4s ease',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 4, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', textAlign: 'center' }}>
            Achievement Unlocked
          </div>

          {/* Animated rainbow badge */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="goat-ring goat-ring-1" />
            <div className="goat-ring goat-ring-2" />
            <div className="goat-ring goat-ring-3" />
            <div className="goat-badge-outer">
              <div className="goat-badge-inner">
                <BadgeIcon category="secret" size={64} color="white" />
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div style={{
              fontSize: 52, fontWeight: 900, letterSpacing: -1.5, lineHeight: 1, marginBottom: 10,
              background: 'linear-gradient(135deg, #fff 0%, #F59E0B 40%, #F472B6 70%, #60A5FA 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            }}>GOAT</div>
            <div style={{ fontSize: 17, color: 'rgba(255,255,255,0.6)', fontWeight: 500, letterSpacing: 0.2 }}>All badges unlocked</div>
          </div>

          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)', marginTop: 16 }}>Tap anywhere to continue</div>
        </div>
      </>
    )
  }

  if (badges.length === 0) return null

  const badge = badges[index]
  const c = badgeColors(badge)

  return (
    <>
      <Confetti count={28} />
      <div
        onClick={() => {
          if (index < badges.length - 1) setIndex(i => i + 1)
          else onDismiss()
        }}
        style={{
          position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
          width: '100%', maxWidth: 430,
          background: '#0F0F0F',
          border: `1px solid ${c.border}`,
          borderBottom: 'none',
          borderRadius: '24px 24px 0 0',
          padding: '28px 24px 44px',
          zIndex: 400,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18,
          boxShadow: `0 -12px 50px ${c.glow}, 0 -4px 20px rgba(0,0,0,0.6)`,
          animation: 'badgeSlideUp 0.45s cubic-bezier(0.34,1.56,0.64,1)',
          cursor: 'pointer',
        }}
      >
        <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: 2.5, textTransform: 'uppercase' }}>
          Achievement Unlocked{badges.length > 1 ? ` (${index + 1} of ${badges.length})` : ''}
        </div>

        {/* Badge, with a shine sweep (none with Reduce Motion) */}
        <div key={badge.id} style={{ animation: 'badgePop 0.5s cubic-bezier(0.34,1.56,0.64,1)', borderRadius: '50%', boxShadow: `0 0 32px ${c.glow}` }}>
          <BadgeMedallion def={badge} earned size={100} shine />
        </div>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'white', letterSpacing: -0.5, marginBottom: 5 }}>{badge.label}</div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5 }}>{badge.description}</div>
        </div>

        {badges.length > 1 && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {badges.map((_, i) => (
              <div key={i} style={{
                width: i === index ? 20 : 6, height: 6, borderRadius: 3,
                background: i === index ? c.text : 'rgba(255,255,255,0.18)',
                transition: 'all 0.3s ease',
              }} />
            ))}
          </div>
        )}

        <ShareButton label="Share this badge" onClick={() => setSharing(true)} />

        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.22)' }}>
          {badges.length > 1 && index < badges.length - 1 ? 'Tap for next →' : 'Tap to dismiss'}
        </div>
      </div>
      {sharing && (
        <ShareCardSheet content={{ type: 'badge', label: badge.label, description: badge.description, category: badge.category, color: c.text, glow: c.glow }}
          onClose={() => setSharing(false)} />
      )}
    </>
  )
}
