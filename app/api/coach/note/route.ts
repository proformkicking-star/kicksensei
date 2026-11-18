import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

async function getCoachUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return null
  const { data: { user }, error } = await sb().auth.getUser(token)
  if (error || !user) return null
  const { data: profile } = await sb().from('profiles').select('plan').eq('id', user.id).maybeSingle()
  if (profile?.plan !== 'coach') return null
  return user
}

// POST /api/coach/note — upsert a note on a kick
export async function POST(req: NextRequest) {
  const coach = await getCoachUser(req)
  if (!coach) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { kickId, note } = await req.json()
  if (!kickId) return NextResponse.json({ error: 'kickId required' }, { status: 400 })

  // verify the kick belongs to one of this coach's athletes
  const { data: kick } = await sb().from('kicks').select('user_id').eq('id', kickId).maybeSingle()
  if (!kick) return NextResponse.json({ error: 'Kick not found' }, { status: 404 })

  const { data: rel } = await sb()
    .from('coach_athletes')
    .select('id')
    .eq('coach_id', coach.id)
    .eq('athlete_id', kick.user_id)
    .maybeSingle()

  if (!rel) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if (!note || note.trim() === '') {
    await sb().from('kick_notes').delete().eq('kick_id', kickId).eq('coach_id', coach.id)
    return NextResponse.json({ ok: true, deleted: true })
  }

  const { error } = await sb().from('kick_notes').upsert(
    { kick_id: kickId, coach_id: coach.id, note: note.trim(), updated_at: new Date().toISOString() },
    { onConflict: 'kick_id,coach_id' }
  )

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Fire notification for the athlete (fail silently if table doesn't exist yet)
  try {
    const { data: coachProfile } = await sb().from('profiles').select('name').eq('id', coach.id).maybeSingle()
    const coachName = coachProfile?.name || 'Your coach'
    await sb().from('notifications').upsert(
      { user_id: kick.user_id, type: 'coach_note', title: 'New coach feedback', body: `${coachName} left feedback on your kick`, kick_id: kickId, read: false },
      { onConflict: 'user_id,kick_id,type' }
    )
  } catch {}

  return NextResponse.json({ ok: true })
}
