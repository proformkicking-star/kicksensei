import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser, serviceClient } from '@/lib/serverAuth'
import { claimRefusal, cleanCode, CLAIM_MESSAGES } from '@/lib/referrals'

export const dynamic = 'force-dynamic'
const NO_CACHE = { 'Cache-Control': 'no-store, max-age=0' }

/** Does this invite code exist? (onboarding checks it before moving on). */
export async function GET(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!user) return NextResponse.json({ error: 'Sign in' }, { status: 401, headers: NO_CACHE })
  const code = cleanCode(req.nextUrl.searchParams.get('code'))
  if (!code) return NextResponse.json({ ok: false, message: CLAIM_MESSAGES.invalid }, { headers: NO_CACHE })
  const { data } = await serviceClient().from('referral_codes').select('user_id').eq('code', code).maybeSingle()
  if (!data) return NextResponse.json({ ok: false, message: CLAIM_MESSAGES.invalid }, { headers: NO_CACHE })
  if (data.user_id === user.id) return NextResponse.json({ ok: false, message: CLAIM_MESSAGES.self }, { headers: NO_CACHE })
  return NextResponse.json({ ok: true }, { headers: NO_CACHE })
}

/** Links a new account to the code's owner (once, never to themselves). */
export async function POST(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!user) return NextResponse.json({ error: 'Sign in' }, { status: 401, headers: NO_CACHE })
  const code = cleanCode((await req.json().catch(() => ({})))?.code)
  const admin = serviceClient()
  const owner = code ? (await admin.from('referral_codes').select('user_id').eq('code', code).maybeSingle()).data : null
  const [linked, analyzed, referrer] = await Promise.all([
    admin.from('referrals').select('id').eq('referred_id', user.id).maybeSingle(),
    admin.from('kicks').select('id').eq('user_id', user.id).not('analysis', 'is', null).limit(1),
    owner ? admin.auth.admin.getUserById(owner.user_id) : Promise.resolve({ data: { user: null } }),
  ])
  const refusal = claimRefusal({
    userId: user.id, userEmail: user.email, userCreatedAt: user.created_at,
    referrerId: owner?.user_id ?? null, referrerEmail: (referrer as any)?.data?.user?.email,
    alreadyLinked: !!linked.data, hasAnalysis: !!analyzed.data?.length,
  })
  if (refusal) return NextResponse.json({ ok: false, reason: refusal, message: CLAIM_MESSAGES[refusal] }, { headers: NO_CACHE })
  const { error } = await admin.from('referrals').insert({ referrer_id: owner!.user_id, referred_id: user.id, code })
  if (error) {
    if (error.code === '23505') return NextResponse.json({ ok: false, reason: 'already', message: CLAIM_MESSAGES.already }, { headers: NO_CACHE })
    console.error('[referrals] claim failed:', error.message)
    return NextResponse.json({ ok: false, message: 'Could not add the invite right now.' }, { status: 503, headers: NO_CACHE })
  }
  // Already a paying Pro member when linked: their 30 days start now.
  const { data: prof } = await admin.from('profiles').select('plan, subscription_status').eq('id', user.id).maybeSingle()
  if (prof?.plan === 'pro' && prof?.subscription_status === 'active') {
    await admin.from('referrals').update({ paid_since: new Date().toISOString() }).eq('referred_id', user.id).is('paid_since', null)
  }
  return NextResponse.json({ ok: true }, { headers: NO_CACHE })
}
