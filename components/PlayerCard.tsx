'use client'
// Player Card: the Home / Profile header in a sports-video-game card. The frame gets fancier with
// the athlete's level, which comes from OVR (form scores only), so it rewards technique, never
// uploads. Banners earned on Profile (Legend Aura, Elite Aurora) are the top frames. Stat bars
// use the same Kicker Attributes numbers as Home. Animations stop with "Reduce motion".
import type { ReactNode } from 'react'
import ScoreInfo, { InfoDot } from './ScoreInfo'
import { KID } from '@/lib/scoreExplanations'
import type { KickerAttributes } from '@/lib/attributeScores'
import CountUp from '@/components/ui/CountUp'
import { cardAccent } from '@/lib/cardAccent'

export type CardFrame = 'teal' | 'teal-gold' | 'gold' | 'gold-shine' | 'legend' | 'aurora' | 'captain'

/** Frame for a development level and the active banner ("default", "legend" or "elite-aurora"). */
export function cardFrame(tier: string, activeBanner: string): CardFrame {
  if (activeBanner === 'elite-aurora') return 'aurora'
  if (activeBanner === 'legend') return 'legend'
  if (activeBanner === 'captain') return 'captain'
  if (tier === 'Elite') return 'gold-shine'
  if (tier === 'Advanced') return 'gold'
  if (tier === 'Proficient') return 'teal-gold'
  return 'teal'
}

/** "ProForm Rating" label inside the rating circle (the card's name for OVR). */
export function RatingLabel() {
  return <span className="ovr-label pf-rating-label">ProForm<br />Rating</span>
}

const STATS: { key: 'technique' | 'knowledge' | 'application'; label: string }[] = [
  { key: 'technique', label: 'Technique' },
  { key: 'knowledge', label: 'Knowledge' },
  { key: 'application', label: 'Application' },
]

export default function PlayerCard({ frame, level, attrs, accent, children }: {
  frame: CardFrame
  /** The athlete's chosen card colour (profiles.card_accent); null = follow the app's colours. */
  accent?: string | null
  level: string
  /** null while loading. */
  attrs: KickerAttributes | null
  children: ReactNode
}) {
  const acc = cardAccent(accent)
  return (
    <div className={`pf-card pf-card--${frame}${acc ? ' pf-card-accent' : ''}`}
      style={acc ? ({ '--acc': acc.main, '--acc-light': acc.light } as React.CSSProperties) : undefined}>
      <div className="pf-card-strip">
        <span>{frame === 'captain' && <span className="pf-card-captain" aria-label="Captain">C</span>}ProForm AI Lab</span>
        <ScoreInfo info={KID.level} dot={false}><span className="pf-card-level">{level}</span></ScoreInfo>
      </div>
      {children}
      <div className="pf-card-stats">
        {STATS.map(({ key, label }, i) => {
          const value = attrs ? attrs[key] : null
          const building = attrs !== null && value === null
          return (
            <ScoreInfo key={key} info={KID[key]} dot={false} className="pf-card-stat" style={{ background: 'none', border: 'none', padding: 0, margin: 0 }}>
              <span className="pf-card-stat-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>{label}<InfoDot size={11} /></span>
              <span className="pf-card-bar" aria-hidden="true">
                {typeof value === 'number' && <span className="pf-card-bar-fill" style={{ width: `${Math.max(0, Math.min(100, value))}%`, animationDelay: `${0.15 + i * 0.12}s` }} />}
              </span>
              <span className="pf-card-stat-value">{typeof value === 'number' ? <CountUp value={value} delay={150 + i * 120} /> : building ? 'Building' : '–'}</span>
            </ScoreInfo>
          )
        })}
      </div>
    </div>
  )
}
