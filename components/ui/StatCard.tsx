import type { ReactNode } from 'react'

/** Dark card: teal icon tile, uppercase label, huge number, gold unit (Longest / Avg Dist / Sessions). */
export default function StatCard({ icon, label, value, unit }: { icon?: ReactNode; label: string; value: ReactNode; unit?: ReactNode }) {
  return (
    <div className="stat-card">
      {icon && <div className="stat-icon">{icon}</div>}
      <div className="stat-label">{label}</div>
      <div className="stat-val">{value}</div>
      {unit && <div className="stat-sub">{unit}</div>}
    </div>
  )
}
