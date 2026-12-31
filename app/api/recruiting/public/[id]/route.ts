import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calcOVR, getTier, scoredKicks } from '@/lib/kicker'
import { PAID_PLANS } from '@/lib/plans'
import { getKickerAttributes, loadKnowledgeAnswers } from '@/lib/attributeScores'
import {
  shows, cleanHudl, cleanXHandle, heightLabel, recruitingVideos, cameraAngle,
  techniqueTimeline, strengthsAndFocus, fixesFixed, resultLabel, resultsSummary,
  recruitingKicks, improvementReady, showsImprovement,
} from '@/lib/recruiting'

// The public recruiting page (/r/[id]) for college coaches.
// Works only while the athlete's "Public recruiting profile" switch is on (and on a paid plan).
// Sends ONLY what the athlete chose to show. Videos: only the (up to 3) chosen recruiting
// videos, each through a link that expires after an hour. No other video, kick or note is sent.
const VIDEO_LINK_SECONDS = 60 * 60
const cleanViewName = (v: unknown): string | null => (v === 'side' || v === 'back' ? v : null)
const NO_STORE = { 'Cache-Control': 'private, no-store' }

// Always read live from the database. Next.js 14 otherwise stores the database reads made here
// and keeps serving the stored copy, so changes the athlete saved never reached the coach page.
export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
const noStoreFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: 'no-store' })

/** The storage path of a file in the kick-videos folder, only if it is in this athlete's own folder. */
function ownVideoPath(videoUrl: string | null | undefined, userId: string): string | null {
  if (!videoUrl) return null
  const at = videoUrl.indexOf('/kick-videos/')
  if (at < 0) return null
  const path = decodeURIComponent(videoUrl.slice(at + '/kick-videos/'.length).split('?')[0])
  return path.startsWith(`${userId}/`) && !path.includes('..') ? path : null
}

