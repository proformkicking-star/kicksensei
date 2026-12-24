import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { PAID_PLANS } from '@/lib/plans'

import { isAdminEmail } from '@/lib/serverAuth'

function sbService() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

export async function GET(req: NextRequest) {
  // Verify caller is the admin
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const sb = sbService()
  const { data: { user: caller } } = await sb.auth.getUser(token)
  if (!caller || !isAdminEmail(caller.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const email = req.nextUrl.searchParams.get('email')?.toLowerCase().trim()
  if (!email) return NextResponse.json({ error: 'email param required' }, { status: 400 })

  // Look up auth user by email
  const { data: authList } = await sb.auth.admin.listUsers({ perPage: 1000 })
  const authUser = authList?.users?.find(u => u.email?.toLowerCase() === email)

  if (!authUser) {
    return NextResponse.json({ found: false, email })
  }

  // Get profile row
  const { data: profile } = await sb
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle()

  // Stripe check
  let stripeStatus: any = null
  if (process.env.STRIPE_SECRET_KEY) {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
    try {
      // Search all customers for this email — a user may have multiple records (billing bug)
      const customers = await stripe.customers.list({ email, limit: 5 })
      if (customers.data.length > 0) {
        // Check every customer record, not just the first — find the one with an active sub
        let activeSub: any = null
        let activeCustomerId: string | null = null
        for (const cust of customers.data) {
          const subs = await stripe.subscriptions.list({ customer: cust.id, status: 'active', limit: 1 })
          if (subs.data.length > 0) { activeSub = subs.data[0]; activeCustomerId = cust.id; break }
        }
        stripeStatus = {
          customerId: activeCustomerId ?? customers.data[0].id,
          customerEmail: customers.data[0].email,
          customerCount: customers.data.length,
          hasActiveSubscription: !!activeSub,
          subscription: activeSub ? {
            id: activeSub.id,
            status: activeSub.status,
            planAmount: activeSub.items.data[0]?.price?.unit_amount,
            currentPeriodEnd: new Date(activeSub.current_period_end * 1000).toISOString(),
          } : null,
        }
      } else {
        stripeStatus = { customerId: null, hasActiveSubscription: false, note: 'No Stripe customer found for this email' }
      }
    } catch (e: any) {
      stripeStatus = { error: e.message }
    }
  }

  // Simulate what analyze page renders
  const plan = profile?.plan || 'free'
  const isPro = PAID_PLANS.includes(plan)
  const analysesUsed = profile?.analyses_used ?? 0
  const analysesLimit = profile?.analyses_limit ?? 5
  const isUnlimited = isPro || analysesLimit === null || analysesLimit >= 999999
  const wouldSeeVideoZone = isPro
  const wouldBeBlockedByLimit = !isUnlimited && analysesUsed >= analysesLimit

  // Flag mismatches
  const flags: string[] = []
  if (!profile) flags.push('NO PROFILE ROW — profile table is missing this user')
  if (!isPro && stripeStatus?.hasActiveSubscription) flags.push('STRIPE ACTIVE BUT PLAN=FREE — webhook never synced')
  if (profile?.stripe_customer_id && !stripeStatus?.hasActiveSubscription) flags.push('stripe_customer_id exists but no active Stripe subscription')
  if (isPro && !profile?.stripe_customer_id) flags.push('plan=pro but no stripe_customer_id — manual grant or data issue')
  if (wouldBeBlockedByLimit) flags.push(`LIMIT EXCEEDED — ${analysesUsed}/${analysesLimit} analyses used, user redirected to pricing`)

  console.log('[admin/user-lookup] admin queried:', email, '| plan:', plan, '| flags:', flags)

  return NextResponse.json({
    found: true,
    email,
    authUser: {
      id: authUser.id,
      email: authUser.email,
      createdAt: authUser.created_at,
      lastSignIn: authUser.last_sign_in_at,
      emailConfirmed: authUser.email_confirmed_at,
    },
    profile: profile ?? null,
    stripe: stripeStatus,
    analyzePageSimulation: {
      plan,
      isPro,
      wouldSeeVideoZone,
      wouldBeBlockedByLimit,
      analysesUsed,
      analysesLimit,
    },
    flags,
  }, { headers: { 'Cache-Control': 'no-store' } })
}
