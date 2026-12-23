// Line glyphs that replace emojis, so icons look the same on every phone and follow the theme colors.
import type { CSSProperties, ReactNode } from 'react'

const PATHS = {
  phone: <><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></>,
  globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.500 5.600 12 3z"/></>,
  share: <><path d="M12 15V3M8 7l4-4 4 4"/><path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"/></>,
  dots: <><circle cx="12" cy="5" r="1.200" fill="currentColor"/><circle cx="12" cy="12" r="1.200" fill="currentColor"/><circle cx="12" cy="19" r="1.200" fill="currentColor"/></>,
  plusSquare: <><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></>,
  check: <polyline points="20 6 9 17 4 12"/>,
  x: <path d="M18 6L6 18M6 6l12 12"/>,
  home: <><path d="M3 9.500l9-7 9 7V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V13h6v9"/></>,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>,
  expand: <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>,
  download: <path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>,
  flame: <path d="M12 2c.5 3.500 5.500 6 5.500 11.500a5.500 5.500 0 0 1-11 0c0-2 .9-3.500 2-4.500.2 1.500.9 2.400 1.800 2.800C10 8.500 10.200 5 12 2z"/>,
  snow: <path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500"/>,
  drop: <path d="M12 2.700l5.700 5.700a8 8 0 1 1-11.400 0z"/>,
  utensils: <path d="M4 2v6a3 3 0 0 0 6 0V2M7 2v20M19 14V2c-2.800 1-4 4-4 7.500V14h4zm0 0v8"/>,
  moon: <path d="M21 12.800A9 9 0 1 1 11.200 3a7 7 0 0 0 9.800 9.800z"/>,
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>,
  refresh: <path d="M21 3v6h-6M3 21v-6h6M20.500 15a9 9 0 0 1-15 3.400L3 15M3.500 9a9 9 0 0 1 15-3.400L21 9"/>,
  layers: <path d="M12 2L2 7l10 5 10-5-10-5zM2 12l10 5 10-5M2 17l10 5 10-5"/>,
  chart: <path d="M4 20v-7M10 20V9M16 20v-5M22 20V4"/>,
  star: <path d="M12 2l3.090 6.260L22 9.270l-5 4.870 1.180 6.880L12 17.770l-6.180 3.250L7 14.140 2 9.270l6.910-1.010z"/>,
  football: <><path d="M4 20C2.500 12 9 3.500 20 4c.5 11-8 17.500-16 16z"/><path d="M9 15l6-6M10 11.500l2.500 2.500M12.500 9l2.500 2.500"/></>,
  gem: <path d="M6 3h12l4 6-10 12L2 9zM2 9h20M9 9l3 12 3-12-3-6z"/>,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM8.500 12l2.500 2.500 4.500-5"/>,
  medal: <><circle cx="12" cy="15" r="6"/><path d="M8.500 10L5 2h5l2 4 2-4h5l-3.500 8"/></>,
  trophy: <path d="M6 9H4.500a2.500 2.500 0 0 1 0-5H6M18 9h1.500a2.500 2.500 0 0 0 0-5H18M8 22h8M12 15v7M18 2H6v7a6 6 0 0 0 12 0z"/>,
  crown: <path d="M3 18L2 7l5.500 4L12 4l4.500 7L22 7l-1 11zM4 22h16"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  target: <><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></>,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></>,
  alert: <path d="M12 3L2 20h20zM12 10v4M12 17v.01"/>,
  play: <path d="M6 3l14 9-14 9z" fill="currentColor"/>,
} satisfies Record<string, ReactNode>

export type GlyphName = keyof typeof PATHS

export default function Glyph({ name, size = 18, strokeWidth = 2, style }: { name: GlyphName; size?: number; strokeWidth?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, ...style }}>
      {PATHS[name]}
    </svg>
  )
}
