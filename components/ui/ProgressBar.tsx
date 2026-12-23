/** Labelled bar: dark track, teal-to-gold fill, big number on the right. */
export default function ProgressBar({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className="pf-progress">
      <span className="pf-progress-name">{label}</span>
      <div className="pf-progress-track" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div className="pf-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="pf-progress-val">{value}</span>
    </div>
  )
}
