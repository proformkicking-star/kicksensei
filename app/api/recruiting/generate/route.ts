import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calcOVR, avgScore as avgKickScore, bestDistance } from '@/lib/kicker'
import { PAID_PLANS } from '@/lib/plans'


function buildStats(kicks: any[], profile: any) {
  if (!kicks.length) return null

  const fgKicks = kicks.filter(k => k.kick_type === 'Field goal')
  const koKicks = kicks.filter(k => k.kick_type === 'Kickoff')
  const puntKicks = kicks.filter(k => k.kick_type === 'Punt')

  // Optional, self-reported details: only distances the kicker entered. Never part of OVR.
  const bestFG = bestDistance(fgKicks)
  const bestKO = bestDistance(koKicks)
  const bestPunt = bestDistance(puntKicks)

  const avgKOHang = koKicks.filter(k => k.hang_time).length
    ? Math.round(koKicks.filter(k => k.hang_time).reduce((s, k) => s + parseFloat(k.hang_time), 0) / koKicks.filter(k => k.hang_time).length * 10) / 10
    : null
  const avgPuntHang = puntKicks.filter(k => k.hang_time).length
    ? Math.round(puntKicks.filter(k => k.hang_time).reduce((s, k) => s + parseFloat(k.hang_time), 0) / puntKicks.filter(k => k.hang_time).length * 10) / 10
    : null

  const avgScore = avgKickScore(kicks)
  const ovr = calcOVR(kicks)

  const typeCounts: Record<string, number> = {}
  kicks.forEach(k => { typeCounts[k.kick_type] = (typeCounts[k.kick_type] || 0) + 1 })
  const dominantType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Field goal'

  const half = Math.floor(kicks.length / 2)
  const firstHalf = kicks.slice(half)
  const recentHalf = kicks.slice(0, half || 1)
  const firstAvg = avgKickScore(firstHalf, null)
  const recentAvg = avgKickScore(recentHalf, null)
  const trend = firstAvg && recentAvg ? (recentAvg > firstAvg + 3 ? 'improving' : recentAvg < firstAvg - 3 ? 'declining' : 'consistent') : 'consistent'

  // Division recommendation based on OVR
  let divisionRecommendation: string
  let nextDivision: string
  let ovrGap: string
  if (ovr >= 90) {
    divisionRecommendation = 'D1 FBS/FCS programs'
    nextDivision = 'Top D1 FBS'
    ovrGap = 'You are at D1 level — focus on film quality, camp exposure, and building relationships with specific programs.'
  } else if (ovr >= 80) {
    divisionRecommendation = 'D1 FCS and D2 programs'
    nextDivision = 'D1 FBS'
    ovrGap = `Raise your OVR to 90+ (currently ${ovr}) for D1 FBS consideration. Focus on cleaning up your form checks and repeating them every rep.`
  } else if (ovr >= 70) {
    divisionRecommendation = 'D2 and D3 programs'
    nextDivision = 'D1 FCS'
    ovrGap = `Raise your OVR to 80+ (currently ${ovr}) for D1 FCS consideration. Key gap: consistent form across every rep.`
  } else if (ovr >= 60) {
    divisionRecommendation = 'D3, NAIA, and JUCO programs'
    nextDivision = 'D2'
    ovrGap = `Raise your OVR to 70+ (currently ${ovr}) for D2 consideration. Focus on your Top Fix from each analysis.`
  } else {
    divisionRecommendation = 'JUCO and development programs'
    nextDivision = 'D3/NAIA'
    ovrGap = `OVR is ${ovr} — focus on development before D1/D2 outreach. Target 65+ OVR for D3/NAIA programs.`
  }

  return {
    name: profile.name || 'Player',
    age: profile.age,
    state: profile.state,
    goalOutcome: profile.goal_outcome,
    dominantPosition: dominantType === 'Punt' ? 'Punter' : 'Kicker',
    kickCount: kicks.length,
    avgScore,
    ovr,
    bestFG,
    bestKO,
    bestPunt,
    avgKOHang,
    avgPuntHang,
    trend,
    firstHalfAvg: firstAvg,
    recentHalfAvg: recentAvg,
    divisionRecommendation,
    nextDivision,
    ovrGap,
  }
}

