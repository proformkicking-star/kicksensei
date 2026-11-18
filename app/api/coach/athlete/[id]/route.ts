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

// GET /api/coach/athlete/[id] — get athlete_id's kicks + coach notes
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const coach = await getCoachUser(req)
  if (!coach) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const athleteId = params.id

  // verify relationship
  const { data: rel } = await sb()
    .from('coach_athletes')
    .select('id')
    .eq('coach_id', coach.id)
    .eq('athlete_id', athleteId)
    .maybeSingle()

  if (!rel) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const [{ data: profile }, { data: kicks }] = await Promise.all([
    sb().from('profiles').select('name, avatar_url, age').eq('id', athleteId).maybeSingle(),
    sb().from('kicks').select('*').eq('user_id', athleteId).order('created_at', { ascending: false }),
  ])

  if (!kicks?.length) return NextResponse.json({ profile, kicks: [] })

  const kickIds = kicks.map((k: any) => k.id)
  const { data: notes } = await sb()
    .from('kick_notes')
    .select('kick_id, note, updated_at')
    .eq('coach_id', coach.id)
    .in('kick_id', kickIds)

  const noteMap: Record<string, string> = {}
  for (const n of notes || []) noteMap[n.kick_id] = n.note

  const kicksWithNotes = kicks.map((k: any) => ({ ...k, coachNote: noteMap[k.id] ?? null }))

  return NextResponse.json({ profile, kicks: kicksWithNotes })
}
