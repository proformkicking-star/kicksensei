#!/usr/bin/env node
/**
 * Restore paying users who were accidentally downgraded to free.
 *
 * Queries Stripe for ALL active/trialing subscriptions, then cross-references
 * Supabase profiles by stripe_customer_id and restores their plan.
 *
 * Usage:
 *   node scripts/restore-paying-users.js
 *   node scripts/restore-paying-users.js --dry-run
 */

const fs = require('fs')
const path = require('path')

// ── Load .env.local ──────────────────────────────────────────────────────────
const envPath = path.join(__dirname, '..', '.env.local')
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed.slice(eq + 1).trim()
    if (!process.env[key]) process.env[key] = val
  }
  console.log('[restore] loaded .env.local')
}

const { createClient } = require('@supabase/supabase-js')
const Stripe = require('stripe').default ?? require('stripe')

const DRY_RUN = process.argv.includes('--dry-run')

if (DRY_RUN) console.log('[restore] *** DRY RUN — no changes will be written ***\n')

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
const sb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

function planFromAmount(cents, interval = 'month') {
  const monthly = interval === 'year' ? Math.round(cents / 12) : cents
  if (monthly >= 22425) return 'coach'
  if (monthly >= 3000) return 'all-american'
  return 'pro'
}

async function main() {
  console.log('[restore] fetching all active & trialing Stripe subscriptions...')

  const activeSubscriptions = []
  let startingAfter = undefined

  // Paginate active
  while (true) {
    const page = await stripe.subscriptions.list({
      status: 'active',
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
      expand: ['data.customer'],
    })
    activeSubscriptions.push(...page.data)
    if (!page.has_more) break
    startingAfter = page.data[page.data.length - 1].id
  }

  // Paginate trialing
  startingAfter = undefined
  while (true) {
    const page = await stripe.subscriptions.list({
      status: 'trialing',
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
      expand: ['data.customer'],
    })
    activeSubscriptions.push(...page.data)
    if (!page.has_more) break
    startingAfter = page.data[page.data.length - 1].id
  }

  console.log(`[restore] found ${activeSubscriptions.length} active/trialing subscriptions in Stripe`)

  if (activeSubscriptions.length === 0) {
    console.log('[restore] nothing to restore — exiting')
    return
  }

  let restored = 0
  let skipped = 0
  let errors = 0

  for (const sub of activeSubscriptions) {
    const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id
    const price = sub.items.data[0]?.price
    const unitAmount = price?.unit_amount ?? 0
    const plan = planFromAmount(unitAmount, price?.recurring?.interval)
    const customerEmail = typeof sub.customer === 'object' ? sub.customer?.email : null

    // Find Supabase profile by stripe_customer_id
    const { data: profile, error: lookupErr } = await sb
      .from('profiles')
      .select('id, plan')
      .eq('stripe_customer_id', customerId)
      .maybeSingle()

    if (lookupErr) {
      console.error(`[restore] ERROR looking up customerId ${customerId}:`, lookupErr.message)
      errors++
      continue
    }

    if (!profile) {
      console.warn(`[restore] SKIP — no profile found for customerId: ${customerId} (email: ${customerEmail ?? 'unknown'})`)
      skipped++
      continue
    }

    const alreadyCorrect = profile.plan === plan
    const status = alreadyCorrect ? 'already correct' : `was: ${profile.plan}`

    console.log(
      `[restore] userId: ${profile.id} | plan: ${plan} | ${status} | subId: ${sub.id} | customer: ${customerId}${customerEmail ? ` (${customerEmail})` : ''}`
    )

    if (!DRY_RUN) {
      const { error: updateErr } = await sb
        .from('profiles')
        .update({
          plan,
          analyses_limit: 999999,
          stripe_subscription_id: sub.id,
        })
        .eq('id', profile.id)

      if (updateErr) {
        console.error(`[restore] ERROR updating userId ${profile.id}:`, updateErr.message)
        errors++
        continue
      }
    }

    restored++
  }

  console.log('\n── SUMMARY ──────────────────────────────────────────')
  console.log(`  Stripe active/trialing subs: ${activeSubscriptions.length}`)
  console.log(`  Restored/verified:           ${restored}`)
  console.log(`  Skipped (no profile):        ${skipped}`)
  console.log(`  Errors:                      ${errors}`)
  if (DRY_RUN) console.log('\n  *** DRY RUN — rerun without --dry-run to apply ***')
  console.log('─────────────────────────────────────────────────────')
}

main().catch((err) => {
  console.error('[restore] fatal error:', err)
  process.exit(1)
})
