// Saving a kick row with the analysis columns added by the migrations in
// supabase/migrations/ (2026-12-14 ten attributes, 2026-12-21 nine checks).
import type { SupabaseClient } from '@supabase/supabase-js'
import { attributeScoreMap, isV2Analysis } from '@/lib/attributes'
import { checkScoreMap, isV3Analysis } from '@/lib/checks'

/** Values for the newer kicks columns (analysis_version, attribute_scores, top_fix_attribute, ...). */
export function attributeColumns(analysis: any): Record<string, unknown> {
  if (isV3Analysis(analysis)) {
    return {
      analysis_version: 3,
      attribute_scores: checkScoreMap(analysis),
      top_fix_attribute: analysis.topFixKey,
      camera_angles: analysis.views.length ? analysis.views : null,
      tee_height_in: analysis.inputs?.teeHeightIn ?? null,
    }
  }
  if (isV2Analysis(analysis)) {
    return {
      analysis_version: 2,
      attribute_scores: attributeScoreMap(analysis),
      top_fix_attribute: analysis.topFixKey,
      camera_angles: analysis.angles?.length ? analysis.angles : null,
    }
  }
  return {}
}

// PostgREST "column not found in schema cache" / Postgres "undefined column".
const isMissingColumn = (e: any) => e?.code === 'PGRST204' || e?.code === '42703'

/** Second-clip columns (2026-12-30_kick_second_video.sql). */
const SECOND_VIDEO_KEYS = ['video_url_2', 'video_view', 'video_2_view']

/**
 * Insert a kick, including the newer analysis and second-clip columns. If a migration has not
 * been run yet (columns missing), retry without them so the kick is still saved.
 */
export async function insertKick(sb: SupabaseClient, row: Record<string, unknown>, analysis: any) {
  const extras = attributeColumns(analysis)
  const first = await sb.from('kicks').insert({ ...row, ...extras }).select('id').single()
  if (!first.error || !isMissingColumn(first.error)) return first
  const base = Object.fromEntries(Object.entries(row).filter(([k]) => !SECOND_VIDEO_KEYS.includes(k)))
  if (Object.keys(base).length < Object.keys(row).length) {
    console.warn('[saveKick] second-video columns missing; run 2026-12-30_kick_second_video.sql')
    const second = await sb.from('kicks').insert({ ...base, ...extras }).select('id').single()
    if (!second.error || !Object.keys(extras).length || !isMissingColumn(second.error)) return second
  } else if (!Object.keys(extras).length) return first
  console.warn('[saveKick] analysis columns missing; run the migrations in supabase/migrations/')
  return sb.from('kicks').insert(base).select('id').single()
}
