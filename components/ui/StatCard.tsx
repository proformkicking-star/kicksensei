import type { ReactNode } from 'react'
import { MaybeCountUp } from './CountUp'
import ScoreInfo, { InfoDot } from '../ScoreInfo'
import type { ScoreExplanation } from '@/lib/scoreExplanations'

/** Dark card: teal icon tile, uppercase label, huge number, gold unit (Best / Average / Analyzed). With `info`, tapping it explains the number. */
export default function StatCard({ icon, label, value, unit, info }: { icon?: ReactNode; label: string; value: ReactNode; unit?: ReactNode; info?: ScoreExplanation }) {
  const body = (
    <>
      {icon && <span className="stat-icon" style={{ display: 'flex' }}>{icon}</span>}
      <span className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>{label}{info && <InfoDot size={12} />}</span>
      <span className="stat-val" style={{ display: 'block' }}><MaybeCountUp value={value} /></span>
      {unit && <span className="stat-sub" style={{ display: 'block' }}>{unit}</span>}
    </>
  )
  if (info) return <ScoreInfo info={info} dot={false} className="stat-card" style={{ display: 'block', textAlign: 'left' }}>{body}</ScoreInfo>
  return (
    <div className="stat-card">
      {icon && <div className="stat-icon">{icon}</div>}
      <div className="stat-label">{label}</div>
      <div className="stat-val"><MaybeCountUp value={value} /></div>
      {unit && <div className="stat-sub">{unit}</div>}
    </div>
  )
}
