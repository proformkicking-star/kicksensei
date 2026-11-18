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

export async function GET(req: NextRequest) {
  // Vercel injects CRON_SECRET and sends it as a Bearer token for scheduled invocations
  const authHeader = req.headers.get('authorization')
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  const { data: paidUsers, error } = await sb
    .from('profiles')
    .select('id, plan, stripe_customer_id, stripe_subscription_id')
    .in('plan', ['pro', 'all-american', 'coach'])

  if (error) {
    console.error('[cron/subscription-check] error fetching paid users:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  console.log(`[cron/subscription-check] checking ${paidUsers?.length ?? 0} paid users`)

  let verified = 0
  let downgraded = 0
  let skipped = 0

  for (const user of paidUsers ?? []) {
    try {
      let hasActive = false
      let activeSubId: string | null = null
      let activePlan: 'pro' | 'all-american' | 'coach' = 'pro'
      let resolvedCustomerId: string | null = user.stripe_customer_id ?? null

      // Check stored subscription ID first (fast path)
      if (user.stripe_subscription_id) {
        try {
          const sub = await stripe.subscriptions.retrieve(user.stripe_subscription_id)
          if (sub.status === 'active' || sub.status === 'trialing') {
            hasActive = true
            activeSubId = sub.id
            const price = sub.items.data[0]?.price
            activePlan = planFromAmount(price?.unit_amount ?? 0, price?.recurring?.interval)
            resolvedCustomerId = sub.customer as string
          }
        } catch {
          // Sub not found or deleted — fall through to list lookup
        }
      }

      // Fallback: list active/trialing subscriptions for the customer
      if (!hasActive && resolvedCustomerId) {
        for (const status of ['active', 'trialing'] as const) {
          const subs = await stripe.subscriptions.list({
            customer: resolvedCustomerId,
            status,
            limit: 1,
          })
          if (subs.data.length > 0) {
            hasActive = true
            activeSubId = subs.data[0].id
            const price = subs.data[0].items.data[0]?.price
            activePlan = planFromAmount(price?.unit_amount ?? 0, price?.recurring?.interval)
            break
          }
        }
      }

      // Last-resort safeguard: if no customer_id at all OR the stored customer
      // wasn't found, try resolving the user by email and check Stripe again.
      // Prevents downgrading paying users whose stripe_customer_id row is stale.
      if (!hasActive) {
        const { data: { user: authUser } } = await sb.auth.admin.getUserById(user.id)
        if (authUser?.email) {
          const customers = await stripe.customers.list({ email: authUser.email, limit: 5 })
          for (const cust of customers.data) {
            for (const status of ['active', 'trialing'] as const) {
              const subs = await stripe.subscriptions.list({
                customer: cust.id,
                status,
                limit: 1,
              })
              if (subs.data.length > 0) {
                hasActive = true
                activeSubId = subs.data[0].id
                const price = subs.data[0].items.data[0]?.price
                activePlan = planFromAmount(price?.unit_amount ?? 0, price?.recurring?.interval)
                resolvedCustomerId = cust.id
                console.log(
                  '[cron/subscription-check] recovered via email — userId:',
                  user.id,
                  'newCustomerId:',
                  cust.id
                )
                break
              }
            }
            if (hasActive) break
          }
        }
      }

      if (!hasActive) {
        console.log('[cron/subscription-check] no active sub — downgrading userId:', user.id)
        await sb.from('profiles').update({ plan: 'free', analyses_limit: 15 }).eq('id', user.id)
        downgraded++
      } else {
        // Correct any plan drift (including a stale stripe_customer_id)
        if (
          user.plan !== activePlan ||
          user.stripe_subscription_id !== activeSubId ||
          user.stripe_customer_id !== resolvedCustomerId
        ) {
          console.log('[cron/subscription-check] correcting plan for userId:', user.id, user.plan, '→', activePlan)
          await sb
            .from('profiles')
            .update({
              plan: activePlan,
              analyses_limit: 999999,
              stripe_subscription_id: activeSubId,
              stripe_customer_id: resolvedCustomerId,
            })
            .eq('id', user.id)
        }
        verified++
      }
    } catch (err: any) {
      console.error('[cron/subscription-check] error checking userId:', user.id, err.message)
      skipped++
    }
  }

  console.log(`[cron/subscription-check] done — verified: ${verified}, downgraded: ${downgraded}, skipped: ${skipped}`)
  return NextResponse.json({ verified, downgraded, skipped })
}
