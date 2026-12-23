import type { ReactNode } from 'react'

/** Gold outline pill ("Elite+"). */
export default function Badge({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return <span className="pf-badge" style={style}>{children}</span>
}
