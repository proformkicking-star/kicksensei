import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calcOVR } from '@/lib/kicker'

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

// GET /api/coach/athletes — list all athletes for the authenticated coach
export async function GET(req: NextRequest) {
  const coach = await getCoachUser(req)
  if (!coach) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: rows } = await sb()
    .from('coach_athletes')
    .select('id, athlete_email, athlete_id, invited_at')
    .eq('coach_id', coach.id)
    .order('invited_at', { ascending: false })

  const athletes = await Promise.all((rows || []).map(async (row) => {
    if (!row.athlete_id) {
      return { id: row.id, email: row.athlete_email, status: 'pending', athlete_id: null, name: null, ovr: null, kicksCount: 0, avgTechnique: null }
    }

    const [{ data: profile }, { data: kicks }] = await Promise.all([
      sb().from('profiles').select('name, avatar_url').eq('id', row.athlete_id).maybeSingle(),
      sb().from('kicks').select('distance, score, kick_type, created_at').eq('user_id', row.athlete_id),
    ])

    const ks = kicks || []
    const ovr = calcOVR(ks)
    const avgTechnique = ks.length ? Math.round(ks.reduce((s: number, k: any) => s + k.score, 0) / ks.length) : null
    const lastKickAt = ks.length
      ? ks.reduce((latest: string, k: any) => k.created_at > latest ? k.created_at : latest, ks[0].created_at)
      : null

    return {
      id: row.id,
      email: row.athlete_email,
      status: 'active',
      athlete_id: row.athlete_id,
      name: profile?.name || null,
      avatar_url: profile?.avatar_url || null,
      ovr,
      kicksCount: ks.length,
      avgTechnique,
      lastKickAt,
    }
  }))

  return NextResponse.json({ athletes })
}

// POST /api/coach/athletes — invite athlete by email
export async function POST(req: NextRequest) {
  const coach = await getCoachUser(req)
  if (!coach) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { email } = await req.json()
  if (!email || typeof email !== 'string') return NextResponse.json({ error: 'Email required' }, { status: 400 })

  const normalised = email.trim().toLowerCase()

  // look up athlete_id from auth users
  const { data: { users } } = await sb().auth.admin.listUsers({ perPage: 1000 })
  const match = users.find((u) => u.email?.toLowerCase() === normalised)

  const { error } = await sb().from('coach_athletes').upsert(
    { coach_id: coach.id, athlete_email: normalised, athlete_id: match?.id ?? null },
    { onConflict: 'coach_id,athlete_email' }
  )

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Send invite email via Resend (fail silently if not configured)
  const resendKey = process.env.RESEND_API_KEY
  if (resendKey && !match) {
    const { data: coachProfile } = await sb().from('profiles').select('name').eq('id', coach.id).maybeSingle()
    const coachName = coachProfile?.name || 'Your coach'
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resendKey}` },
      body: JSON.stringify({
        from: 'KickSensei <noreply@kicksensei.vercel.app>',
        to: [normalised],
        subject: `${coachName} added you to their KickSensei roster`,
        html: `<p>${coachName} has added you as an athlete on KickSensei.</p><p>Sign up at <a href="https://kicksensei.vercel.app">kicksensei.vercel.app</a> with this email address to connect with your coach and start tracking your kicks.</p>`,
      }),
    }).catch(() => {})
  }

  return NextResponse.json({ ok: true, linked: !!match })
}

// DELETE /api/coach/athletes?id=<coach_athletes.id> — remove athlete from roster
export async function DELETE(req: NextRequest) {
  const coach = await getCoachUser(req)
  if (!coach) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const rowId = new URL(req.url).searchParams.get('id')
  if (!rowId) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const { error } = await sb()
    .from('coach_athletes')
    .delete()
    .eq('id', rowId)
    .eq('coach_id', coach.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
