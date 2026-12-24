// Accent colour schemes. Teal is the brand colour and the default: it uses the
// :root variables in app/globals.css, so it needs no [data-scheme] rule.
// "green" was the old default and is no longer offered; anyone saved as green
// (or with nothing saved) is shown teal.

export const SCHEMES = [
  { id: 'teal',   color: '#1BA5A8', label: 'Teal' },
  { id: 'blue',   color: '#2563EB', label: 'Blue' },
  { id: 'purple', color: '#7C3AED', label: 'Purple' },
  { id: 'red',    color: '#DC2626', label: 'Red' },
  { id: 'orange', color: '#EA580C', label: 'Orange' },
] as const

export const DEFAULT_SCHEME = 'teal'
export const SCHEME_STORAGE_KEY = 'ks-scheme'

/** A saved scheme as one we offer: unknown, empty or "green" become teal. */
export function normalizeScheme(s: string | null | undefined): string {
  return SCHEMES.some(x => x.id === s) ? (s as string) : DEFAULT_SCHEME
}

/** Show a scheme now and remember it on this device. */
export function applyScheme(s: string | null | undefined): string {
  const scheme = normalizeScheme(s)
  try { localStorage.setItem(SCHEME_STORAGE_KEY, scheme) } catch {}
  document.documentElement.setAttribute('data-scheme', scheme)
  return scheme
}
