// Recruiting Profile: the athlete's chosen highlight videos (up to 3) and the numbers shown to
// college coaches on the public link. Worked out from saved data only; no AI calls.
import { techniqueScore } from './attributeScores'
import { scoredKicks } from './kicker'
import { checkName, CHECKS, SCORING_VERSION } from './checks'
import { analyzedKicks, pastFixes, reportCard } from './progress'
import { showToast } from './favorites'

export const MAX_RECRUITING_VIDEOS = 3

// ─── Which details the athlete shows ─────────────────────────────────────────

/** Optional details on the public page. Each starts hidden until the athlete turns it on. */
export const RECRUITING_FIELDS = [
  { key: 'photo', label: 'Photo' },
  { key: 'grad_year', label: 'Grad year' },
  { key: 'school', label: 'School' },
  { key: 'state', label: 'State' },
  { key: 'height', label: 'Height' },
  { key: 'weight', label: 'Weight' },
  { key: 'kicking_foot', label: 'Kicking foot' },
  { key: 'contact_email', label: 'Contact email' },
  { key: 'contact_phone', label: 'Contact phone' },
  { key: 'hudl', label: 'Hudl link' },
  { key: 'x', label: 'X (Twitter)' },
] as const
export type RecruitingField = (typeof RECRUITING_FIELDS)[number]['key']
/** 'improvement' = the Rate of improvement chart: shown unless the athlete turns it off. */
export type RecruitingShow = Partial<Record<RecruitingField | 'improvement', boolean>>

/**
 * The saved recruiting_show setting as an object. Depending on the database it can come back
 * as JSON text ('{"school":true}') instead of an object, so text is read too.
 */
export function parseShow(v: unknown): RecruitingShow {
  if (typeof v === 'string') { try { v = JSON.parse(v) } catch { return {} } }
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as RecruitingShow) : {}
}

export const shows = (show: unknown, key: RecruitingField): boolean => parseShow(show)[key] === true

/** The Rate of improvement chart is on by default; only an explicit "off" hides it. */
export const showsImprovement = (show: unknown): boolean => parseShow(show).improvement !== false

/** A Hudl link is only ever an https link to hudl.com. */
export function cleanHudl(url: unknown): string | null {
  if (typeof url !== 'string') return null
  try {
    const u = new URL(url.trim())
    return u.protocol === 'https:' && (u.hostname === 'hudl.com' || u.hostname.endsWith('.hudl.com')) ? u.toString() : null
  } catch { return null }
}

