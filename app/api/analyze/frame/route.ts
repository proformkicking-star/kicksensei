import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { imageBlockFromDataUrl, singleFrameAnalysis } from '@/lib/ai/kickAnalysis'
import { PAID_PLANS } from '@/lib/plans'

export async function POST(req: NextRequest) {
  // Auth + plan gate — this endpoint calls Claude Sonnet per frame, must be pro-only
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
  const { data: { user }, error: authErr } = await sb.auth.getUser(token)
  if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: prof } = await sb.from('profiles').select('plan').eq('id', user.id).maybeSingle()
  const isPro = PAID_PLANS.includes(prof?.plan ?? '')
  if (!isPro) return NextResponse.json({ error: 'Pro plan required' }, { status: 403 })

  try {
    const { frameDataUrl, kickType, timestampSec, phaseName } = await req.json()

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      console.error(JSON.stringify({ event: 'config_error', route: 'analyze/frame', error: 'ANTHROPIC_API_KEY is not set' }))
      return NextResponse.json({ error: 'Missing API key' }, { status: 500 })
    }

    const image = imageBlockFromDataUrl(frameDataUrl)
    if (!image) return NextResponse.json({ error: 'Invalid frame data' }, { status: 400 })

    const result = await singleFrameAnalysis(image, kickType, timestampSec, phaseName, apiKey)
    if (!result.ok) {
      return NextResponse.json({ error: 'Frame analysis failed. Please try again.', errorCode: result.errorCode }, { status: 500 })
    }
    return NextResponse.json(result.value)
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'analyze_frame_unhandled_error', error: err?.message }))
    return NextResponse.json({ error: 'Frame analysis failed. Please try again.' }, { status: 500 })
  }
}
