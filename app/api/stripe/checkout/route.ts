import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { stripe } from '@/lib/stripeServer'
import { getRequestUser, serviceClient } from '@/lib/serverAuth'
import { PAYMENTS_ENABLED } from '@/lib/plans'


const PLAN_CONFIGS = {
  pro_monthly:           { amount: 1999,   interval: 'month' as const, name: 'Pro',          limit: null },
  pro_yearly:            { amount: 20868,  interval: 'year'  as const, name: 'Pro',          limit: null },
}

const BLOCKING_STATUSES = ['active', 'trialing', 'past_due'] as const

export async function POST(req: NextRequest) {
  // New sign-ups are "Coming soon" (lib/plans.ts PAYMENTS_ENABLED). Existing subscriptions are unaffected.
  if (!PAYMENTS_ENABLED) return NextResponse.json({ error: 'New memberships are coming soon.' }, { status: 403 })
  try {
    const { planId, billing } = await req.json()
    const key = `${planId}_${billing}` as keyof typeof PLAN_CONFIGS
    const config = PLAN_CONFIGS[key]
    if (!config) return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })

    // The user comes from the login token, never from the request body.
    const user = await getRequestUser(req)
    if (!user) return NextResponse.json({ error: 'Please sign in again to upgrade.' }, { status: 401 })
    const userId = user.id
    const sb = serviceClient()

    // Look up whether this user already has a Stripe customer ID stored
    const { data: profile } = await sb
      .from('profiles')
      .select('stripe_customer_id')
      .eq('id', userId)
      .maybeSingle()
    const existingCustomerId: string | null = profile?.stripe_customer_id || null

    // If they have a customer, check for existing subscriptions before creating a new session.
    // This prevents a second charge when the user already paid and the webhook is just delayed.
    if (existingCustomerId) {
      const allSubs = await stripe.subscriptions.list({
        customer: existingCustomerId,
        limit: 10,
      })
      const blocking = allSubs.data.find(s =>
        (BLOCKING_STATUSES as readonly string[]).includes(s.status)
      )
      if (blocking) {
        console.log('[checkout] blocked duplicate session — userId:', userId, 'customerId:', existingCustomerId, 'subId:', blocking.id, 'status:', blocking.status)
        return NextResponse.json(
          { error: 'You already have an active subscription. Use "Sync Plan" on your profile to restore access, or contact support.', alreadySubscribed: true },
          { status: 409 }
        )
      }
    }

    const origin = req.headers.get('origin') || 'http://localhost:3000'

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: `ProForm AI Lab ${config.name}` },
          unit_amount: config.amount,
          recurring: { interval: config.interval },
        },
        quantity: 1,
      }],
      success_url: `${origin}/profile?success=1&plan=${planId}`,
      cancel_url: `${origin}/pricing`,
      metadata: {
        userId,
        plan: planId,
        billing,
        limit: config.limit === null ? 'unlimited' : String(config.limit),
      },
      // Stripe does NOT copy session metadata to the subscription automatically.
      // Setting subscription_data.metadata ensures userId travels with every
      // subscription event (created, updated, deleted) so the webhook can always
      // identify the user without depending on stripe_customer_id being pre-stored.
      payment_method_collection: 'always',
      subscription_data: {
        trial_period_days: 7,
        metadata: { userId },
      },
    }

    // Attach existing Stripe customer so Stripe deduplicates payment methods
    // and keeps all subscriptions on one customer record
    if (existingCustomerId) {
      sessionParams.customer = existingCustomerId
    }

    const session = await stripe.checkout.sessions.create(sessionParams)

    return NextResponse.json({ url: session.url })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
