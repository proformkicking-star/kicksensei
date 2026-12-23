import type { ReactNode } from 'react'

/** Dark rounded card with a subtle border. */
export default function Card({ children, style, className = '', onClick }: { children: ReactNode; style?: React.CSSProperties; className?: string; onClick?: () => void }) {
  return <div className={`pf-card ${className}`} style={{ cursor: onClick ? 'pointer' : undefined, ...style }} onClick={onClick}>{children}</div>
}
