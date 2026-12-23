/**
 * Faint kicker from the ProForm AI Lab logo behind page content.
 * Place it as the first child of a `position: relative` container (".app" already is).
 * It always fits the screen, cleat included, and stays put while the page scrolls.
 * Art lives in /public/art/kicker.webp; styles are .pf-hero-bg in app/globals.css.
 */
export default function HeroBackground() {
  return <div className="pf-hero-bg" aria-hidden="true" />
}
