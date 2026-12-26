/**
 * Coaching that Coach Mike has retired. Older saved analyses can still contain it (the AI wrote it
 * before the rule changed), so it is hidden when shown, without changing any saved data.
 *
 * Step length (2026-12-26): "I never coach step length. Step length is natural: if the athlete
 * stays tall from the stance to the ball, the steps lengthen on their own."
 */
const RETIRED: RegExp[] = [
  /\bstep[- ]length\b/i,
  /\blength of (the |your |each )?(touch |first |approach )?steps?\b/i,
  /\b(longer|shorter|bigger|smaller|short|long) (touch |first |approach )?steps?\b/i,
  /\bextend(ing|ed)? (your |the |each )?(touch |first |approach )?(step|stride)s?\b/i,
  /\blengthen\w*\b/i,
  /\bstrides?\b/i,
  /\bchoppy\b/i,
]

/** True when saved coaching text gives step-length advice Coach Mike no longer uses. */
export function isRetiredCoaching(text: unknown): boolean {
  return typeof text === 'string' && RETIRED.some(r => r.test(text))
}

/**
 * Results talk (2026-12-26): "evaluations and corrections must be 100% about form. Yardage,
 * made/missed and distance must never play a role in feedback." Older saved feedback can still
 * mention them, so those sentences are hidden when shown. Plant foot skip distance, yard LINES
 * and inches are form and stay.
 */
const RESULTS_TALK: RegExp[] = [
  /\b\d+\s*-?\s*(yd|yds|yards?)\b/i,                               // 45 yards, 52-yard, 40 yd
  /\b(yardage|hang\s*time)\b/i,
  /\bfield goal (distance|percentage|range)\b|\b(fg|make|made|kick) (%|percentage|rate)\b/i,
  /\b(made|missed|make|miss|making|missing) (it|that|this|the kick|the field goal|the extra point|the pat|\d+ of \d+)\b/i,
  /\b(long|longer|short|shorter|deep|long-range|short-range) (field goals?|kicks?|attempts?|extra points?)\b/i,
]

/** True when a sentence is about yardage, hang time or made/missed rather than form. */
export function isResultsTalk(sentence: string): boolean {
  return RESULTS_TALK.some(r => r.test(sentence))
}

/** Saved feedback with any results-talk sentences removed ('' if nothing is left). */
export function formOnly(text: string | null | undefined): string {
  if (!text) return ''
  const sentences = text.split(/(?<=[.!?])\s+/)
  const kept = sentences.filter(s => !isResultsTalk(s))
  return kept.length === sentences.length ? text : kept.join(' ').trim()
}

/** The text with results talk removed, or `fallback` when it is retired coaching or nothing is left. */
export function currentCoaching<T>(text: string | null | undefined, fallback: T): string | T {
  if (!text || isRetiredCoaching(text)) return fallback
  return formOnly(text) || fallback
}