async function generateAssessment(stats: any, apiKey: string): Promise<string> {
  const prompt = `You are a college football recruiting expert specializing in kickers and punters.

Athlete profile:
- Name: ${stats.name}, Age: ${stats.age || 'unknown'}, State: ${stats.state || 'unknown'}
- Position: ${stats.dominantPosition}
- Goal: ${stats.goalOutcome || 'not specified'}
- Total kicks logged: ${stats.kickCount}
- Average form score: ${stats.avgScore}/100
- Current OVR: ${stats.ovr} (based only on the AI evaluation of the athlete's form; distances and makes never count)
Optional, self-reported details (may be blank; never use them to judge or change the OVR):
- Best field goal: ${stats.bestFG ? `${stats.bestFG} yards` : 'not logged'}
- Best kickoff: ${stats.bestKO ? `${stats.bestKO} yards` : 'not logged'}
- Best punt: ${stats.bestPunt ? `${stats.bestPunt} yards` : 'not logged'}
- Avg kickoff hang time: ${stats.avgKOHang ? `${stats.avgKOHang}s` : 'not measured'}
- Avg punt hang time: ${stats.avgPuntHang ? `${stats.avgPuntHang}s` : 'not measured'}
- Performance trend: ${stats.trend}

OVR-based division targets (these are estimates, not guarantees):
- OVR 90+: Ready to start outreach with D1 FBS/FCS programs
- OVR 80-89: Target D1 FCS and D2 programs first
- OVR 70-79: Target D2 and D3 programs
- OVR 60-69: Target D3, NAIA, and JUCO programs
- OVR below 60: Focus on JUCO and development programs

College recruiting benchmarks (approximate minimums; compare only against distances the athlete actually logged):
- D1 FBS: 55+ FG, 65+ KO with 4.0s+ hang, OVR 90+
- D1 FCS: 50+ FG, 62+ KO with 3.8s+ hang, OVR 85+
- D2: 47+ FG, 58+ KO with 3.6s+ hang, OVR 78+
- D3/NAIA: 42+ FG, 54+ KO with 3.4s+ hang, OVR 70+
- JUCO: 38+ FG, 50+ KO with 3.2s+ hang, OVR 65+

Current division recommendation based on OVR ${stats.ovr}: ${stats.divisionRecommendation}

Give an honest recruiting readiness assessment. The summary MUST include an explicit division recommendation sentence like: "Based on your current OVR of [X], we recommend starting your outreach with [division level] programs." Then a specific gap sentence about what's needed to reach the next level.

Respond with ONLY this JSON, no markdown:
{
  "projectedLevel": "<D1 FBS|D1 FCS|D2|D3|NAIA|JUCO|Not yet ready>",
  "nextLevel": "<the next level above current projection>",
  "divisionRecommendation": "${stats.divisionRecommendation}",
  "summary": "<2-3 sentences. Must start with: 'Based on your current OVR of ${stats.ovr}, we recommend starting your outreach with ${stats.divisionRecommendation}.' Then explain why and what to focus on.>",
  "strengths": ["<recruiting strength 1>", "<recruiting strength 2>"],
  "specificGap": "<one concrete sentence: how far their OVR (form) needs to rise to reach the next level, using real numbers from the athlete's stats>",
  "outreachChecklist": [
    "Include your form-based OVR (${stats.ovr}) in every message, plus your best distances if you've logged them",
    "Link to your ProForm AI Lab recruiting profile (shows live stats)",
    "Share your AI form breakdown: your strongest checks and the Top Fix you're working on",
    "${stats.bestFG ? `Mention your ${stats.bestFG}-yard best field goal` : stats.bestKO ? `Mention your ${stats.bestKO}-yard kickoff${stats.avgKOHang ? ` and ${stats.avgKOHang}s hang time` : ''}` : 'Optional: add your results (distance, hang time) when you log kicks, so coaches can see them'}",
    "Include graduation year and academic information",
    "Attach or link a highlight reel (2-3 min max, best kicks first)",
    "State your academic GPA if 3.0+ — coaches care about eligibility",
    "Keep the message under 200 words — coaches skim quickly"
  ],
  "disclaimer": "These are estimates based on your AI form analysis and any results you logged (not a guarantee of recruiting interest). Intangibles like film quality, academics, work ethic, and camp performance also significantly affect recruiting outcomes."
}`

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }]
    })
  })
  const data = await res.json()
  const raw = data.content?.[0]?.text || ''
  return raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim()
}

