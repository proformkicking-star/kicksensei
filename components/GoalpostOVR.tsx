'use client'
import ScoreRing from './ui/ScoreRing'

interface Props {
  ovr: number
  tier: string
  size?: 'sm' | 'md' | 'lg'
}

/** OVR display: the design system's score ring with the tier as a gold badge underneath. */
export default function GoalpostOVR({ ovr, tier, size = 'md' }: Props) {
  const dims = { sm: 72, md: 100, lg: 128 }[size]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <ScoreRing value={ovr} size={dims} />
      {tier && <span className="pf-badge" style={{ marginTop: 0, fontSize: size === 'sm' ? 12 : 14 }}>{tier}</span>}
    </div>
  )
}
