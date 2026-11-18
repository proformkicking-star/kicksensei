/**
 * One-off audit: find users with duplicate Stripe customers or duplicate subscriptions.
 *
 * Run with:
 *   STRIPE_SECRET_KEY=sk_live_... node scripts/audit-duplicate-billing.js
 *
 * Output: a table of affected emails with their customer IDs, subscription IDs, and statuses.
 */

const Stripe = require('stripe')

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' })

async function paginate(method, params = {}) {
  const results = []
  let starting_after = undefined
  while (true) {
    const page = await method({ ...params, limit: 100, ...(starting_after ? { starting_after } : {}) })
    results.push(...page.data)
    if (!page.has_more) break
    starting_after = page.data[page.data.length - 1].id
  }
  return results
}

async function main() {
  console.log('Fetching all Stripe customers...')
  const customers = await paginate((p) => stripe.customers.list(p))
  console.log(`Found ${customers.length} total customers\n`)

  // Group by email
  const byEmail = {}
  for (const c of customers) {
    if (!c.email) continue
    const email = c.email.toLowerCase()
    if (!byEmail[email]) byEmail[email] = []
    byEmail[email].push(c)
  }

  // Find emails with more than one customer record
  const duplicateCustomerEmails = Object.entries(byEmail).filter(([, cs]) => cs.length > 1)

  // Fetch all subscriptions for every customer to find multi-sub customers
  console.log('Fetching subscriptions for all customers...')
  const customerSubs = {}
  for (const c of customers) {
    const subs = await paginate((p) => stripe.subscriptions.list({ ...p, customer: c.id }))
    if (subs.length > 0) customerSubs[c.id] = subs
  }

  const multiSubCustomers = Object.entries(customerSubs).filter(([, subs]) => subs.length > 1)

  // ── Report: duplicate customer records per email ──────────────────────────
  console.log('═══════════════════════════════════════════════════════')
  console.log('DUPLICATE CUSTOMER RECORDS (same email, multiple customers)')
  console.log('═══════════════════════════════════════════════════════')
  if (duplicateCustomerEmails.length === 0) {
    console.log('None found.\n')
  } else {
    for (const [email, cs] of duplicateCustomerEmails) {
      console.log(`\nEmail: ${email}`)
      for (const c of cs) {
        const subs = customerSubs[c.id] || []
        if (subs.length === 0) {
          console.log(`  Customer: ${c.id}  (no subscriptions)`)
        }
        for (const s of subs) {
          console.log(`  Customer: ${c.id}  Sub: ${s.id}  Status: ${s.status}  Amount: $${(s.items.data[0]?.price?.unit_amount ?? 0) / 100}/mo`)
        }
      }
    }
  }

  // ── Report: customers with multiple subscriptions ─────────────────────────
  console.log('\n═══════════════════════════════════════════════════════')
  console.log('CUSTOMERS WITH MULTIPLE SUBSCRIPTIONS')
  console.log('═══════════════════════════════════════════════════════')
  if (multiSubCustomers.length === 0) {
    console.log('None found.\n')
  } else {
    for (const [customerId, subs] of multiSubCustomers) {
      const c = customers.find(x => x.id === customerId)
      console.log(`\nEmail: ${c?.email ?? '(no email)'}  Customer: ${customerId}`)
      for (const s of subs) {
        const amount = s.items.data[0]?.price?.unit_amount ?? 0
        console.log(`  Sub: ${s.id}  Status: ${s.status}  Amount: $${amount / 100}/mo  Created: ${new Date(s.created * 1000).toISOString().slice(0, 10)}`)
      }
    }
  }

  console.log('\nDone.')
}

main().catch(err => { console.error(err); process.exit(1) })