async function generateRoadmap(stats: any, assessment: any, apiKey: string): Promise<string> {
  // Daily outreach targets based on division level
  const outreachTarget = assessment.projectedLevel?.includes('FBS') ? '5 coaches per day, 3 days/week = 15 new contacts/week'
    : assessment.projectedLevel?.includes('FCS') ? '4 coaches per day, 3 days/week = 12 new contacts/week'
    : assessment.projectedLevel?.includes('D2') ? '3 coaches per day, 3 days/week = 9 new contacts/week'
    : '3 coaches per day, 2 days/week = 6 new contacts/week'

  const prompt = `You are a college football recruiting advisor helping a ${stats.dominantPosition.toLowerCase()} get recruited.

Athlete: ${stats.name}, Age: ${stats.age || 'unknown'}, State: ${stats.state || 'unknown'}
Current OVR: ${stats.ovr}
Current projection: ${assessment.projectedLevel}
Division target: ${stats.divisionRecommendation}
Goal: ${stats.goalOutcome || 'get recruited'}
Best FG: ${stats.bestFG ? `${stats.bestFG} yd` : 'n/a'}
Best KO: ${stats.bestKO ? `${stats.bestKO} yd` : 'n/a'}
Best Punt: ${stats.bestPunt ? `${stats.bestPunt} yd` : 'n/a'}
Daily outreach target: ${outreachTarget}

Create a specific, personalized outreach roadmap. Use their real stats in templates. Respond with ONLY this JSON, no markdown:
{
  "timeline": "<When to start reaching out — specific timeframe based on their age/projection>",
  "dailyOutreachTarget": "${outreachTarget}",
  "steps": [
    { "step": 1, "title": "<step title>", "timing": "<when>", "action": "<specific action>" },
    { "step": 2, "title": "<step title>", "timing": "<when>", "action": "<specific action>" },
    { "step": 3, "title": "<step title>", "timing": "<when>", "action": "<specific action>" },
    { "step": 4, "title": "<step title>", "timing": "<when>", "action": "<specific action>" }
  ],
  "emailTemplate": "Subject: ${stats.dominantPosition} Prospect — ${stats.name} — ${stats.state || 'your state'}\\n\\nDear Coach [Name],\\n\\nMy name is ${stats.name}${stats.age ? `, and I am a ${stats.age}-year-old` : ', a'} ${stats.dominantPosition.toLowerCase()} from ${stats.state || 'my state'}. I am reaching out to express my strong interest in your program.\\n\\nCurrent measurables (OVR ${stats.ovr}):\\n${stats.bestFG ? `• Best field goal: ${stats.bestFG} yards\\n` : ''}${stats.bestKO ? `• Best kickoff: ${stats.bestKO} yards${stats.avgKOHang ? ` (avg ${stats.avgKOHang}s hang time)` : ''}\\n` : ''}${stats.bestPunt ? `• Best punt: ${stats.bestPunt} yards${stats.avgPuntHang ? ` (avg ${stats.avgPuntHang}s hang time)` : ''}\\n` : ''}\\nHighlight reel: [link]\\nStats profile: [link]\\n\\nI would love to discuss how I could contribute to your program.\\n\\nThank you,\\n${stats.name}",
  "twitterTemplate": "Big day of work. ${stats.bestFG ? `${stats.bestFG}-yard FG. ` : ''}${stats.bestKO ? `${stats.bestKO}-yard KO. ` : ''}OVR ${stats.ovr} on ProForm AI Lab. Still grinding every rep. ${stats.state || ''} ${stats.dominantPosition}. Highlight: [link] #KickerLife #Recruiting",
  "instagramTemplate": "Putting in the work.\\n\\n${stats.bestFG ? `Best FG: ${stats.bestFG} yd\\n` : ''}${stats.bestKO ? `Best KO: ${stats.bestKO} yd${stats.avgKOHang ? ` / ${stats.avgKOHang}s hang` : ''}\\n` : ''}OVR: ${stats.ovr}\\n\\nEvery rep counts. ${stats.state || ''} ${stats.dominantPosition} prospect.\\n\\nHighlight reel in bio.\\n\\n#Recruiting #KickerLife #CollegeFootball #${stats.dominantPosition}",
  "recommendedCamps": "<2-3 specific camp/exposure event recommendations based on their level and state>",
  "followUp": "<follow-up timing and strategy — 2-week follow-up cadence recommended>",
  "relationshipTip": "<one concrete weekly tip for building coach relationships: engaging with their social content, attending camps, sending stat updates after sessions, etc.>",
  "socialPromotion": {
    "overview": "<2-3 sentences: how social media fits into a ${stats.dominantPosition.toLowerCase()}'s recruiting strategy at the ${assessment.projectedLevel} level>",
    "platforms": [
      {
        "platform": "Email",
        "tone": "Professional and concise — coaches are busy. Keep under 200 words. Lead with your best stat.",
        "whatToPost": "<specific guidance on email outreach tone and format for a ${stats.dominantPosition.toLowerCase()} at ${assessment.projectedLevel} level>",
        "hashtags": [],
        "exampleCaption": "<personalized email subject line and first sentence using their real OVR and best stat>"
      },
      {
        "platform": "X (Twitter)",
        "tone": "Confident and brief. Coaches watch highlight Twitter. Tag programs sparingly — only when you have a genuine connection.",
        "whatToPost": "<specific X/Twitter content strategy: what to post, when to post, what tone to use for ${stats.dominantPosition.toLowerCase()} recruiting>",
        "hashtags": ["#KickerLife", "#Recruiting", "#CollegeFootball", "${stats.dominantPosition}"],
        "exampleCaption": "<personalized example tweet using their real stats: OVR ${stats.ovr}${stats.bestFG ? `, ${stats.bestFG}yd FG` : ''}${stats.bestKO ? `, ${stats.bestKO}yd KO` : ''}>"
      },
      {
        "platform": "Instagram",
        "tone": "Visual and authentic. Show the work — training clips, technique, game reps. DMs should be short and include your highlight link.",
        "whatToPost": "<specific Instagram strategy for kicker/punter recruiting — what type of content, how often, DM approach>",
        "hashtags": ["#Recruiting", "#KickerLife", "#CollegeFootball", "#${stats.dominantPosition}", "#FootballRecruiting"],
        "exampleCaption": "<personalized Instagram caption using their real stats and state>"
      }
    ],
    "taggingTips": "<specific guidance on tagging college programs and coaches — when to tag, how to avoid being spammy, what context to include when tagging>"
  }
}`

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 3000,
      messages: [{ role: 'user', content: prompt }]
    })
  })
  const data = await res.json()
  const raw = data.content?.[0]?.text || ''
  return raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim()
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const token = authHeader.replace('Bearer ', '')

    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!,
    )

    const { data: { user }, error: authErr } = await adminClient.auth.getUser(token)
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profile } = await adminClient.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    if (!PAID_PLANS.includes(profile.plan)) return NextResponse.json({ error: 'Plan upgrade required' }, { status: 403 })

    const { force } = await req.json().catch(() => ({ force: false }))
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    if (!force && profile.recruiting_generated_at && profile.recruiting_generated_at > sevenDaysAgo && profile.recruiting_assessment && profile.recruiting_roadmap) {
      return NextResponse.json({
        assessment: JSON.parse(profile.recruiting_assessment),
        roadmap: JSON.parse(profile.recruiting_roadmap),
        cached: true,
      })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) return NextResponse.json({ error: 'Missing API key' }, { status: 500 })

    const { data: kicks } = await adminClient.from('kicks').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    const stats = buildStats(kicks || [], profile)
    if (!stats) return NextResponse.json({ error: 'No kick data yet' }, { status: 400 })

    const assessmentRaw = await generateAssessment(stats, apiKey)
    let assessment: any
    try { assessment = JSON.parse(assessmentRaw) }
    catch { return NextResponse.json({ error: 'Failed to parse assessment' }, { status: 500 }) }

    const roadmapRaw = await generateRoadmap(stats, assessment, apiKey)
    let roadmap: any
    try { roadmap = JSON.parse(roadmapRaw) }
    catch { return NextResponse.json({ error: 'Failed to parse roadmap' }, { status: 500 }) }

    await adminClient.from('profiles').update({
      recruiting_assessment: JSON.stringify(assessment),
      recruiting_roadmap: JSON.stringify(roadmap),
      recruiting_generated_at: new Date().toISOString(),
    }).eq('id', user.id)

    return NextResponse.json({ assessment, roadmap, cached: false, stats })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
