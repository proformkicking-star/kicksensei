import type { ReactNode } from 'react'
import { FilePlusIcon } from './Icons'

/** Full-width gold bar pinned to the bottom ("Analyze a Kick"). */
export default function BottomCTA({ onClick, children = 'Analyze a Kick', icon = <FilePlusIcon /> }: { onClick: () => void; children?: ReactNode; icon?: ReactNode }) {
  return (
    <button className="fab-analyze" onClick={onClick}>
      {icon}
      <span>{children}</span>
    </button>
  )
}
