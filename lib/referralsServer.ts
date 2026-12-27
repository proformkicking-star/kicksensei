// Server-only: referral bookkeeping with the service key (the tables are closed to the app).
import { addMonths, BOOK_WITHIN_MONTHS, newCode, newlyQualified, referralCounts, rewardsReached, type ReferralRow } from './referrals'

/** The athlete's code, created on first use. */
export async function ensureCode(admin: any, userId: string): Promise<string | null> {
  const { data } = await admin.from('referral_codes').select('code').eq('user_id', userId).maybeSingle()
  if (data?.code) return data.code
  for (let i = 0; i < 6; i++) {
    const code = newCode()
    const { error } = await admin.from('referral_codes').insert({ user_id: userId, code })
    if (!error) return code
    if (error.code !== '23505') { console.error('[referrals] code not created:', error.message); return null }
    // 23505 = taken (or created at the same moment): try again / read it back
    const again = await admin.from('referral_codes').select('code').eq('user_id', userId).maybeSingle()
    if (again.data?.code) return again.data.code
  }
  return null
}

/** Counts 30-day paid friends, records rewards reached (each once), and returns the state. */
export async function refreshReferrer(admin: any, referrerId: string) {
  const { data, error } = await admin.from('referrals')
    .select('referrer_id, referred_id, created_at, first_analysis_at, paid_since, qualified_paid_at').eq('referrer_id', referrerId)
  if (error) throw new Error(error.message)
  const rows: ReferralRow[] = data ?? []
  for (const q of newlyQualified(rows)) {
    await admin.from('referrals').update({ qualified_paid_at: q.qualified_paid_at }).eq('referred_id', q.referred_id).is('qualified_paid_at', null)
    const r = rows.find(x => x.referred_id === q.referred_id); if (r) r.qualified_paid_at = q.qualified_paid_at
  }
  const counts = referralCounts(rows)
  const reached = rewardsReached(counts)
  if (reached.length) {
    const now = new Date()
    await admin.from('referral_rewards').upsert(reached.map(reward => ({
      user_id: referrerId, reward, ...(reward === 'mike_session' ? { book_by: addMonths(now, BOOK_WITHIN_MONTHS).toISOString() } : {}),
    })), { onConflict: 'user_id,reward', ignoreDuplicates: true })
  }
  const { data: rewards } = await admin.from('referral_rewards').select('*').eq('user_id', referrerId)
  return { rows, counts, rewards: (rewards ?? []) as any[] }
}
