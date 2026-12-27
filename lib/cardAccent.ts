// Player card accent colour (Small Touches, choice S1: saved in profiles.card_accent).
// "Match app" (null) keeps the card in the app's colour scheme. The level frame is never changed.
export type CardAccent = { id: string; label: string; main: string; light: string }

export const CARD_ACCENTS: CardAccent[] = [
  { id: 'teal',   label: 'Teal',   main: '#1BA5A8', light: '#2EC4C6' },
  { id: 'gold',   label: 'Gold',   main: '#D4A017', light: '#F2B33D' },
  { id: 'blue',   label: 'Blue',   main: '#2563EB', light: '#60A5FA' },
  { id: 'purple', label: 'Purple', main: '#7C3AED', light: '#A78BFA' },
  { id: 'red',    label: 'Red',    main: '#DC2626', light: '#F87171' },
  { id: 'green',  label: 'Green',  main: '#16A34A', light: '#4ADE80' },
]

export function cardAccent(id: string | null | undefined): CardAccent | null {
  return CARD_ACCENTS.find(a => a.id === id) ?? null
}

/** True once the database has the card_accent column (a profile loaded with select('*') shows it). */
export function cardAccentAvailable(profile: Record<string, unknown> | null | undefined): boolean {
  return !!profile && Object.prototype.hasOwnProperty.call(profile, 'card_accent')
}
