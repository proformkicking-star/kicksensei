// Badge icon shapes (24x24 SVG markup), shared by the app's badges and the share-card images.
export type BadgeIconKey = 'kicks' | 'ovr' | 'technique' | 'secret' | 'checkpoint' | 'achievement' | 'fixer' | 'knowledge'

const line = (c: string, inner: string, extra = '') =>
  `<g fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${extra}>${inner}</g>`
const STAR = 'points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"'

export const BADGE_ICON_SVG: Record<BadgeIconKey, (c: string) => string> = {
  // trophy
  kicks: c => line(c, '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/>'),
  // star
  ovr: c => `<polygon fill="${c}" stroke="${c}" stroke-width="1.2" stroke-linejoin="round" ${STAR}/>`,
  secret: c => `<polygon fill="${c}" stroke="${c}" stroke-width="1" ${STAR}/>`,
  // bullseye
  technique: c => line(c, `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2" fill="${c}"/>`),
  // medal
  checkpoint: c => line(c, `<circle cx="12" cy="8.5" r="6" fill="${c}" fill-opacity="0.18"/><path d="M8.6 13.4 7 22l5-3 5 3-1.6-8.6"/><path d="m12 5.6.9 1.9 2 .3-1.45 1.4.35 2-1.8-1-1.8 1 .35-2L9.1 7.8l2-.3z" fill="${c}"/>`),
  // crown
  achievement: c => line(c, `<path d="M3 7.5 7.5 11 12 4l4.5 7L21 7.5 19 18H5z" fill="${c}" fill-opacity="0.18"/><path d="M5 21.5h14"/>`),
  // wrench
  fixer: c => line(c, '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'),
  // open book
  knowledge: c => line(c, '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>'),
}

/** Small padlock for locked badges. */
export const LOCK_SVG = (c: string) => line(c, '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', ' stroke-width="2.4"')
