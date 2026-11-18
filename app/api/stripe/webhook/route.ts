import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

function extractPlanName(raw: string | undefined | null): 'pro' | 'all-american' | 'coach' {
  if (!raw) return 'pro'
  const lower = raw.toLowerCase()
  if (lower.includes('coach')) return 'coach'
  if (lower.includes('all-american') || lower.includes('allamerican')) return 'all-american'
  return 'pro'
}

// Normalize to monthly equivalent before thresholding so yearly plans
// (e.g. Pro yearly = 20868 cents total) don't get misclassified.
// Monthly midpoints: Pro ≤1999, AA 4349–4999, Coach 26013–29900.
function planFromAmount(
  cents: number,
  interval: 'month' | 'year' = 'month'
): 'pro' | 'all-american' | 'coach' {
  const monthly = interval === 'year' ? Math.round(cents / 12) : cents
  if (monthly >= 22425) return 'coach'
  if (monthly >= 3000) return 'all-american'
  return 'pro'
}

async function findUserByCustomerId(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sb: any,
  customerId: string
): Promise<string | null> {
  const { data } = await sb
    .from('profiles')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .maybeSingle()
  return (data as any)?.id || null
}

// Resolves the Supabase userId from a subscription event.
// Checks sub.metadata.userId first (set via subscription_data.metadata at checkout creation),
// then falls back to the stripe_customer_id lookup. The metadata path works even before
// checkout.session.completed has run (subscription events fire first) and handles users
// who paid with a different email than their Supabase account.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveUserIdFromSub(sb: any, sub: Stripe.Subscription): Promise<string | null> {
  if (sub.metadata?.userId) {
    console.log('[webhook] resolved userId from subscription metadata:', sub.metadata.userId, 'subId:', sub.id)
    return sub.metadata.userId
  }
  return findUserByCustomerId(sb, sub.customer as string)
}

