import type { ReactNode } from 'react'

/** Gold, uppercase, wide-spaced section heading ("KICKER ATTRIBUTES"). */
export default function SectionHeading({ children, action, style }: { children: ReactNode; action?: ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="pf-section-title" style={{ justifyContent: 'space-between', ...style }}>
      <span>{children}</span>
      {action}
    </div>
  )
}
