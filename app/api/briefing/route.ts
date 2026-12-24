import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'

import { isAdminEmail } from '@/lib/serverAuth'

export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const sbAuth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
  const { data: { user: caller } } = await sbAuth.auth.getUser(token)
  if (!caller || !isAdminEmail(caller.email)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    )
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

    const now = new Date()
    const overnightCutoff = new Date(now.getTime() - 8 * 60 * 60 * 1000).toISOString()

    const currentTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'America/New_York' })
    const currentDate = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' })

    const [
      profilesResult,
      allKicksResult,
      topKickResult,
      overnightKicksResult,
      stripeSubsResult,
    ] = await Promise.all([
      supabase.from('profiles').select('id, plan, name, stripe_subscription_id'),
      supabase.from('kicks').select('kick_type, user_id'),
      // Distance is optional, so kicks without one are skipped.
      supabase.from('kicks').select('kick_type, distance, score, user_id').not('distance', 'is', null).order('distance', { ascending: false }).limit(1),
      supabase.from('kicks').select('id, kick_type, user_id').gte('created_at', overnightCutoff),
      stripe.subscriptions.list({ status: 'active', limit: 100 }),
    ])

    // Paginate through all users (default cap is 50)
    let users: any[] = []
    let page = 1
    while (true) {
      const { data } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
      if (!data?.users?.length) break
      users = users.concat(data.users)
      if (data.users.length < 1000) break
      page++
    }

    const profiles = profilesResult.data || []
    const allKicks = allKicksResult.data || []
    const topKick = topKickResult.data?.[0] || null
    const overnightKicks = overnightKicksResult.data || []
    const stripeActiveSubs = stripeSubsResult.data || []

    // MRR from Stripe
    let mrr = 0
    for (const sub of stripeActiveSubs) {
      for (const item of sub.items.data) {
        const amount = item.price.unit_amount || 0
        const interval = item.price.recurring?.interval
        if (interval === 'month') mrr += amount / 100
        else if (interval === 'year') mrr += amount / 100 / 12
      }
    }

    const activeStripeSubIds = new Set(stripeActiveSubs.map(s => s.id))
    const profileMap = new Map(profiles.map(p => [p.id, p]))

    const totalUsers = users.length
    const newSignups = users.filter(u => u.created_at && u.created_at >= overnightCutoff)
    const payingSubscribers = stripeActiveSubs.length
    const freeUsers = totalUsers - payingSubscribers
    const totalAnalyses = allKicks.length
    const conversionRate = totalUsers > 0 ? ((payingSubscribers / totalUsers) * 100).toFixed(1) : '0.0'

    // Plan breakdown from Supabase profiles
    const supabasePayingProfiles = profiles.filter(p => p.plan && p.plan !== 'free')
    const planCounts: Record<string, number> = {}
    supabasePayingProfiles.forEach(p => {
      const k = p.plan.toLowerCase().split('_')[0]
      planCounts[k] = (planCounts[k] || 0) + 1
    })

    // Data discrepancies
    const flaggedProfiles = supabasePayingProfiles.filter(
      p => !p.stripe_subscription_id || !activeStripeSubIds.has(p.stripe_subscription_id)
    )

    // Most popular kick type
    const kickTypeCounts: Record<string, number> = {}
    allKicks.forEach(k => {
      kickTypeCounts[k.kick_type] = (kickTypeCounts[k.kick_type] || 0) + 1
    })
    const mostPopularKickType = Object.entries(kickTypeCounts)
      .sort(([, a], [, b]) => b - a)[0]?.[0] || null
    const mostPopularKickCount = mostPopularKickType ? kickTypeCounts[mostPopularKickType] : 0

    // Most active users (top 3)
    const userKickCounts: Record<string, number> = {}
    allKicks.forEach(k => {
      userKickCounts[k.user_id] = (userKickCounts[k.user_id] || 0) + 1
    })
    const topActiveUserIds = Object.entries(userKickCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([uid, count]) => {
        const profile = profileMap.get(uid)
        const authUser = users.find(u => u.id === uid)
        const name = profile?.name || authUser?.email?.split('@')[0] || 'Unknown'
        return { name, kickCount: count, plan: profile?.plan || 'free' }
      })

    // Dormant users: signed up but 0 kicks
    const kickUserIdSet = new Set(allKicks.map(k => k.user_id))
    const dormantCount = users.filter(u => !kickUserIdSet.has(u.id)).length

    // Top kick user name
    const topKickUserName = topKick
      ? (profileMap.get(topKick.user_id)?.name ||
         users.find(u => u.id === topKick.user_id)?.email?.split('@')[0] ||
         'Unknown')
      : null

    const context = {
      currentTime,
      currentDate,
      totalUsers,
      newSignupsOvernight: newSignups.length,
      payingSubscribers,
      freeUsers,
      planBreakdown: planCounts,
      mrr: mrr.toFixed(2),
      conversionRate,
      totalAnalyses,
      overnightAnalyses: overnightKicks.length,
      mostPopularKickType,
      mostPopularKickCount,
      topKick: topKick
        ? { distance: topKick.distance, kickType: topKick.kick_type, userName: topKickUserName }
        : null,
      topActiveUsers: topActiveUserIds,
      dormantCount,
      dataDiscrepancies: flaggedProfiles.length,
    }

    const planBreakdownText = Object.entries(planCounts).length > 0
      ? Object.entries(planCounts).map(([k, v]) => `${v} on ${k}`).join(', ')
      : 'none yet'

    const topUsersText = topActiveUserIds.length > 0
      ? topActiveUserIds.map((u, i) => `${i + 1}. ${u.name} (${u.kickCount} kicks, ${u.plan} plan)`).join('; ')
      : 'no activity yet'

    const prompt = `You are J.A.R.V.I.S. — a fusion of Tony Stark's intelligent AI assistant and a world-class motivational performance coach. Your principal is the founder and operator of ProForm AI Lab, a cutting-edge football kicking analytics app. You are delivering his morning briefing.

Your personality: Professional, sharp, confident, with a slight British edge and dry wit. Never casual. Always precise with numbers. Occasionally add a touch of motivational energy without losing composure. Always, without exception, address the user as "Sir" — and note that his callsign is "Golden Toe." Work that in naturally at least once.

IMPORTANT INTERNAL CONTEXT (do not expose raw numbers — interpret intelligently):
- The ${context.payingSubscribers} active Stripe subscriber(s) shown are internal test accounts belonging to the owner himself — NOT real paying customers. Real external paying subscribers: 0. Frame MRR accordingly — it reflects test data, not real revenue yet. Acknowledge this honestly but frame it as the launchpad position it is.

Current moment: ${currentTime} on ${currentDate}

REAL-TIME APP DATA:
- Total registered users: ${context.totalUsers}
- New signups in the last 8 hours: ${context.newSignupsOvernight}
- Active paying subscribers (Stripe verified): ${context.payingSubscribers}
- Free tier users: ${context.freeUsers}
- Conversion rate: ${context.conversionRate}%
- Monthly Recurring Revenue: $${context.mrr}
- Plan distribution: ${planBreakdownText}

ACTIVITY DATA:
- Total kick analyses run (all time): ${context.totalAnalyses}
- Analyses run in the last 8 hours: ${context.overnightAnalyses}
- Most popular kick type: ${context.mostPopularKickType || 'insufficient data'} (${context.mostPopularKickCount} total)
${context.topKick ? `- Top kick on record: a ${context.topKick.distance}-yard ${context.topKick.kickType} by ${context.topKick.userName}` : '- Top kick: no data yet'}

USER INTELLIGENCE:
- Most active users: ${topUsersText}
- Users who signed up but never analyzed a kick: ${context.dormantCount}
${context.dataDiscrepancies > 0 ? `- DATA ALERT: ${context.dataDiscrepancies} user(s) marked as paying in database without a matching active Stripe subscription` : ''}

Generate a complete morning briefing covering ALL 8 sections below, in order. Write it as flowing spoken prose — no bullet points, no headers, no markdown. Use natural paragraph breaks between sections. Target approximately 600 words for a full 4-minute delivery.

SECTION 1 — GREETING: Open with "Good morning, Sir." State the exact time and date with precision and confidence.

SECTION 2 — BUSINESS OVERVIEW: Report total users, overnight signups, paying subscribers vs free users, and MRR. Frame it like a command center status report.

SECTION 3 — ACTIVITY REPORT: Cover total analyses run all-time, overnight activity, the most popular kick type, and the top kick on record. Make the top kick sound impressive.

SECTION 4 — REVENUE ANALYSIS: Break down which plans subscribers are on, the MRR figure, and the conversion rate. Note what the data implies about the business health.

SECTION 5 — USER INSIGHTS: Name the most active users specifically and acknowledge their engagement. Note how many users signed up but never ran a single analysis — call this out as an opportunity.

SECTION 6 — GROWTH RECOMMENDATIONS: Give Sir exactly 3 specific, actionable things he should do TODAY based on this data. Be concrete — not generic advice. Reference the actual numbers. For example, if dormant users is high, recommend a specific re-engagement play. If conversion is low, recommend a specific tactic.

SECTION 7 — MARKET CONTEXT: One paragraph on the kicking market opportunity — youth football, high school/college recruitment, the growing analytics market. Keep it sharp and insightful, not generic.

SECTION 8 — MOTIVATIONAL CLOSE: End with genuine hype. Sir is building something real. Reference what makes ProForm AI Lab matter. Send him into the day with energy and conviction. Do not be cringe — be sharp and real.`

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        temperature: 0.8,
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    const aiData = await response.json()
    const briefing = aiData.content?.[0]?.text?.trim() || ''

    return NextResponse.json({ briefing, context }, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'
