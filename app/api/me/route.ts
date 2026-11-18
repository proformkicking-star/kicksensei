import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'

function sbService() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

function planFromAmount(cents: number, interval?: string): 'pro' | 'all-american' | 'coach' {
  const monthly = interval === 'year' ? Math.round(cents / 12) : cents
  if (monthly >= 22425) return 'coach'
  if (monthly >= 3000) return 'all-american'
  return 'pro'
}

export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json(null, { status: 401 })

  const sb = sbService()
  const { data: { user }, error } = await sb.auth.getUser(token)
  if (error || !user) return NextResponse.json(null, { status: 401 })

  const { data: prof, error: profError } = await sb
    .from('profiles')
    .select('plan, analyses_used, analyses_limit, plan_reset_date, onboarding_complete, stripe_customer_id, stripe_subscription_id')
    .eq('id', user.id)
    .maybeSingle()

  console.log('[/api/me] userId:', user.id, 'email:', user.email, 'plan:', prof?.plan ?? 'NO ROW', 'analyses_limit:', prof?.analyses_limit ?? 'NO ROW', 'profError:', profError?.message ?? null)

  const NO_CACHE = { headers: { 'Cache-Control': 'no-store, max-age=0' } }

  if (!prof) {
    return NextResponse.json({ plan: 'free', analyses_used: 0, analyses_limit: 5, plan_reset_date: null, onboarding_complete: false }, NO_CACHE)
  }

  // Self-heal: if plan is 'free' but a Stripe customer ID exists on the profile,
  // the webhook may have failed to sync. Do a quick Stripe check and heal if active.
  // Guard: only runs for free users with a stripe_customer_id — an infrequent, cheap check.
  if (prof.plan === 'free' && prof.stripe_customer_id && process.env.STRIPE_SECRET_KEY) {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
      const subs = await stripe.subscriptions.list({
        customer: prof.stripe_customer_id,
        status: 'active',
        limit: 1,
      })
      if (subs.data.length > 0) {
        const sub = subs.data[0]
        const price = sub.items.data[0]?.price
        const healedPlan = planFromAmount(price?.unit_amount ?? 0, price?.recurring?.interval)
        const resetDate = new Date()
        resetDate.setMonth(resetDate.getMonth() + 1)
        resetDate.setDate(1)

        console.log('[/api/me] SELF-HEAL: active Stripe sub found but plan=free — upgrading to', healedPlan, 'userId:', user.id, 'email:', user.email, 'subId:', sub.id)

        await sb.from('profiles').update({
          plan: healedPlan,
          analyses_limit: 999999,
          stripe_subscription_id: sub.id,
          plan_reset_date: resetDate.toISOString(),
        }).eq('id', user.id)

        return NextResponse.json({
          plan: healedPlan,
          analyses_used: prof.analyses_used,
          analyses_limit: 999999,
          plan_reset_date: resetDate.toISOString(),
          onboarding_complete: prof.onboarding_complete,
        }, NO_CACHE)
      }
    } catch (e: any) {
      console.error('[/api/me] self-heal stripe check failed:', e.message, 'userId:', user.id, 'email:', user.email)
      // Non-fatal — fall through and return stored profile
    }
  }

  const { stripe_customer_id: _sc, stripe_subscription_id: _ss, ...clientSafeProf } = prof
  return NextResponse.json(clientSafeProf, NO_CACHE)
}
