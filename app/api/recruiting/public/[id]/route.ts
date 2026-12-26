import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calcOVR, getTier, scoredKicks } from '@/lib/kicker'
import { PAID_PLANS } from '@/lib/plans'
import { getKickerAttributes, loadKnowledgeAnswers } from '@/lib/attributeScores'
import {
  shows, cleanHudl, cleanXHandle, heightLabel, recruitingVideos, cameraAngle,
  techniqueTimeline, strengthsAndFocus, fixesFixed,
} from '@/lib/recruiting'

// The public recruiting page (/r/[id]) for college coaches.
// Works only while the athlete's "Public recruiting profile" switch is on (and on a paid plan).
// Sends ONLY what the athlete chose to show. Videos: only the (up to 3) chosen recruiting
// videos, each through a link that expires after an hour. No other video, kick or note is sent.
const VIDEO_LINK_SECONDS = 60 * 60
const NO_STORE = { 'Cache-Control': 'private, no-store' }

/** The storage path of a kick video, only if it is in this athlete's own folder. */
function ownVideoPath(videoUrl: string | null | undefined, userId: string): string | null {
  if (!videoUrl) return null
  const at = videoUrl.indexOf('/kick-videos/')
  if (at < 0) return null
  const path = decodeURIComponent(videoUrl.slice(at + '/kick-videos/'.length).split('?')[0])
  return path.startsWith(`${userId}/`) && !path.includes('..') ? path : null
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Profile not found' }, { status: 404, headers: NO_STORE })
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)

    const { data: profile } = await admin.from('profiles')
      .select('id, name, is_public, plan, avatar_url, grad_year, school, state, height_in, weight_lb, kicking_foot, contact_email, contact_phone, hudl_url, x_handle, recruiting_show')
      .eq('id', id).maybeSingle()
    if (!profile || profile.is_public !== true) return NextResponse.json({ error: 'Profile not found' }, { status: 404, headers: NO_STORE })
    if (!PAID_PLANS.includes(profile.plan)) return NextResponse.json({ error: 'Recruiting profile not available' }, { status: 403, headers: NO_STORE })

    const [{ data: kickRows }, answers] = await Promise.all([
      admin.from('kicks').select('id, kick_type, score, created_at, analysis, video_url, recruiting_order').eq('user_id', id).order('created_at', { ascending: true }),
      loadKnowledgeAnswers(admin, id),
    ])
    const kicks = kickRows || []

    // Highlight videos: the chosen ones only, each with a link that expires.
    const videos: { url: string; kickType: string; score: number | null; date: string; angle: string | null; main: boolean }[] = []
    for (const k of recruitingVideos(kicks)) {
      const path = ownVideoPath(k.video_url, id)
      if (!path) continue
      const { data: signed } = await admin.storage.from('kick-videos').createSignedUrl(path, VIDEO_LINK_SECONDS)
      if (!signed?.signedUrl) continue
      videos.push({ url: signed.signedUrl, kickType: k.kick_type ?? 'Field goal', score: k.score ?? null, date: k.created_at ?? '', angle: cameraAngle(k.analysis), main: videos.length === 0 })
    }

    // TEMPORARY DIAGNOSTIC (preview only, removed after): types and yes/no only, no values.
    if (process.env.VERCEL_ENV === 'preview' && _req.nextUrl.searchParams.get('diag') === '1') {
      const rs: any = profile.recruiting_show
      return NextResponse.json({
        showType: rs === null ? 'null' : Array.isArray(rs) ? 'array' : typeof rs,
        showKeysTrue: rs && typeof rs === 'object' ? Object.keys(rs).filter(k => rs[k] === true) : null,
        showTextStart: typeof rs === 'string' ? rs.slice(0, 40) : null,
        filled: Object.fromEntries(['avatar_url', 'grad_year', 'school', 'state', 'height_in', 'weight_lb', 'kicking_foot', 'contact_email', 'contact_phone', 'hudl_url', 'x_handle'].map(k => [k, (profile as any)[k] !== null && (profile as any)[k] !== undefined])),
        returnedColumns: Object.keys(profile),
        freshReadNoStore: await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?id=eq.${id}&select=grad_year,school,recruiting_show`, {
          headers: { apikey: process.env.SUPABASE_SERVICE_KEY!, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}` }, cache: 'no-store',
        }).then(r => r.json()).then((rows: any[]) => rows?.[0] ? { grad_year_filled: rows[0].grad_year !== null, school_filled: rows[0].school !== null, showKeysTrue: Object.keys(rows[0].recruiting_show || {}).filter(k => rows[0].recruiting_show[k] === true).length } : null),
        databaseProject: (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/^https?:\/\//, '').split('.')[0],
        rowTimes: await admin.from('profiles').select('*').eq('id', id).maybeSingle().then(({ data }) => data ? Object.fromEntries(Object.entries(data).filter(([k]) => /(_at|_date)$/.test(k) && !/plan_reset|trial/.test(k))) : null),
      }, { headers: NO_STORE })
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

    const ovr = calcOVR(kicks)
    const attrs = getKickerAttributes(kicks, answers)
    const timeline = techniqueTimeline(kicks)
    const { strongest, focus } = strengthsAndFocus(kicks)
    const fixed = fixesFixed(kicks)
    const scored: { created_at?: string }[] = scoredKicks(kicks as { score?: number | null; created_at?: string }[])

    return NextResponse.json({
      name: profile.name || 'Kicker',
      position: 'Kicker',
      basics,
      videos,
      scores: { ovr, tier: getTier(ovr), technique: attrs.technique, knowledge: attrs.knowledge, application: attrs.application },
      improvement: timeline.length >= 2 ? { points: timeline.slice(-12), first: timeline[0], latest: timeline[timeline.length - 1] } : null,
      strongest,
      focus,
      fixedCount: fixed > 0 ? fixed : null,
      activity: { analyzed: scored.length, since: scored.map(k => k.created_at ?? '').filter(Boolean).sort()[0] ?? null },
    }, { headers: NO_STORE })
  } catch (err: any) {
    console.error('[recruiting/public] failed:', err?.message)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500, headers: NO_STORE })
  }
}
