import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser, serviceClient } from '@/lib/serverAuth'
import { needsGuardian } from '@/lib/referrals'

export const dynamic = 'force-dynamic'
const NO_CACHE = { 'Cache-Control': 'no-store, max-age=0' }

/** "Book your session": records the request (shown on Admin). The email itself is sent by the athlete. */
export async function POST(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!user) return NextResponse.json({ error: 'Sign in' }, { status: 401, headers: NO_CACHE })
  const guardianConfirmed = (await req.json().catch(() => ({})))?.guardianConfirmed === true
  const admin = serviceClient()
  const [{ data: reward }, { data: prof }] = await Promise.all([
    admin.from('referral_rewards').select('*').eq('user_id', user.id).eq('reward', 'mike_session').maybeSingle(),
    admin.from('profiles').select('name, age').eq('id', user.id).maybeSingle(),
  ])
  if (!reward) return NextResponse.json({ ok: false, message: 'No session earned yet.' }, { status: 400, headers: NO_CACHE })
  if (reward.status === 'completed') return NextResponse.json({ ok: false, message: 'This session is already completed.' }, { status: 400, headers: NO_CACHE })
  const guardian = needsGuardian(prof?.age)
  if (guardian && !guardianConfirmed) return NextResponse.json({ ok: false, message: 'A parent or guardian must confirm first.' }, { status: 400, headers: NO_CACHE })
  if (reward.status === 'earned') {
    if (reward.book_by && new Date(reward.book_by).getTime() < Date.now()) return NextResponse.json({ ok: false, message: 'The time to book this session has passed.' }, { status: 400, headers: NO_CACHE })
    const { error } = await admin.from('referral_rewards')
      .update({ status: 'booked', booked_at: new Date().toISOString(), guardian_confirmed: guardian ? guardianConfirmed : false })
      .eq('id', reward.id).eq('status', 'earned')
    if (error) return NextResponse.json({ ok: false, message: 'Could not record the booking right now.' }, { status: 503, headers: NO_CACHE })
  }
  return NextResponse.json({ ok: true, name: prof?.name || 'ProForm athlete', email: user.email ?? '', guardian }, { headers: NO_CACHE })
}
