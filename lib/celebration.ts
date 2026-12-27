// When the Score Reveal shows gold confetti: only for real technique progress.
import { checkName } from '@/lib/checks'

export type Celebration = { personalBest: boolean; fixedName: string | null }

/**
 * personalBest: this form score beats the best earlier form score for the same kick type
 *   (no earlier scored kick of that type = no personal best, so the first kick gets none).
 * fixedName: the previous analysis's Top Fix (Current Focus) is graded Correct on this kick
 *   (the same rule as "Fixed ✓" on Progress).
 */
export function celebrationFor(
  result: { score?: unknown; noVideo?: boolean; checks?: unknown },
  earlierBest: number | null,
  previousTopFixKey: string | null,
): Celebration {
  const score = typeof result.score === 'number' && !result.noVideo ? result.score : null
  const key = previousTopFixKey && previousTopFixKey !== 'none' ? previousTopFixKey : null
  const check = key && Array.isArray(result.checks) ? (result.checks as any[]).find(c => c?.key === key) : null
  return {
    personalBest: score !== null && earlierBest !== null && score > earlierBest,
    fixedName: check?.gradable && check.grade === 'Correct' ? (checkName(key) || check.name || null) : null,
  }
}
