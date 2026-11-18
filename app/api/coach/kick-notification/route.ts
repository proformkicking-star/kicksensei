import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

// POST — notify a coach that their athlete just logged a kick
// Body: { kickId }
export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ ok: false })

  const { data: { user }, error } = await sb().auth.getUser(token)
  if (error || !user) return NextResponse.json({ ok: false })

  let kickId: string
  try {
    const body = await req.json()
    kickId = body.kickId
  } catch {
    return NextResponse.json({ ok: false })
  }

  if (!kickId) return NextResponse.json({ ok: false })

  // Find the coach (if any) for this athlete
  const { data: rel } = await sb()
    .from('coach_athletes')
    .select('coach_id')
    .eq('athlete_id', user.id)
    .maybeSingle()

  if (!rel?.coach_id) return NextResponse.json({ ok: true, notified: false })

  // Get athlete name for the notification body
  const { data: athleteProfile } = await sb()
    .from('profiles')
    .select('name')
    .eq('id', user.id)
    .maybeSingle()
  const athleteName = athleteProfile?.name || 'Your athlete'

  try {
    await sb().from('notifications').insert({
      user_id: rel.coach_id,
      type: 'athlete_kick',
      title: 'Athlete logged a kick',
      body: `${athleteName} just logged a new kick — check it out`,
      kick_id: kickId,
      read: false,
    })
  } catch {}

  return NextResponse.json({ ok: true, notified: true })
}
