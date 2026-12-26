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

/** The text, or `fallback` when it is retired coaching. */
export function currentCoaching<T>(text: string | null | undefined, fallback: T): string | T {
  return text && !isRetiredCoaching(text) ? text : fallback
}
