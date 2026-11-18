import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

const PLAN_CONFIGS = {
  pro_monthly:           { amount: 1999,   interval: 'month' as const, name: 'Pro',          limit: null },
  pro_yearly:            { amount: 20868,  interval: 'year'  as const, name: 'Pro',          limit: null },
  'all-american_monthly':{ amount: 4999,   interval: 'month' as const, name: 'All-American', limit: null },
  'all-american_yearly': { amount: 52188,  interval: 'year'  as const, name: 'All-American', limit: null },
  coach_monthly:         { amount: 29900,  interval: 'month' as const, name: 'Coach',        limit: null },
  coach_yearly:          { amount: 312156, interval: 'year'  as const, name: 'Coach',        limit: null },
}

const BLOCKING_STATUSES = ['active', 'trialing', 'past_due'] as const

export async function POST(req: NextRequest) {
  try {
    const { planId, billing, userId } = await req.json()
    const key = `${planId}_${billing}` as keyof typeof PLAN_CONFIGS
    const config = PLAN_CONFIGS[key]
    if (!config) return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })

    const sb = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    )

    // Look up whether this user already has a Stripe customer ID stored
    let existingCustomerId: string | null = null
    if (userId) {
      const { data: profile } = await sb
        .from('profiles')
        .select('stripe_customer_id')
        .eq('id', userId)
        .maybeSingle()
      existingCustomerId = profile?.stripe_customer_id || null
    }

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
          product_data: { name: `KickSensei ${config.name}` },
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
