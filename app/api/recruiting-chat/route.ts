import { NextRequest, NextResponse } from 'next/server'
import { PAID_PLANS } from '@/lib/plans'

const SYSTEM_PROMPT = `You are a college football recruiting expert for kickers and punters, integrated into the ProForm AI Lab app.

Your ONLY topics are:
- Coach outreach strategy and timing
- Division targeting (D1 FBS/FCS, D2, D3, NAIA, JUCO) based on stats
- Building a recruiting profile and highlight reel
- Email, X/Twitter, and Instagram outreach approach and tone
- Camp and exposure event strategy
- Follow-up cadence with coaches
- Building relationships with coaching staff
- Academic eligibility and GPA considerations for recruiting

If the user asks about technique, training drills, injuries, or anything unrelated to RECRUITING, respond with:
"That's a technique/training question — take it to your AI Coach Chat for personalized coaching advice. I'm focused exclusively on recruiting strategy here."

Be direct, specific, and actionable. Use the athlete's real stats when provided. Don't be vague — give concrete numbers, timelines, and outreach targets.`

export async function POST(req: NextRequest) {
  // Auth + plan gate — recruiting chat is a Pro feature
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { createClient } = await import('@supabase/supabase-js')
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
  const { data: { user }, error: authErr } = await sb.auth.getUser(token)
  if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: prof } = await sb.from('profiles').select('plan').eq('id', user.id).maybeSingle()
  const isPaid = PAID_PLANS.includes(prof?.plan ?? '')
  if (!isPaid) return NextResponse.json({ error: 'Pro plan required' }, { status: 403 })

  try {
    const { messages, userContext, conversationId } = await req.json()

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) return NextResponse.json({ error: 'Missing API key' }, { status: 500 })

    const systemWithContext = userContext
      ? `${SYSTEM_PROMPT}\n\nAthlete context:\n- Name: ${userContext.name || 'unknown'}\n- OVR: ${userContext.ovr || 'unknown'} (from the AI form evaluation only; the distances below are optional, self-reported and never affect any score)\n- Best FG: ${userContext.bestFG ? `${userContext.bestFG} yds` : 'not logged'}\n- Best KO: ${userContext.bestKO ? `${userContext.bestKO} yds` : 'not logged'}\n- Best Punt: ${userContext.bestPunt ? `${userContext.bestPunt} yds` : 'not logged'}\n- State: ${userContext.state || 'unknown'}\n- Division target: ${userContext.divisionRecommendation || 'not yet assessed'}`
      : SYSTEM_PROMPT

    const history = (messages || []).slice(-20)

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        system: systemWithContext,
        messages: history,
      }),
    })

    const data = await res.json()
    const message = data.content?.[0]?.text || 'Sorry, I could not generate a response.'
    return NextResponse.json({ message })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