/** "@name" -> "name"; only letters, numbers and underscores, as X allows. */
export function cleanXHandle(h: unknown): string | null {
  if (typeof h !== 'string') return null
  const s = h.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '').split(/[/?#]/)[0]
  return /^[A-Za-z0-9_]{1,15}$/.test(s) ? s : null
}

export const heightLabel = (inches: number) => `${Math.floor(inches / 12)}' ${inches % 12}"`

// ─── Highlight videos ────────────────────────────────────────────────────────

type Kick = { id: string; user_id?: string; created_at?: string; score?: number | null; kick_type?: string; video_url?: string | null; analysis?: any; recruiting_order?: number | null; exclude_from_recruiting?: boolean | null }

/** Marked "Exclude from recruiting" in My Kicks (a test video or someone else's kick). */
export const isExcluded = (k: { exclude_from_recruiting?: boolean | null }) => k.exclude_from_recruiting === true

/**
 * Kicks that count in recruiting numbers: graded by the current 10-checkpoint system
 * (analysis.scoringVersion = SCORING_VERSION) and not excluded. Older kicks stay in My Kicks.
 */
export function recruitingKicks<K extends Kick>(kicks: K[]): K[] {
  return kicks.filter(k => !isExcluded(k) && k.analysis?.scoringVersion === SCORING_VERSION)
}

/** The chosen recruiting videos, main one first. Excluded kicks are never shown. */
export function recruitingVideos<K extends Kick>(kicks: K[]): K[] {
  return kicks
    .filter(k => !isExcluded(k) && typeof k.recruiting_order === 'number' && k.recruiting_order >= 1 && k.recruiting_order <= MAX_RECRUITING_VIDEOS && k.video_url)
    .sort((a, b) => (a.recruiting_order as number) - (b.recruiting_order as number))
}

/** "From the side", "From behind" or "Side and behind", from the views saved with the analysis. */
export function cameraAngle(a: any): string | null {
  const v: string[] = Array.isArray(a?.views) ? a.views : []
  if (v.includes('side') && v.includes('back')) return 'Side and behind'
  if (v.includes('side')) return 'From the side'
  if (v.includes('back')) return 'From behind'
  return null
}

/**
 * Saves the order of the chosen videos (main first). Every other kick of the athlete is taken
 * off. Clears first, then sets 1, 2, 3, so two kicks never hold the same spot.
 */
export async function saveRecruitingOrder(sb: any, userId: string, orderedIds: string[]): Promise<boolean> {
  const ids = orderedIds.slice(0, MAX_RECRUITING_VIDEOS)
  const { error: clearErr } = await sb.from('kicks').update({ recruiting_order: null }).eq('user_id', userId).not('recruiting_order', 'is', null)
  if (clearErr) { console.error('[recruiting] clear failed:', clearErr.message); return false }
  for (let i = 0; i < ids.length; i++) {
    const { data, error } = await sb.from('kicks').update({ recruiting_order: i + 1 }).eq('id', ids[i]).eq('user_id', userId).select('id')
    if (error || !Array.isArray(data) || data.length !== 1) { console.error('[recruiting] save failed:', { id: ids[i], error: error?.message }); return false }
  }
  return true
}

/** Applies a new order in `setKicks` straight away, saves it, and puts it back if saving fails. */
export function applyRecruitingOrder(sb: any, userId: string | null, kicks: Kick[], orderedIds: string[], setKicks: (fn: (prev: any[]) => any[]) => void, done?: string) {
  if (!userId) { showToast("Couldn't save, try again"); return }
  const before = new Map(kicks.map(k => [k.id, k.recruiting_order ?? null]))
  const pos = new Map(orderedIds.map((id, i) => [id, i + 1]))
  setKicks(prev => prev.map(k => ({ ...k, recruiting_order: pos.get(k.id) ?? null })))
  saveRecruitingOrder(sb, userId, orderedIds).then(ok => {
    if (!ok) { setKicks(prev => prev.map(k => ({ ...k, recruiting_order: before.get(k.id) ?? null }))); showToast("Couldn't save, try again") }
    else if (done) showToast(done)
  })
}

/** Add or remove one kick from the Recruiting Profile (the button next to the Favorites star). */
export function toggleRecruiting(sb: any, userId: string | null, kicks: Kick[], kick: Kick, setKicks: (fn: (prev: any[]) => any[]) => void) {
  const chosen = recruitingVideos(kicks).map(k => k.id)
  if (chosen.includes(kick.id)) {
    applyRecruitingOrder(sb, userId, kicks, chosen.filter(id => id !== kick.id), setKicks, 'Removed from your Recruiting Profile')
    return
  }
  if (!kick.video_url) { showToast('Only kicks with video can go on your Recruiting Profile'); return }
  if (isExcluded(kick)) { showToast('This kick is excluded from recruiting. Turn that off first.'); return }
  if (chosen.length >= MAX_RECRUITING_VIDEOS) { showToast('You already have 3 recruiting videos. Remove one first.'); return }
  applyRecruitingOrder(sb, userId, kicks, [...chosen, kick.id], setKicks, 'Added to your Recruiting Profile')
}

// ─── Numbers for coaches ─────────────────────────────────────────────────────

/** Rate of improvement shows only with at least 5 counted kicks spread over at least 14 days. */
export const IMPROVEMENT_MIN_KICKS = 5
export const IMPROVEMENT_MIN_DAYS = 14
export function improvementReady(counted: Kick[]): boolean {
  const days = scoredKicks(counted).map(k => k.created_at ?? '').filter(Boolean).sort()
  if (days.length < IMPROVEMENT_MIN_KICKS) return false
  return (new Date(days[days.length - 1]).getTime() - new Date(days[0]).getTime()) / 86400000 >= IMPROVEMENT_MIN_DAYS
}

/** Technique after each scored kick (once there are 3), oldest first. Pass recruitingKicks(...). */
export function techniqueTimeline(kicks: Kick[]): { at: string; technique: number }[] {
  const scored = scoredKicks(kicks).sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  const out: { at: string; technique: number }[] = []
  scored.forEach((k, i) => {
    const t = techniqueScore(scored.slice(0, i + 1))
    if (t === null) return
    const day = (k.created_at ?? '').slice(0, 10)
    if (out.length && out[out.length - 1].at.slice(0, 10) === day) out[out.length - 1] = { at: k.created_at ?? '', technique: t }
    else out.push({ at: k.created_at ?? '', technique: t })
  })
  return out
}

/** The checkpoints graded Good on the latest kick, highest score first (up to 3), and the current Top Fix. */
export function strengthsAndFocus(kicks: Kick[]): { strongest: string[]; focus: string | null } {
  const strongest = reportCard(kicks)
    .filter(r => r.status === 'good' && r.latestScore !== null)
    .sort((a, b) => (b.latestScore as number) - (a.latestScore as number))
    .slice(0, 3)
    .map(r => r.name)
  const latest = analyzedKicks(kicks).slice(-1)[0]
  const key = latest?.analysis?.topFixKey
  const focus = key && CHECKS.some(c => c.key === key) ? checkName(key) : null
  return { strongest, focus }
}

/** Top Fixes later graded Good (the same rule as "Fixed ✓" on Progress). */
export const fixesFixed = (kicks: Kick[]) => pastFixes(kicks).filter(f => f.result === 'fixed').length

// ─── Self-reported kick results (made/missed and distance) ───────────────────────────────────
// Entered by the athlete, shown only on the recruiting profile. Never sent to the AI and never
// used in any score, badge or Progress number.

/** Kick result as stored: 'made' or 'missed', anything else = not entered. */
export const kickResult = (r: unknown): 'made' | 'missed' | null => (r === 'made' || r === 'missed' ? r : null)

/** Distance in yards when it's a sensible number, else null. */
export const kickDistance = (d: unknown): number | null => (typeof d === 'number' && Number.isFinite(d) && d > 0 ? Math.round(d) : null)

/** "✅ Made · 42 yds", "❌ Missed", "42 yds", or null when nothing was entered. */
export function resultLabel(result: unknown, distance: unknown): string | null {
  const r = kickResult(result), d = kickDistance(distance)
  const parts = [r === 'made' ? '✅ Made' : r === 'missed' ? '❌ Missed' : null, d !== null ? `${d} yds` : null].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

/** "Field goals logged: 14 made of 17 · Long: 48 yds" from every field goal with a result, or null. */
export function resultsSummary(kicks: { kick_type?: string | null; result?: unknown; distance?: unknown; exclude_from_recruiting?: boolean | null }[]): string | null {
  const fgs = kicks.filter(k => !isExcluded(k) && (k.kick_type ?? 'Field goal') === 'Field goal' && kickResult(k.result))
  if (!fgs.length) return null
  const made = fgs.filter(k => kickResult(k.result) === 'made')
  const long = Math.max(0, ...made.map(k => kickDistance(k.distance) ?? 0))
  return `Field goals logged: ${made.length} made of ${fgs.length}${long ? ` · Long: ${long} yds` : ''}`
}
