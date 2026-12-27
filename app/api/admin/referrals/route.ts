import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser, serviceClient } from '@/lib/serverAuth'
import { isAdmin } from '@/lib/admin'
import { refreshReferrer } from '@/lib/referralsServer'

export const dynamic = 'force-dynamic'
const NO_CACHE = { 'Cache-Control': 'no-store, max-age=0' }

async function people(admin: any, ids: string[]) {
  const uniq = Array.from(new Set(ids)).slice(0, 300)
  const { data: profs } = uniq.length ? await admin.from('profiles').select('id, name, age').in('id', uniq) : { data: [] }
  const emails = await Promise.all(uniq.map(async id => [id, (await admin.auth.admin.getUserById(id)).data?.user?.email ?? null] as const))
  const out: Record<string, { name: string | null; age: number | null; email: string | null }> = {}
  for (const id of uniq) {
    const p = (profs ?? []).find((x: any) => x.id === id)
    out[id] = { name: p?.name ?? null, age: p?.age ?? null, email: emails.find(e => e[0] === id)?.[1] ?? null }
  }
  return out
}

/** Sessions earned / booked / completed, and every referral, for the admin only. */
export async function GET(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!isAdmin(user?.id)) return NextResponse.json({ error: 'Not available' }, { status: 403, headers: NO_CACHE })
  const admin = serviceClient()
  const { data: refs, error } = await admin.from('referrals').select('*').order('created_at', { ascending: false }).limit(1000)
  if (error) return NextResponse.json({ error: error.message }, { status: 503, headers: NO_CACHE })
  // Bring 30-day paid counts and rewards up to date for everyone with a friend who is paying.
  for (const id of Array.from(new Set((refs ?? []).filter((r: any) => r.paid_since || r.first_analysis_at).map((r: any) => r.referrer_id)))) {
    try { await refreshReferrer(admin, id as string) } catch {}
  }
  const [{ data: rows }, { data: rewards }] = await Promise.all([
    admin.from('referrals').select('*').order('created_at', { ascending: false }).limit(1000),
    admin.from('referral_rewards').select('*').eq('reward', 'mike_session').order('earned_at', { ascending: false }),
  ])
  const who = await people(admin, [...(rows ?? []).flatMap((r: any) => [r.referrer_id, r.referred_id]), ...(rewards ?? []).map((r: any) => r.user_id)])
  return NextResponse.json({ referrals: rows ?? [], sessions: rewards ?? [], people: who }, { headers: NO_CACHE })
}

/** Mark a session booked or completed. */
export async function POST(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!isAdmin(user?.id)) return NextResponse.json({ error: 'Not available' }, { status: 403, headers: NO_CACHE })
  const { id, status } = await req.json().catch(() => ({}))
  if (typeof id !== 'string' || !['earned', 'booked', 'completed'].includes(status)) return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: NO_CACHE })
  const now = new Date().toISOString()
  const patch = status === 'completed' ? { status, completed_at: now } : status === 'booked' ? { status, booked_at: now, completed_at: null } : { status, booked_at: null, completed_at: null }
  const { error } = await serviceClient().from('referral_rewards').update(patch).eq('id', id).eq('reward', 'mike_session')
  if (error) return NextResponse.json({ error: error.message }, { status: 503, headers: NO_CACHE })
  return NextResponse.json({ ok: true }, { headers: NO_CACHE })
}
