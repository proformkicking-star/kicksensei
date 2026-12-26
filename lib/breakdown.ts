// One display shape for the per-item breakdown of an analysis, so screens can show
// version 3 (Coach Mike's ProForm checkpoints) and version 2 (the 10 ProForm
// attributes) kicks the same way. Original (unversioned) kicks are not covered here.
import { ATTRIBUTES, attributeName, isV2Analysis, type AnalysisV2 } from '@/lib/attributes'
import { CHECKS, LEGACY_CHECKS, checkDef, checkName, checkStatus, isV3Analysis, type AnalysisV3, type CheckStatus } from '@/lib/checks'
import { currentCoaching, formOnly, isRetiredCoaching } from '@/lib/retiredCoaching'

export type BreakdownAnalysis = AnalysisV2 | AnalysisV3
export type Tone = 'good' | 'warn' | 'bad' | 'none'

export type BreakdownItem = {
  key: string
  name: string
  short: string
  /** false = not graded/scored (wrong view, unclear, or no video). */
  gradable: boolean
  score: number | null
  /** Badge text, e.g. "Correct · 85", "62 · Needs work", "Can't grade". */
  label: string
  tone: Tone
  seen: string
  fault: string
  fix: string
  /** Heading for the fix: "Fix", "Traced to Javelin" or "What to check". */
  fixLabel: string
  note?: string
  measure?: string
  /** Version 3 only: how well the checkpoint could be judged. */
  status?: CheckStatus
  /** Version 3 only: a result from an earlier scoring version (the single plant skip check). */
  legacy?: boolean
}

export const isBreakdownAnalysis = (a: any): a is BreakdownAnalysis => isV2Analysis(a) || isV3Analysis(a)

/**
 * The items' definitions (key, name, short) in order, for charts and comparisons. Version 3
 * ends with the legacy plant skip check: callers drop it when no kick has it.
 */
export function breakdownDefs(version: 2 | 3): { key: string; name: string; short: string; legacy?: boolean }[] {
  return version === 3
    ? [...CHECKS.map(c => ({ key: c.key as string, name: c.name as string, short: c.short as string })), ...LEGACY_CHECKS.map(c => ({ key: c.key as string, name: c.name as string, short: c.short as string, legacy: true }))]
    : ATTRIBUTES.map(a => ({ key: a.key, name: a.name, short: a.short }))
}

export function breakdownItems(a: BreakdownAnalysis): BreakdownItem[] {
  if (isV3Analysis(a)) {
    return a.checks.map(c => {
      // Current names, so older kicks read the same way (e.g. "Follow Through").
      const def = checkDef(c.key)
      const legacy = LEGACY_CHECKS.some(d => d.key === c.key)
      const tone: Tone = !c.gradable ? 'none' : c.grade === 'Correct' ? 'good' : (c.score ?? 100) < 60 ? 'bad' : 'warn'
      return {
        key: c.key, name: def?.name ?? c.name, short: def?.short ?? '', gradable: c.gradable, score: c.gradable ? c.score : null,
        label: c.gradable ? `${c.grade} · ${c.score}` : "Can't grade",
        tone, seen: formOnly(c.seen), fault: '', fix: currentCoaching(c.fix, ''),
        fixLabel: c.gradable ? 'Fix' : 'What to check',
        note: c.note, measure: c.measure,
        status: checkStatus(c, a.views, a.noVideo),
        ...(legacy ? { legacy: true } : {}),
      }
    })
  }
  return a.attributes.map(x => {
    const short = ATTRIBUTES.find(d => d.key === x.key)?.short ?? ''
    const tone: Tone = !x.visible ? 'none' : x.rating === 'Good' ? 'good' : x.rating === 'Fix this' ? 'bad' : 'warn'
    return {
      key: x.key, name: x.name, short, gradable: x.visible, score: x.visible ? x.score : null,
      label: x.visible && x.score !== null ? `${x.score} · ${x.rating}` : 'Not scored',
      tone, seen: formOnly(x.seen), fault: currentCoaching(x.fault, ''), fix: currentCoaching(x.fix, ''),
      fixLabel: !x.visible ? 'What to check' : x.key === 'followThrough' && x.causedBy ? `Traced to ${attributeName(x.causedBy)}` : 'Fix',
      note: x.note,
    }
  })
}

/** { key: score | null } for an analysis, for charts. */
export function breakdownScores(a: BreakdownAnalysis): Record<string, number | null> {
  return Object.fromEntries(breakdownItems(a).map(i => [i.key, i.gradable ? i.score : null]))
}

export const analysisVersion = (a: BreakdownAnalysis): 2 | 3 => (isV3Analysis(a) ? 3 : 2)

/**
 * A saved analysis's Top Fix for display. Saved text with retired coaching (e.g. step length) is
 * replaced by the name of the checkpoint it belongs to, and its detail is hidden. Saved data is unchanged.
 */
export function savedTopFix(a: any): { title: string | null; detail: string | null } {
  if (!a?.topFix) return { title: null, detail: null }
  const key: string | undefined = a.topFixKey
  const name = key ? (a.version >= 3 ? checkName(key) : a.version === 2 ? attributeName(key) : '') : ''
  const title = isRetiredCoaching(a.topFix) ? (name || null) : (formOnly(a.topFix) || name || null)
  const detail = isRetiredCoaching(a.topFixDetail) ? null : (formOnly(a.topFixDetail) || null)
  return { title, detail }
}
