'use client'

interface Props {
  ovr: number
  tier: string
  size?: 'sm' | 'md' | 'lg'
}

export default function GoalpostOVR({ ovr, tier, size = 'md' }: Props) {
  const isGold = ovr >= 90
  const color = isGold ? 'var(--gold)' : 'var(--primary)'
  const dims = { sm: 80, md: 110, lg: 140 }[size]
  const sw = dims * 0.028  // stroke width
  const cx = dims / 2
  const uprightX1 = dims * 0.22
  const uprightX2 = dims * 0.78
  const crossbarY = dims * 0.58
  const uprightTop = dims * 0.04
  const poleBottom = dims * 0.94
  const numSize = dims * 0.30

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <svg
        width={dims}
        height={dims}
        viewBox={`0 0 ${dims} ${dims}`}
        style={{ overflow: 'visible' }}
      >
        {/* Left upright */}
        <line
          x1={uprightX1} y1={uprightTop}
          x2={uprightX1} y2={crossbarY}
          stroke={color} strokeWidth={sw} strokeLinecap="round"
        />
        {/* Right upright */}
        <line
          x1={uprightX2} y1={uprightTop}
          x2={uprightX2} y2={crossbarY}
          stroke={color} strokeWidth={sw} strokeLinecap="round"
        />
        {/* Crossbar */}
        <line
          x1={uprightX1} y1={crossbarY}
          x2={uprightX2} y2={crossbarY}
          stroke={color} strokeWidth={sw} strokeLinecap="round"
        />
        {/* Center pole */}
        <line
          x1={cx} y1={crossbarY}
          x2={cx} y2={poleBottom}
          stroke={color} strokeWidth={sw} strokeLinecap="round"
        />
        {/* OVR number — centered between uprights, in the scoring zone */}
        <text
          x={cx}
          y={crossbarY * 0.72}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={color}
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: numSize,
            fontWeight: 700,
          }}
        >
          {ovr}
        </text>
      </svg>
      <span style={{
        fontSize: 9,
        fontWeight: 700,
        color: isGold ? 'var(--gold)' : 'var(--sage)',
        letterSpacing: 1.2,
        textTransform: 'uppercase',
      }}>
        {tier}
      </span>
    </div>
  )
}
