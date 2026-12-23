/**
 * Faint glowing kicker silhouette art behind page content.
 * Place it as the first child of a `position: relative` container (".app" already is).
 * Art lives in /public/art/kicker-silhouette.svg.
 */
export default function HeroBackground({ top }: { top?: number }) {
  return <div className="pf-hero-bg" aria-hidden="true" style={top !== undefined ? ({ ['--pf-art-top' as any]: `${top}px` }) : undefined} />
}
