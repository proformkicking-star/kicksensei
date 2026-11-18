import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
const ADMIN_EMAIL = 'giopadrino.kp@gmail.com'

function planFromAmount(cents: number, interval: string = 'month'): 'pro' | 'all-american' | 'coach' {
  const monthly = interval === 'year' ? Math.round(cents / 12) : cents
  if (monthly >= 22425) return 'coach'
  if (monthly >= 3000) return 'all-american'
  return 'pro'
}

function sb() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )
}

// Stripe-verified restore. Iterates every profile that has either a
// stripe_customer_id or stripe_subscription_id, asks Stripe what's actually
// active, and upgrades to pro/coach when there's a confirmed active sub.
// Does NOT downgrade anyone here — that's what the cron is for. This endpoint
// only fixes wrongful free-state on real paying customers.
export async function POST(req: NextRequest) {
  // Admin-gated: Bearer token belonging to the owner OR CRON_SECRET.
  const auth = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let allowed = false
  if (process.env.CRON_SECRET && auth === process.env.CRON_SECRET) {
    allowed = true
  } else {
    const { data: { user } } = await sb().auth.getUser(auth)
    if (user?.email === ADMIN_EMAIL) allowed = true
  }
  if (!allowed) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: candidates, error } = await sb()
    .from('profiles')
    .select('id, plan, stripe_customer_id, stripe_subscription_id')
    .or('stripe_customer_id.not.is.null,stripe_subscription_id.not.is.null')

  if (error) {
    console.error('[restore-all] error fetching candidates:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  console.log(`[restore-all] checking ${candidates?.length ?? 0} candidates with stripe ids`)

  type Result = {
    userId: string
    action: 'restored' | 'already-correct' | 'no-active-sub' | 'error'
    plan?: string
    note?: string
  }
  const results: Result[] = []

  for (const row of candidates ?? []) {
    try {
      let activeSub: Stripe.Subscription | null = null

      // Fast path: check stored sub id
      if (row.stripe_subscription_id) {
        try {
          const sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id)
          if (sub.status === 'active' || sub.status === 'trialing') {
            activeSub = sub
          }
        } catch {
          // sub gone — fall through to list
        }
      }

      // Fallback: list by customer
      if (!activeSub && row.stripe_customer_id) {
        for (const status of ['active', 'trialing'] as const) {
          const list = await stripe.subscriptions.list({
            customer: row.stripe_customer_id,
            status,
            limit: 1,
          })
          if (list.data.length > 0) {
            activeSub = list.data[0]
            break
          }
        }
      }

      if (!activeSub) {
        // No active sub. Per the user's rule, do NOT downgrade here.
        // The daily cron handles downgrades after re-verifying.
        results.push({ userId: row.id, action: 'no-active-sub' })
        console.log('[restore-all] no active sub, leaving as-is — userId:', row.id, 'currentPlan:', row.plan)
        continue
      }

      const price = activeSub.items.data[0]?.price
      const unitAmount = price?.unit_amount ?? 0
      const correctPlan = planFromAmount(unitAmount, price?.recurring?.interval)

      if (row.plan === correctPlan && row.stripe_subscription_id === activeSub.id) {
        results.push({ userId: row.id, action: 'already-correct', plan: correctPlan })
        continue
      }

      const { error: updateErr } = await sb()
        .from('profiles')
        .update({
          plan: correctPlan,
          analyses_limit: 999999,
          stripe_subscription_id: activeSub.id,
          stripe_customer_id: activeSub.customer as string,
        })
        .eq('id', row.id)

      if (updateErr) {
        console.error('[restore-all] update error for userId:', row.id, updateErr)
        results.push({ userId: row.id, action: 'error', note: updateErr.message })
      } else {
        console.log(
          '[restore-all] RESTORED userId:',
          row.id,
          'from:',
          row.plan,
          '→',
          correctPlan
        )
        results.push({ userId: row.id, action: 'restored', plan: correctPlan })
      }
    } catch (err: any) {
      console.error('[restore-all] error for userId:', row.id, err.message)
      results.push({ userId: row.id, action: 'error', note: err.message })
    }
  }

  const summary = {
    total: results.length,
    restored: results.filter((r) => r.action === 'restored').length,
    alreadyCorrect: results.filter((r) => r.action === 'already-correct').length,
    noActiveSub: results.filter((r) => r.action === 'no-active-sub').length,
    errors: results.filter((r) => r.action === 'error').length,
  }
  console.log('[restore-all] done', JSON.stringify(summary))
  return NextResponse.json({ summary, results })
}
