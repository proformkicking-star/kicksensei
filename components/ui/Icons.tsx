// Line icons used by the design system (24px grid, currentColor stroke).
type P = { size?: number; className?: string; style?: React.CSSProperties }
const base = (size = 22) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true,
})

export const GearIcon = ({ size = 26, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
)
export const MenuIcon = ({ size = 28, ...p }: P) => (
  <svg {...base(size)} strokeWidth={2.4} {...p}><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
)
export const CloseIcon = ({ size = 22, ...p }: P) => (
  <svg {...base(size)} strokeWidth={2.4} {...p}><path d="M18 6L6 18M6 6l12 12"/></svg>
)
export const ClockIcon = ({ size = 24, ...p }: P) => (
  <svg {...base(size)} strokeWidth={2.4} {...p}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
)
export const CheckCircleIcon = ({ size = 22, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M21 12a9 9 0 1 1-5.3-8.2"/><path d="M9 11.5l3 3L21 5"/></svg>
)
export const PulseIcon = ({ size = 22, ...p }: P) => (
  <svg {...base(size)} {...p}><polyline points="3 12 7 12 10 5 14 19 17 12 21 12"/></svg>
)
export const BookmarkIcon = ({ size = 22, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
)
export const FilePlusIcon = ({ size = 22, ...p }: P) => (
  <svg {...base(size)} strokeWidth={2.4} {...p}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
)
export const ChevronRightIcon = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} strokeWidth={2.5} {...p}><path d="M9 18l6-6-6-6"/></svg>
)
export const ChevronLeftIcon = ({ size = 20, ...p }: P) => (
  <svg {...base(size)} strokeWidth={2.5} {...p}><path d="M15 18l-6-6 6-6"/></svg>
)
