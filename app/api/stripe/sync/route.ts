import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

function planFromAmount(cents: number, interval: string = 'month'): 'pro' | 'all-american' | 'coach' {
  const monthly = interval === 'year' ? Math.round(cents / 12) : cents
  if (monthly >= 22425) return 'coach'
  if (monthly >= 3000) return 'all-american'
  return 'pro'
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await req.json()
    if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })

    const sb = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    )

    // Verify the user exists in Supabase
    const { data: { user }, error: userErr } = await sb.auth.admin.getUserById(userId)
    if (userErr || !user) {
      console.error('[sync] user not found:', userId, userErr)
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    console.log('[sync] syncing plan for userId:', userId, 'email:', user.email)

    // Get existing profile to check for stored customer ID
    const { data: profile } = await sb
      .from('profiles')
      .select('stripe_customer_id')
      .eq('id', userId)
      .maybeSingle()

    let customerId: string | null = profile?.stripe_customer_id || null

    // If no stored customer ID, search Stripe by email
    if (!customerId && user.email) {
      const customers = await stripe.customers.list({ email: user.email, limit: 1 })
      customerId = customers.data[0]?.id || null
      console.log('[sync] found Stripe customer by email:', customerId)
    }

    if (!customerId) {
      console.log('[sync] no Stripe customer found for userId:', userId)
      return NextResponse.json({ plan: 'free', synced: false, message: 'No Stripe customer found — no payment on record' })
    }

    // Look up subscriptions — include 'trialing' and 'incomplete' in addition to 'active'
    // so sync doesn't falsely report "no subscription" in the brief post-checkout window
    // before Stripe transitions a new subscription from incomplete → active.
    const allSubs = await stripe.subscriptions.list({
      customer: customerId,
      limit: 10,
    })
    const SYNC_STATUSES = ['active', 'trialing', 'incomplete']
    const sub = allSubs.data.find(s => SYNC_STATUSES.includes(s.status)) ?? null

    console.log('[sync] subscriptions found:', allSubs.data.length, 'matching:', sub?.id ?? 'none', 'customerId:', customerId)

    if (!sub) {
      return NextResponse.json({ plan: 'free', synced: false, message: 'No active subscription found in Stripe' })
    }
    const price = sub.items.data[0]?.price
    const unitAmount = price?.unit_amount ?? 0
    const plan = planFromAmount(unitAmount, price?.recurring?.interval)

    console.log('[sync] subscription found — subId:', sub.id, 'amount:', unitAmount, 'plan:', plan)

    const resetDate = new Date()
    resetDate.setMonth(resetDate.getMonth() + 1)
    resetDate.setDate(1)

    const { error: upsertError } = await sb.from('profiles').upsert({
      id: userId,
      plan,
      analyses_limit: 999999,
      stripe_customer_id: customerId,
      stripe_subscription_id: sub.id,
      plan_reset_date: resetDate.toISOString(),
    })

    if (upsertError) {
      console.error('[sync] upsert error:', upsertError)
      return NextResponse.json({ error: upsertError.message }, { status: 500 })
    }

    console.log('[sync] SUCCESS — userId:', userId, 'plan:', plan)
    return NextResponse.json({ plan, synced: true })
  } catch (err: any) {
    console.error('[sync] unexpected error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
