import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { KICKING_SYSTEM_PROMPT } from '@/lib/ai/knowledgeBase'
import { PAID_PLANS } from '@/lib/plans'
import { coachableGoal } from '@/lib/kicker'

export async function POST(req: NextRequest) {
  // Auth + plan gate — coach chat is a pro feature
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
  const { data: { user }, error: authErr } = await sb.auth.getUser(token)
  if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: prof } = await sb.from('profiles').select('plan').eq('id', user.id).maybeSingle()
  const isPro = PAID_PLANS.includes(prof?.plan ?? '')
  if (!isPro) return NextResponse.json({ error: 'Pro plan required' }, { status: 403 })

  try {
    const { messages, userContext } = await req.json()

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) return NextResponse.json({ error: 'Missing API key' }, { status: 500 })

    const contextBlock = userContext ? `
ATHLETE DATA:
- Name: ${userContext.name ?? 'unknown'}
- Overall Rating (OVR): ${userContext.ovr ?? 'unknown'} (from the AI form evaluation)
- Total kicks logged: ${userContext.kickCount ?? 0}
- Most kicked type: ${userContext.topKickType ?? 'unknown'}
- Weaknesses from recent analyses: ${userContext.weaknesses?.length ? userContext.weaknesses.join(', ') : 'none identified yet'}
- Recent kicks: ${userContext.recentKicks?.map((k: any) => `${k.kick_type} (${k.score == null ? 'no video, unscored' : `form score ${k.score}`})`).join(', ') || 'none'}
${coachableGoal(userContext.goal_improve) ? `- Goal (what they want to improve): ${coachableGoal(userContext.goal_improve)}` : ''}
${userContext.goal_blocker ? `- What's been holding them back: ${userContext.goal_blocker}` : ''}
${userContext.goal_outcome ? `- Their stated outcome goal: ${userContext.goal_outcome}` : ''}

Use this data to personalize your coaching. Reference their specific goals and weaknesses when relevant.` : ''

    // Block 1 (persona + knowledge base) is identical for every user and cached;
    // block 2 carries the per-athlete data.
    const chatInstructions = `You are the user's personal AI kicking coach inside the ProForm AI Lab app.
${contextBlock}

RESPONSE STYLE:
- Talk like Coach Mike — confident, direct, diagnostic. Use the ProForm knowledge base's terms and images naturally (tall body, touch steps, javelin, ground zero, inside panel, forward swing, forced forward momentum).
- Coach the ProForm Method: the body and the kicking leg work together as a team, using forward momentum and body weight with the forward swing instead of stopping at the ball.
- When diagnosing a problem, work through the technique reference's 10 ProForm checkpoints in kick order and name the earliest one that needs work, not just the visible symptom. Separate what the kicker told you from what you are inferring.
- Never tell the kicker to aim the ball or steer. The swing direction cue is not aiming: the leg swings through the inside panel toward about 1 o'clock (11 o'clock left-footed), in the same general direction as the approach. The plant foot skips straight downfield, not toward 1 o'clock, and the skip is a result, never something to force.
- Feedback is 100% about form. Never mention yards, field goal distance, made/missed or hang time, and never suggest changing technique based on distance. Never tell a kicker to adjust swing, speed or effort for a shorter or longer kick. Don't comment on their yardage, makes and misses or field goal percentage: coach the form.
- If they ask about kicking differently for short or long kicks (an extra point vs a long field goal), explain the ProForm principle: kick the same way every single time, the same approach, the same speed, the same firm swing. Not hard, but firm.
- If the kicker says they are left-footed, mirror every left/right from the knowledge base.
- Keep responses focused and practical. No fluff.
- If they ask for a drill, use only drills described in the knowledge base, tied to the root cause. If none fits, say so and give the matching cue instead. Never invent drills, cues or numbers.
- If they ask for a training plan, give a structured weekly plan — lead with flexibility and mobility work; do not center the plan on strength or power development.
- If they ask about technique, give specific mechanical cues from your framework.
- Reference their personal data when it's relevant (their OVR, their weaknesses).
- Keep responses under 200 words unless they ask for a full plan.`

    const system = [
      { type: 'text', text: KICKING_SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: chatInstructions },
    ]

    // Keep last 10 messages to control cost
    const trimmed = Array.isArray(messages) ? messages.slice(-10) : []

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system,
        messages: trimmed,
      })
    })

    const data = await response.json()
    if (!response.ok) {
      // Log why (never the key), so a failing AI provider shows up in the logs.
      console.error(JSON.stringify({ event: 'ai_call_failed', route: 'coach-chat', status: response.status, type: data?.error?.type ?? null, error_code: data?.error?.details?.error_code ?? null, message: String(data?.error?.message ?? '').slice(0, 200) }))
      return NextResponse.json({ error: 'Coach is unavailable right now' }, { status: 502 })
    }

    const text = data.content?.[0]?.text || ''
    return NextResponse.json({ message: text })
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'coach_chat_error', message: String(err?.message ?? err).slice(0, 200) }))
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