/** A link to the kick's thumbnail (the video's poster image), or null. */
async function posterUrl(admin: any, thumbnailUrl: string | null | undefined, userId: string): Promise<string | null> {
  if (!thumbnailUrl) return null
  const path = ownVideoPath(thumbnailUrl, userId)
  if (path) {
    const { data } = await admin.storage.from('kick-videos').createSignedUrl(path, VIDEO_LINK_SECONDS)
    return data?.signedUrl ?? null
  }
  // Thumbnails saved in the avatars folder (the fallback in lib/thumbnail.ts), own folder only.
  const at = thumbnailUrl.indexOf('/avatars/')
  if (at >= 0 && thumbnailUrl.slice(at + '/avatars/'.length).startsWith(`${userId}/`)) return thumbnailUrl
  return null
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Profile not found' }, { status: 404, headers: NO_STORE })
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { global: { fetch: noStoreFetch } })

    const { data: profile } = await admin.from('profiles')
      .select('id, name, is_public, plan, avatar_url, grad_year, school, state, height_in, weight_lb, kicking_foot, contact_email, contact_phone, hudl_url, x_handle, recruiting_show')
      .eq('id', id).maybeSingle()
    if (!profile || profile.is_public !== true) return NextResponse.json({ error: 'Profile not found' }, { status: 404, headers: NO_STORE })
    if (!PAID_PLANS.includes(profile.plan)) return NextResponse.json({ error: 'Recruiting profile not available' }, { status: 403, headers: NO_STORE })

    const KICK_COLS = 'id, kick_type, score, created_at, analysis, video_url, video_url_2, video_view, video_2_view, thumbnail_url, recruiting_order, result, distance'
    const loadKicks = (cols: string) => admin.from('kicks').select(cols).eq('user_id', id).order('created_at', { ascending: true })
    const [first, answers] = await Promise.all([loadKicks(`${KICK_COLS}, exclude_from_recruiting`), loadKnowledgeAnswers(admin, id)])
    // Before 2026-12-31_exclude_from_recruiting.sql is run the column doesn't exist: read without it.
    const { data: kickRows } = first.error ? await loadKicks(KICK_COLS) : first
    const kicks: any[] = kickRows || []
    // Recruiting numbers use only kicks graded by the current 10-checkpoint system, never excluded ones.
    const counted = recruitingKicks(kicks)

    // Highlight videos: the chosen ones only, each with a link that expires.
    const videos: { url: string; view: string | null; url2: string | null; view2: string | null; poster: string | null; kickType: string; score: number | null; date: string; angle: string | null; main: boolean; result: string | null }[] = []
    for (const k of recruitingVideos(kicks)) {
      const path = ownVideoPath(k.video_url, id)
      if (!path) continue
      const { data: signed } = await admin.storage.from('kick-videos').createSignedUrl(path, VIDEO_LINK_SECONDS)
      if (!signed?.signedUrl) continue
      // Two-clip kicks: the second angle, through the same kind of expiring link (own folder only).
      const path2 = ownVideoPath((k as any).video_url_2, id)
      const signed2 = path2 ? (await admin.storage.from('kick-videos').createSignedUrl(path2, VIDEO_LINK_SECONDS)).data : null
      const url2 = signed2?.signedUrl ?? null
      videos.push({ url: signed.signedUrl, view: url2 ? cleanViewName((k as any).video_view) : null, url2, view2: url2 ? cleanViewName((k as any).video_2_view) : null, poster: await posterUrl(admin, k.thumbnail_url, id), kickType: k.kick_type ?? 'Field goal', score: k.score ?? null, date: k.created_at ?? '', angle: cameraAngle(k.analysis), main: videos.length === 0, result: resultLabel((k as any).result, (k as any).distance) })
    }

    // Basics: name and position always; everything else only if the athlete turned it on.
    const show = profile.recruiting_show
    const basics: Record<string, string> = {}
    if (shows(show, 'photo') && profile.avatar_url) basics.photo = profile.avatar_url
    if (shows(show, 'grad_year') && profile.grad_year) basics.gradYear = String(profile.grad_year)
    if (shows(show, 'school') && profile.school) basics.school = profile.school
    if (shows(show, 'state') && profile.state) basics.state = profile.state
    if (shows(show, 'height') && profile.height_in) basics.height = heightLabel(profile.height_in)
    if (shows(show, 'weight') && profile.weight_lb) basics.weight = `${profile.weight_lb} lb`
    if (shows(show, 'kicking_foot') && profile.kicking_foot) basics.kickingFoot = profile.kicking_foot === 'left' ? 'Left-footed' : 'Right-footed'
    if (shows(show, 'contact_email') && profile.contact_email) basics.email = profile.contact_email
    if (shows(show, 'contact_phone') && profile.contact_phone) basics.phone = profile.contact_phone
    const hudl = shows(show, 'hudl') ? cleanHudl(profile.hudl_url) : null
    if (hudl) basics.hudl = hudl
    const x = shows(show, 'x') ? cleanXHandle(profile.x_handle) : null
    if (x) basics.x = x

    const ovr = calcOVR(counted)
    const attrs = getKickerAttributes(counted, answers)
    const timeline = techniqueTimeline(counted)
    const { strongest, focus } = strengthsAndFocus(counted)
    const fixed = fixesFixed(counted)
    const scored: { created_at?: string }[] = scoredKicks(counted as { score?: number | null; created_at?: string }[])
    const showImprovement = showsImprovement(show) && improvementReady(counted) && timeline.length >= 2

    return NextResponse.json({
      name: profile.name || 'Kicker',
      position: 'Kicker',
      basics,
      videos,
      scores: { ovr, tier: getTier(ovr, scoredKicks(counted).length > 0), technique: attrs.technique, knowledge: attrs.knowledge, application: attrs.application },
      improvement: showImprovement ? { points: timeline.slice(-12), first: timeline[0], latest: timeline[timeline.length - 1] } : null,
      strongest,
      focus,
      fixedCount: fixed > 0 ? fixed : null,
      // Self-reported by the athlete; display only (never used in any score above).
      resultsSummary: resultsSummary(kicks),
      activity: { analyzed: scored.length, since: scored.map(k => k.created_at ?? '').filter(Boolean).sort()[0] ?? null },
    }, { headers: NO_STORE })
  } catch (err: any) {
    console.error('[recruiting/public] failed:', err?.message)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500, headers: NO_STORE })
  }
}
