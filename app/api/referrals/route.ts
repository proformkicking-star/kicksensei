import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser, serviceClient } from '@/lib/serverAuth'
import { ensureCode, refreshReferrer } from '@/lib/referralsServer'
import { needsGuardian } from '@/lib/referrals'

export const dynamic = 'force-dynamic'
const NO_CACHE = { 'Cache-Control': 'no-store, max-age=0' }

/** The signed-in athlete's invite code, progress counts (never names) and rewards. */
export async function GET(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!user) return NextResponse.json({ error: 'Sign in' }, { status: 401, headers: NO_CACHE })
  const admin = serviceClient()
  try {
    const code = await ensureCode(admin, user.id)
    if (!code) return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: NO_CACHE })
    const { counts, rewards } = await refreshReferrer(admin, user.id)
    const { data: prof } = await admin.from('profiles').select('age').eq('id', user.id).maybeSingle()
    const session = rewards.find(r => r.reward === 'mike_session') ?? null
    return NextResponse.json({
      code, counts,
      captain: rewards.some(r => r.reward === 'captain_frame'),
      session: session && { status: session.status, earned_at: session.earned_at, book_by: session.book_by, booked_at: session.booked_at, completed_at: session.completed_at },
      needsGuardian: needsGuardian(prof?.age),
    }, { headers: NO_CACHE })
  } catch (e: any) {
    console.error('[referrals] GET failed:', e?.message)
    return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: NO_CACHE })
  }
}
