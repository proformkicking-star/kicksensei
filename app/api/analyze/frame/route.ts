import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { COACH_MIKE_PERSONA } from '@/lib/coachPersona'

async function fetchAnthropic(payload: object, apiKey: string): Promise<{ ok: boolean; data: any; status: number }> {
  const RETRY_DELAYS = [2000, 5000, 10000]
  for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(payload),
    })
    const data = await response.json()
    if (response.ok) return { ok: true, data, status: response.status }

    const isRetryable = response.status === 429 || response.status === 529
    const isLastAttempt = attempt >= RETRY_DELAYS.length
    console.error(JSON.stringify({ event: 'anthropic_error', route: 'analyze/frame', status: response.status, attempt, error: data }))
    if (!isRetryable || isLastAttempt) return { ok: false, data, status: response.status }

    const retryAfter = response.headers?.get?.('retry-after')
    const waitMs = retryAfter ? parseInt(retryAfter) * 1000 : RETRY_DELAYS[attempt]
    await new Promise(r => setTimeout(r, waitMs))
  }
  return { ok: false, data: { error: 'retry_exhausted' }, status: 529 }
}

export async function POST(req: NextRequest) {
  // Auth + plan gate — this endpoint calls Claude Sonnet per frame, must be pro-only
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
  const { data: { user }, error: authErr } = await sb.auth.getUser(token)
  if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: prof } = await sb.from('profiles').select('plan').eq('id', user.id).maybeSingle()
  const isPro = ['pro', 'all-american', 'unlimited', 'coach'].includes(prof?.plan ?? '')
  if (!isPro) return NextResponse.json({ error: 'Pro plan required' }, { status: 403 })

  try {
    const { frameDataUrl, kickType, timestampSec, phaseName } = await req.json()

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) return NextResponse.json({ error: 'Missing API key' }, { status: 500 })

    const match = frameDataUrl?.match(/^data:image\/(\w+);base64,(.+)$/)
    if (!match) return NextResponse.json({ error: 'Invalid frame data' }, { status: 400 })
    const mediaType = `image/${match[1]}` as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'
    const base64Data = match[2]

    const ts = typeof timestampSec === 'number' ? timestampSec.toFixed(1) : '?'

    const phaseLabel = phaseName ? `This frame was captured at the user's ${phaseName} phase.` : `This frame is from approximately ${ts} seconds into the clip.`

    const prompt = `${COACH_MIKE_PERSONA}

You are analyzing a single still frame from a ${kickType} video. ${phaseLabel}

The user manually scrubbed to this exact moment — they believe this represents their ${phaseName || 'kick'} phase. Evaluate only what is visible using your diagnostic framework. Be honest if the frame is blurry or hard to read.

Respond with ONLY this JSON, no markdown:
{
  "whatLooksCorrect": "<1-2 sentences on what looks technically sound in this frame for the ${phaseName || 'kick'} phase>",
  "whatNeedsWork": "<1-2 sentences on what could be improved based on exactly what is visible>",
  "actionableFix": "<one specific, concrete coaching cue tied directly to what you see>"
}`

    const { ok, data } = await fetchAnthropic({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64Data } },
          { type: 'text', text: prompt },
        ],
      }],
    }, apiKey)

    if (!ok) return NextResponse.json({ error: 'Frame analysis failed. Please try again.' }, { status: 500 })

    const raw = data.content?.[0]?.text || ''
    const clean = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim()

    let result: any
    try { result = JSON.parse(clean) }
    catch { return NextResponse.json({ error: 'Invalid JSON from model', raw: clean.slice(0, 300) }, { status: 500 }) }

    return NextResponse.json(result)
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