// Returns the first remaining active/trialing sub on the customer, or null.
// Used as the safeguard before any downgrade — if any other sub is still
// active in Stripe, we sync to that one instead of downgrading to free.
async function findOtherActiveSub(
  customerId: string,
  excludeSubId: string
): Promise<Stripe.Subscription | null> {
  // active and trialing are the two statuses that mean "user is still paying"
  for (const status of ['active', 'trialing'] as const) {
    const subs = await stripe.subscriptions.list({
      customer: customerId,
      status,
      limit: 10,
    })
    const other = subs.data.find((s) => s.id !== excludeSubId)
    if (other) return other
  }
  return null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function downgradeToFree(sb: any, userId: string, reason: string, subscriptionStatus: 'canceled' | 'past_due' = 'canceled') {
  console.log(`[webhook] downgrading userId: ${userId} to free — reason: ${reason} — status: ${subscriptionStatus}`)
  const { error } = await sb
    .from('profiles')
    .update({ plan: 'free', analyses_limit: 5, subscription_status: subscriptionStatus, trial_ends_at: null })
    .eq('id', userId)
  if (error) {
    console.error('[webhook] ERROR downgrading to free:', JSON.stringify(error))
  } else {
    console.log('[webhook] SUCCESS — downgraded to free, userId:', userId)
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function syncToActiveSub(sb: any, userId: string, sub: Stripe.Subscription) {
  const price = sub.items.data[0]?.price
  const unitAmount = price?.unit_amount ?? 0
  const interval = (price?.recurring?.interval ?? 'month') as 'month' | 'year'
  const plan = planFromAmount(unitAmount, interval)
  console.log(
    '[webhook] syncing to active sub — userId:',
    userId,
    'subId:',
    sub.id,
    'plan:',
    plan
  )
  const { error } = await sb
    .from('profiles')
    .update({
      plan,
      analyses_limit: 999999,
      stripe_subscription_id: sub.id,
      stripe_customer_id: sub.customer as string,
      subscription_status: sub.status,
      trial_ends_at: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
    })
    .eq('id', userId)
  if (error) {
    console.error('[webhook] ERROR syncing to active sub:', JSON.stringify(error))
  } else {
    console.log('[webhook] SUCCESS — synced to active sub, userId:', userId, 'plan:', plan)
  }
}

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.error('[webhook] missing stripe-signature or STRIPE_WEBHOOK_SECRET')
    return NextResponse.json({ error: 'Missing signature or webhook secret' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET)
  } catch (err: any) {
    console.error('[webhook] signature verification failed:', err.message)
    return NextResponse.json({ error: `Webhook error: ${err.message}` }, { status: 400 })
  }

  console.log('[webhook] received event:', event.type, event.id)

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  )

  // ── checkout.session.completed: upgrade user plan ───────────────────────
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session

    console.log('[webhook] checkout.session.completed', JSON.stringify({
      sessionId: session.id,
      metadata: session.metadata,
      customerEmail: session.customer_email,
      customer: session.customer,
      subscription: session.subscription,
      paymentStatus: session.payment_status,
    }))

    const { userId, plan } = session.metadata || {}
    const customerEmail = session.customer_email

    // ── Resolve userId ──────────────────────────────────────────────────
    let resolvedUserId: string | null = userId || null

    if (!resolvedUserId && session.customer) {
      resolvedUserId = await findUserByCustomerId(sb, session.customer as string)
      if (resolvedUserId) {
        console.log('[webhook] resolved userId via stripe_customer_id:', resolvedUserId)
      }
    }

    // Use session.customer_email first; if null, retrieve it from Stripe
    let resolvedEmail = customerEmail || null
    if (!resolvedUserId && !resolvedEmail && session.customer) {
      try {
        const customer = await stripe.customers.retrieve(session.customer as string)
        if (!('deleted' in customer)) {
          resolvedEmail = customer.email || null
          console.log('[webhook] retrieved email from Stripe customer:', resolvedEmail, 'customerId:', session.customer)
        }
      } catch (err: any) {
        console.error('[webhook] failed to retrieve Stripe customer:', session.customer, err.message)
      }
    }

    if (!resolvedUserId && resolvedEmail) {
      console.log('[webhook] looking up user by email:', resolvedEmail)
      const { data: userList } = await sb.auth.admin.listUsers({ perPage: 1000 })
      const match = userList?.users?.find((u: any) => u.email === resolvedEmail)
      if (match) {
        resolvedUserId = match.id
        console.log('[webhook] resolved userId via email:', resolvedUserId)
      }
    }

    if (!resolvedUserId) {
      console.error('[webhook] CRITICAL: could not resolve userId — eventId:', event.id, 'sessionId:', session.id, 'customerId:', session.customer, 'email:', resolvedEmail)
      // Return 500 so Stripe retries delivery instead of silently dropping the event
      return NextResponse.json({ error: 'Could not resolve user — will retry' }, { status: 500 })
    }

    const planName = extractPlanName(plan)
    console.log('[webhook] updating profile — userId:', resolvedUserId, 'plan:', planName)

    const resetDate = new Date()
    resetDate.setMonth(resetDate.getMonth() + 1)
    resetDate.setDate(1)

    // Fetch subscription to capture status (trialing vs active) and trial_end date
    let subscriptionStatus = 'active'
    let trialEndsAt: string | null = null
    if (session.subscription) {
      try {
        const sub = await stripe.subscriptions.retrieve(session.subscription as string)
        subscriptionStatus = sub.status
        trialEndsAt = sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null
      } catch (err: any) {
        console.error('[webhook] checkout.session.completed: failed to retrieve subscription:', err.message)
      }
    }

    const { error: upsertError } = await sb.from('profiles').upsert({
      id: resolvedUserId,
      plan: planName,
      analyses_used: 0,
      analyses_limit: 999999,
      plan_reset_date: resetDate.toISOString(),
      stripe_customer_id: session.customer as string,
      stripe_subscription_id: session.subscription as string,
      subscription_status: subscriptionStatus,
      trial_ends_at: trialEndsAt,
    })

    if (upsertError) {
      console.error('[webhook] CRITICAL ERROR upserting profile — Stripe will retry:', JSON.stringify({
        error: upsertError,
        userId: resolvedUserId,
        email: customerEmail,
        plan: planName,
        sessionId: session.id,
        eventId: event.id,
      }))
      // Return 5xx so Stripe retries delivery. Upsert is idempotent — retries are safe.
      return NextResponse.json({ error: 'Profile update failed, retry scheduled' }, { status: 500 })
    }

    console.log('[webhook] SUCCESS checkout.session.completed — userId:', resolvedUserId, 'plan:', planName, 'email:', customerEmail)
  }

  // ── customer.subscription.deleted ──────────────────────────────────────
  // Only downgrade if Stripe confirms NO other active/trialing sub exists.
  // Prevents wrongful downgrades when a user switches plans (old sub is
  // canceled while the new sub is still active on the same customer).
  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription
    const customerId = sub.customer as string

    console.log('[webhook] subscription.deleted — customerId:', customerId, 'subId:', sub.id)

    const userId = await resolveUserIdFromSub(sb, sub)
    if (!userId) {
      console.error('[webhook] subscription.deleted: no user found — customerId:', customerId, 'subId:', sub.id)
      return NextResponse.json({ received: true })
    }

    const other = await findOtherActiveSub(customerId, sub.id)
    if (other) {
      console.log(
        '[webhook] subscription.deleted: another active sub exists, NOT downgrading — userId:',
        userId,
        'remaining subId:',
        other.id,
        'status:',
        other.status
      )
      await syncToActiveSub(sb, userId, other)
      return NextResponse.json({ received: true })
    }

    await downgradeToFree(
      sb,
      userId,
      `subscription deleted (subId: ${sub.id}) and no other active sub on customer`
    )
  }

  // ── customer.subscription.updated ──────────────────────────────────────
  // Only downgrade on explicit Stripe-confirmed bad statuses
  // (canceled, past_due, unpaid, incomplete_expired) AND only if no other
  // active sub exists on the same customer.
  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object as Stripe.Subscription
    const customerId = sub.customer as string

    console.log('[webhook] subscription.updated — customerId:', customerId, 'subId:', sub.id, 'status:', sub.status)

    const userId = await resolveUserIdFromSub(sb, sub)
    if (!userId) {
      console.error('[webhook] subscription.updated: no user found — customerId:', customerId, 'subId:', sub.id)
      return NextResponse.json({ received: true })
    }

    const badStatuses = ['canceled', 'past_due', 'unpaid', 'incomplete_expired']
    if (badStatuses.includes(sub.status)) {
      const other = await findOtherActiveSub(customerId, sub.id)
      if (other) {
        console.log(
          '[webhook] subscription.updated: status',
          sub.status,
          'but another active sub exists, NOT downgrading — userId:',
          userId,
          'remaining subId:',
          other.id
        )
        await syncToActiveSub(sb, userId, other)
        return NextResponse.json({ received: true })
      }
      const downgradeStatus = (sub.status === 'past_due' || sub.status === 'unpaid') ? 'past_due' : 'canceled'
      await downgradeToFree(
        sb,
        userId,
        `subscription status: ${sub.status} (no other active sub on customer)`,
        downgradeStatus
      )
    } else if (sub.status === 'active' || sub.status === 'trialing') {
      await syncToActiveSub(sb, userId, sub)
    } else {
      // incomplete, paused — do not touch plan; log for visibility
      console.log('[webhook] subscription.updated: unhandled status, no plan change — userId:', userId, 'status:', sub.status)
    }
  }

  // ── customer.subscription.trial_will_end ───────────────────────────────
  // Fires 3 days before trial ends. Use this to remind the user their card
  // will be charged. For a day-5/6 reminder, add a daily Vercel cron that
  // queries profiles WHERE trial_ends_at = now() + 2 days instead.
  if (event.type === 'customer.subscription.trial_will_end') {
    const sub = event.data.object as Stripe.Subscription
    const userId = await resolveUserIdFromSub(sb, sub)
    if (userId) {
      const trialEnd = sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null
      console.log('[webhook] trial_will_end — userId:', userId, 'subId:', sub.id, 'trial_end:', trialEnd)
      // TODO: send trial reminder email — install Resend or Loops and fire here.
      // Include: exact charge date (trialEnd), plan amount, link to billing portal.
    } else {
      console.error('[webhook] trial_will_end: no user found — subId:', sub.id)
    }
  }

  // ── invoice.payment_failed ─────────────────────────────────────────────
  // Fires when Stripe cannot charge the card at trial end or renewal.
  // Downgrades access immediately and flags the account as past_due so the
  // UI can prompt the user to update their payment method.
  if (event.type === 'invoice.payment_failed') {
    const invoice = event.data.object as Stripe.Invoice
    const invoiceSubId = invoice.parent?.subscription_details?.subscription
    if (!invoiceSubId) {
      console.log('[webhook] invoice.payment_failed: no subscription attached, skipping — invoiceId:', invoice.id)
    } else {
      let userId: string | null = null
      try {
        const sub = await stripe.subscriptions.retrieve(invoiceSubId as string)
        userId = await resolveUserIdFromSub(sb, sub)
      } catch (err: any) {
        console.error('[webhook] invoice.payment_failed: failed to retrieve subscription:', err.message)
        userId = await findUserByCustomerId(sb, invoice.customer as string)
      }

      if (!userId) {
        console.error('[webhook] invoice.payment_failed: no user found — customerId:', invoice.customer, 'subId:', invoiceSubId)
      } else {
        console.log('[webhook] invoice.payment_failed — userId:', userId, 'invoiceId:', invoice.id)
        const { error } = await sb
          .from('profiles')
          .update({ plan: 'free', analyses_limit: 5, subscription_status: 'past_due', trial_ends_at: null })
          .eq('id', userId)
        if (error) {
          console.error('[webhook] ERROR marking past_due:', JSON.stringify(error))
          return NextResponse.json({ error: 'DB update failed, retry scheduled' }, { status: 500 })
        }
        console.log('[webhook] SUCCESS — marked past_due, userId:', userId)
        // TODO: send payment-failed email — prompt user to update payment method.
        // Link to: stripe.billingPortal.sessions.create({ customer, return_url })
      }
    }
  }

  // ── customer.subscription.created ──────────────────────────────────────
  // Catches subscriptions created outside of a checkout session (e.g. plan
  // upgrades via the billing portal). checkout.session.completed covers the
  // normal purchase flow, so this is a belt-and-suspenders for edge cases.
  if (event.type === 'customer.subscription.created') {
    const sub = event.data.object as Stripe.Subscription
    const customerId = sub.customer as string

    console.log('[webhook] subscription.created — customerId:', customerId, 'subId:', sub.id, 'status:', sub.status)

    if (sub.status === 'active' || sub.status === 'trialing') {
      const userId = await resolveUserIdFromSub(sb, sub)
      if (!userId) {
        console.log('[webhook] subscription.created: no profile found — customerId:', customerId, 'subId:', sub.id, '— checkout.session.completed will handle it if metadata was missing')
      } else {
        await syncToActiveSub(sb, userId, sub)
      }
    }
  }

  return NextResponse.json({ received: true })
}
