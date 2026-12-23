/** Score ring: teal disc with a gold outer ring and glow (the "87 OVR" ring). */
export default function ScoreRing({ value, label = 'OVR', size = 180 }: { value: number | string; label?: string; size?: number }) {
  return (
    <div className="pf-ring" style={{ width: size, height: size }} role="img" aria-label={`${value} ${label}`}>
      <span className="pf-ring-num" style={{ fontSize: Math.round(size * 0.4) }}>{value}</span>
      {label && <span className="pf-ring-label" style={{ fontSize: Math.max(11, Math.round(size * 0.11)) }}>{label}</span>}
    </div>
  )
}
