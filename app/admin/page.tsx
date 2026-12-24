'use client'
import Glyph from '@/components/ui/Glyph'
import { useEffect, useState, useRef } from 'react'
import { Logo } from '@/components/ui'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

function UserLookup({ token }: { token: string }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [err, setErr] = useState('')

  async function lookup() {
    if (!email.trim()) return
    setLoading(true); setResult(null); setErr('')
    try {
      const res = await fetch(`/api/admin/user-lookup?email=${encodeURIComponent(email.trim())}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) { setErr(data.error || 'Lookup failed'); setLoading(false); return }
      setResult(data)
    } catch (e: any) { setErr(e.message) }
    setLoading(false)
  }

  const R = '#FF4444'
  const G2 = '#4ADE80'
  const B2 = '#2EC4C6'
  const W = '#D4A017'

  return (
    <div style={{ maxWidth: 700, width: '100%', margin: '24px 0 8px', fontFamily: 'var(--font-body)' }}>
      <div style={{ fontSize: 12, color: `${B2}50`, letterSpacing: 3, marginBottom: 10 }}>USER DIAGNOSTICS — LIVE LOOKUP</div>

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          value={email}
          onChange={e => setEmail(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && lookup()}
          placeholder="user@email.com"
          style={{
            flex: 1, background: `${B2}08`, border: `1px solid ${B2}30`,
            color: '#fff', padding: '8px 14px', fontSize: 12, letterSpacing: 1,
            fontFamily: 'var(--font-body)', outline: 'none',
          }}
        />
        <button
          onClick={lookup}
          disabled={loading}
          style={{
            background: 'transparent', border: `1px solid ${B2}50`, color: B2,
            padding: '8px 18px', fontSize: 12, letterSpacing: 3, cursor: 'pointer',
            fontFamily: 'var(--font-body)', opacity: loading ? 0.5 : 1,
          }}
        >
          {loading ? 'SCANNING...' : 'SCAN'}
        </button>
      </div>

      {err && (
        <div style={{ marginTop: 10, padding: '8px 14px', border: `1px solid ${R}40`, background: `${R}08`, color: R, fontSize: 11, letterSpacing: 1 }}>
          <Glyph name="alert" size={12} style={{ verticalAlign: -2, marginRight: 5 }} />{err}
        </div>
      )}

      {result && !result.found && (
        <div style={{ marginTop: 10, padding: '8px 14px', border: `1px solid ${W}40`, background: `${W}08`, color: W, fontSize: 11, letterSpacing: 1 }}>
          NO AUTH USER FOUND FOR: {result.email}
        </div>
      )}

      {result?.found && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>

          {/* Flags — show first, most important */}
          {result.flags?.length > 0 && (
            <div style={{ border: `1px solid ${R}50`, background: `${R}08`, padding: '10px 14px' }}>
              <div style={{ fontSize: 12, color: R, letterSpacing: 3, marginBottom: 6 }}>FLAGS</div>
              {result.flags.map((f: string, i: number) => (
                <div key={i} style={{ fontSize: 11, color: R, letterSpacing: 0.5, lineHeight: 1.7 }}><Glyph name="alert" size={12} style={{ verticalAlign: -2, marginRight: 5 }} />{f}</div>
              ))}
            </div>
          )}

          {/* Analyze page simulation */}
          <div style={{ border: `1px solid ${B2}25`, background: `${B2}05`, padding: '10px 14px' }}>
            <div style={{ fontSize: 12, color: `${B2}60`, letterSpacing: 3, marginBottom: 8 }}>ANALYZE PAGE — WHAT THIS USER SEES RIGHT NOW</div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {[
                { label: 'PLAN', value: result.analyzePageSimulation.plan.toUpperCase(), accent: result.analyzePageSimulation.isPro ? G2 : W },
                { label: 'VIDEO ZONE', value: result.analyzePageSimulation.wouldSeeVideoZone ? 'VISIBLE' : 'HIDDEN', accent: result.analyzePageSimulation.wouldSeeVideoZone ? G2 : R },
                { label: 'ANALYSES', value: `${result.analyzePageSimulation.analysesUsed}/${result.analyzePageSimulation.analysesLimit === 999999 ? '∞' : result.analyzePageSimulation.analysesLimit}`, accent: B2 },
                { label: 'LIMIT HIT', value: result.analyzePageSimulation.wouldBeBlockedByLimit ? 'YES' : 'NO', accent: result.analyzePageSimulation.wouldBeBlockedByLimit ? R : G2 },
              ].map(({ label, value, accent }) => (
                <div key={label} style={{ textAlign: 'center', minWidth: 80 }}>
                  <div style={{ fontSize: 11, color: `${accent}60`, letterSpacing: 2, marginBottom: 3 }}>{label}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: accent, textShadow: `0 0 8px ${accent}60` }}>{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Auth + Profile */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div style={{ border: `1px solid ${B2}20`, background: `${B2}04`, padding: '10px 14px' }}>
              <div style={{ fontSize: 12, color: `${B2}50`, letterSpacing: 3, marginBottom: 6 }}>AUTH USER</div>
              {[
                ['ID', result.authUser.id?.slice(0, 16) + '…'],
                ['EMAIL', result.authUser.email],
                ['CONFIRMED', result.authUser.emailConfirmed ? 'YES' : 'NO'],
                ['CREATED', result.authUser.createdAt?.slice(0, 10)],
                ['LAST SIGN IN', result.authUser.lastSignIn?.slice(0, 10) ?? 'NEVER'],
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: `${B2}80`, letterSpacing: 0.5, lineHeight: 1.9 }}>
                  <span style={{ color: `${B2}45` }}>{k}</span>
                  <span style={{ color: '#cde' }}>{v}</span>
                </div>
              ))}
            </div>

            <div style={{ border: `1px solid ${B2}20`, background: `${B2}04`, padding: '10px 14px' }}>
              <div style={{ fontSize: 12, color: `${B2}50`, letterSpacing: 3, marginBottom: 6 }}>STRIPE</div>
              {result.stripe ? (
                result.stripe.error ? (
                  <div style={{ fontSize: 12, color: R }}>Stripe error: {result.stripe.error}</div>
                ) : [
                  ['CUSTOMER ID', result.stripe.customerId ?? 'NONE'],
                  ['ACTIVE SUB', result.stripe.hasActiveSubscription ? 'YES' : 'NO'],
                  ['SUB ID', result.stripe.subscription?.id ? result.stripe.subscription.id.slice(0, 14) + '…' : 'N/A'],
                  ['PERIOD END', result.stripe.subscription?.currentPeriodEnd ? result.stripe.subscription.currentPeriodEnd.slice(0, 10) : 'N/A'],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, letterSpacing: 0.5, lineHeight: 1.9 }}>
                    <span style={{ color: `${B2}45` }}>{k}</span>
                    <span style={{ color: result.stripe.hasActiveSubscription && k === 'ACTIVE SUB' ? G2 : '#cde' }}>{v}</span>
                  </div>
                ))
              ) : (
                <div style={{ fontSize: 12, color: `${B2}40` }}>STRIPE_SECRET_KEY not configured</div>
              )}
            </div>
          </div>

          {/* Raw profile */}
          <details style={{ border: `1px solid ${B2}15`, background: `${B2}03` }}>
            <summary style={{ padding: '8px 14px', fontSize: 12, color: `${B2}40`, letterSpacing: 2, cursor: 'pointer', listStyle: 'none' }}>
              RAW PROFILE ROW
            </summary>
            <pre style={{ margin: 0, padding: '10px 14px', fontSize: 12, color: `${B2}70`, overflowX: 'auto', lineHeight: 1.6 }}>
              {JSON.stringify(result.profile, null, 2)}
            </pre>
          </details>

        </div>
      )}
    </div>
  )
}

const B = '#2EC4C6'
const G = '#4ADE80'
const WARN = '#D4A017'

type OrbState = 'idle' | 'loading' | 'speaking' | 'ready'

interface ActiveUser { name: string; kickCount: number; plan: string }
interface BriefingContext {
  currentTime: string; currentDate: string
  totalUsers: number; newSignupsOvernight: number
  payingSubscribers: number; freeUsers: number
  planBreakdown: Record<string, number>
  mrr: string; conversionRate: string
  totalAnalyses: number; overnightAnalyses: number
  mostPopularKickType: string | null
  topKick: { distance: number; kickType: string; userName: string } | null
  topActiveUsers: ActiveUser[]; dormantCount: number
  dataDiscrepancies?: number
}

function HudCard({ label, value, accent = B, sub }: {
  label: string; value: string | number; accent?: string; sub?: string
}) {
  return (
    <div style={{
      position: 'relative',
      padding: '10px 16px',
      background: `${accent}06`,
      border: `1px solid ${accent}25`,
      minWidth: 108,
      textAlign: 'center',
      animation: 'hud-glow 3s ease-in-out infinite',
      flexShrink: 0,
    }}>
      <span style={{ position:'absolute', top:-1, left:-1, width:8, height:8, borderTop:`1.5px solid ${accent}`, borderLeft:`1.5px solid ${accent}` }} />
      <span style={{ position:'absolute', top:-1, right:-1, width:8, height:8, borderTop:`1.5px solid ${accent}`, borderRight:`1.5px solid ${accent}` }} />
      <span style={{ position:'absolute', bottom:-1, left:-1, width:8, height:8, borderBottom:`1.5px solid ${accent}`, borderLeft:`1.5px solid ${accent}` }} />
      <span style={{ position:'absolute', bottom:-1, right:-1, width:8, height:8, borderBottom:`1.5px solid ${accent}`, borderRight:`1.5px solid ${accent}` }} />
      <div style={{ fontSize: 11, color:`${accent}60`, letterSpacing:2, textTransform:'uppercase', fontFamily: 'var(--font-body)', marginBottom:4 }}>{label}</div>
      <div style={{ fontWeight:800, color:accent, fontFamily:'var(--font-num)', fontSize:30, letterSpacing:0.5, textShadow:`0 0 10px ${accent}80` }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color:`${accent}50`, letterSpacing:1, marginTop:3, fontFamily: 'var(--font-body)' }}>{sub}</div>}
    </div>
  )
}

export default function AdminDashboard() {
  const router = useRouter()
  const [authed, setAuthed] = useState(false)
  const [token, setToken] = useState('')
  const [briefing, setBriefing] = useState('')
  const [displayed, setDisplayed] = useState('')
  const [orbState, setOrbState] = useState<OrbState>('idle')
  const [context, setContext] = useState<BriefingContext | null>(null)
  const [error, setError] = useState('')
  const [time, setTime] = useState('')
  const [currentCharIdx, setCurrentCharIdx] = useState(-1)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const idxRef = useRef(0)

  useEffect(() => {
    const sb = createClient()
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      // Admin access is decided on the server (ADMIN_EMAILS).
      const token = data.session.access_token
      let admin = false
      try {
        const res = await fetch('/api/admin/is-admin', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
        admin = !!(await res.json()).admin
      } catch {}
      if (!admin) { router.push('/profile'); return }
      setToken(token)
      setAuthed(true)
    })
    const tick = () => setTime(new Date().toLocaleTimeString('en-US', {
      hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false,
    }))
    tick(); const id = setInterval(tick, 1000)
    return () => { clearInterval(id); window.speechSynthesis?.cancel() }
  }, [])

  // Typewriter effect
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (!briefing) { setDisplayed(''); idxRef.current = 0; return }
    idxRef.current = 0
    setDisplayed('')
    const type = () => {
      idxRef.current++
      setDisplayed(briefing.slice(0, idxRef.current))
      if (idxRef.current < briefing.length) timerRef.current = setTimeout(type, 11)
    }
    timerRef.current = setTimeout(type, 200) // small delay before starting
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [briefing])

  function speak(text: string) {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    setCurrentCharIdx(-1)

    const doSpeak = () => {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.88
      utterance.pitch = 1.0

      const voices = window.speechSynthesis.getVoices()
      const voice = voices.find(v => v.name === 'Daniel') ||
                    voices.find(v => v.lang === 'en-GB') ||
                    voices.find(v => v.lang.startsWith('en'))
      if (voice) utterance.voice = voice

      utterance.onstart = () => setOrbState('speaking')
      utterance.onboundary = (e) => { if (e.name === 'word') setCurrentCharIdx(e.charIndex) }
      utterance.onend = () => { setOrbState('ready'); setCurrentCharIdx(-1) }
      utterance.onerror = () => { setOrbState('ready'); setCurrentCharIdx(-1) }

      utteranceRef.current = utterance
      window.speechSynthesis.speak(utterance)
    }

    if (window.speechSynthesis.getVoices().length > 0) {
      doSpeak()
    } else {
      window.speechSynthesis.addEventListener('voiceschanged', doSpeak, { once: true })
    }
  }

  async function handleReactorClick() {
    if (orbState === 'speaking') {
      window.speechSynthesis?.cancel()
      setOrbState('ready'); setCurrentCharIdx(-1); return
    }
    if (orbState === 'ready' && briefing) { speak(briefing); return }
    if (orbState === 'loading') return
    setOrbState('loading'); setBriefing(''); setDisplayed(''); setError(''); setCurrentCharIdx(-1)
    try {
      const res = await fetch('/api/briefing', { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (data.error) { setOrbState('idle'); setError(data.error); return }
      if (data.briefing) {
        setBriefing(data.briefing)
        if (data.context) setContext(data.context)
        setOrbState('ready')
      }
    } catch (e: any) { setOrbState('idle'); setError(e.message) }
  }

  if (!authed) return (
    <div style={{ minHeight:'100vh', background: '#0A0A0F', display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ width:40, height:40, borderRadius:'50%', border:`2px solid ${B}20`, borderTopColor:B, animation:'spin 0.9s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  const isSpeaking = orbState === 'speaking'
  const isLoading = orbState === 'loading'
  const isReady = orbState === 'ready'

  const reactorLabel = isLoading ? 'ACCESSING SYSTEMS...'
    : isSpeaking ? 'TAP TO HALT'
    : isReady ? 'TAP TO HEAR BRIEFING'
    : 'INITIATE BRIEFING'

  const cards = context ? [
    { label:'Total Users', value:context.totalUsers, accent:B },
    { label:'Paying', value:context.payingSubscribers, accent:G },
    { label:'MRR', value:`$${context.mrr}`, accent:G },
    { label:'Conversion', value:`${context.conversionRate}%`, accent:G },
    { label:'New (8H)', value:context.newSignupsOvernight, accent:B },
    { label:'Analyses', value:context.totalAnalyses, accent:B },
    { label:'Overnight', value:context.overnightAnalyses, accent:B },
    { label:'Dormant', value:context.dormantCount, accent:WARN },
    ...(context.dataDiscrepancies ? [{ label:'Data Flags', value:context.dataDiscrepancies, accent:'#FF4444' }] : []),
  ] : []

  const tickItems = context ? [
    `TOTAL USERS: ${context.totalUsers}`,
    `MRR: $${context.mrr}`,
    `NEW REGISTRATIONS (8H): ${context.newSignupsOvernight}`,
    `PAYING SUBSCRIBERS: ${context.payingSubscribers}`,
    `CONVERSION RATE: ${context.conversionRate}%`,
    `TOTAL ANALYSES: ${context.totalAnalyses}`,
    `DORMANT USERS: ${context.dormantCount}`,
    ...(context.topActiveUsers[0] ? [`TOP PERFORMER: ${context.topActiveUsers[0].name.toUpperCase()} — ${context.topActiveUsers[0].kickCount} KICKS`] : []),
    ...(context.mostPopularKickType ? [`MOST ANALYZED KICK: ${context.mostPopularKickType.toUpperCase()}`] : []),
    `SYSTEM STATUS: ALL SYSTEMS NOMINAL`,
    `AI ENGINE: ONLINE`,
  ] : [
    'PROFORM AI LAB JARVIS SYSTEM ONLINE',
    'ALL SYSTEMS NOMINAL',
    'AWAITING BRIEFING REQUEST',
    'AI ENGINE ACTIVE',
    'KICKING ANALYTICS PLATFORM READY',
  ]
  const tickStr = [...tickItems, ...tickItems].join('         ')

  // Hex grid SVG data URL
  const hexSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="86" height="100"><polygon points="43,1 85,22 85,78 43,99 1,78 1,22" fill="none" stroke="rgba(27,165,168,0.06)" stroke-width="1"/></svg>`
  const hexBg = `url("data:image/svg+xml,${encodeURIComponent(hexSvg)}")`

  // Visualizer bar angles (16 bars around reactor, radius ~155px from center)
  const VIZ_COUNT = 20
  const REACTOR_RADIUS = 155

  return (
    <div style={{
      position:'fixed', inset:0, background: '#0A0A0F',
      fontFamily:'var(--font-body)',
      display:'flex', flexDirection:'column',
      overflow:'hidden', color:'#fff',
    }}>

      {/* Hex grid */}
      <div style={{
        position:'absolute', inset:0,
        backgroundImage: hexBg,
        backgroundSize:'86px 100px',
        pointerEvents:'none', opacity:0.9,
      }} />

      {/* Vignette */}
      <div style={{
        position:'absolute', inset:0,
        background:'radial-gradient(ellipse 85% 85% at 50% 50%, transparent 25%, rgba(0,0,0,0.75) 100%)',
        pointerEvents:'none',
      }} />

      {/* Animated scan line */}
      <div style={{
        position:'absolute', left:0, right:0, height:3, zIndex:5,
        background:`linear-gradient(transparent, ${B}20, transparent)`,
        animation:'scan 8s linear infinite',
        pointerEvents:'none',
      }} />

      {/* Secondary scan line offset */}
      <div style={{
        position:'absolute', left:0, right:0, height:1, zIndex:5,
        background:`linear-gradient(transparent, ${B}10, transparent)`,
        animation:'scan 8s linear 4s infinite',
        pointerEvents:'none',
      }} />

      {/* ── TOP BAR ── */}
      <div style={{
        position:'relative', zIndex:10,
        height:60, flexShrink:0,
        display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'0 32px',
        borderBottom:`1px solid ${B}18`,
        background:`rgba(27,165,168,0.015)`,
        backdropFilter:'blur(4px)',
      }}>
        {/* Left */}
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <Logo size={24} />
          <div style={{
            width:8, height:8, borderRadius:'50%',
            background:G, boxShadow:`0 0 6px ${G}, 0 0 12px ${G}70`,
            animation:'blink 1.8s ease-in-out infinite',
          }} />
          <div>
            <div style={{ fontSize:12, color:B, letterSpacing:4, fontWeight:700, textShadow:`0 0 8px ${B}60` }}>
              PROFORM AI LAB JARVIS SYSTEM
            </div>
            <div style={{ fontSize: 11, color:`${B}40`, letterSpacing:3, marginTop:1 }}>
              ADVANCED KICKING INTELLIGENCE PLATFORM
            </div>
          </div>
        </div>

        {/* Center: clock */}
        <div style={{ position:'absolute', left:'50%', transform:'translateX(-50%)', textAlign:'center' }}>
          <div style={{ fontSize:22, color:B, letterSpacing:6, fontWeight:700, textShadow:`0 0 12px ${B}` }}>{time}</div>
          <div style={{ fontSize: 11, color:`${B}40`, letterSpacing:3, marginTop:1 }}>SYSTEM CLOCK — UTC LOCAL</div>
        </div>

        {/* Right */}
        <div style={{ display:'flex', alignItems:'center', gap:18 }}>
          <div style={{ display:'flex', alignItems:'center', gap:7 }}>
            <div style={{ width:6, height:6, borderRadius:'50%', background:G, boxShadow:`0 0 5px ${G}`, animation:'blink 2s ease-in-out infinite' }} />
            <span style={{ fontSize: 11, color:G, letterSpacing:3 }}>ONLINE</span>
          </div>
          <div style={{ width:1, height:20, background:`${B}20` }} />
          <button onClick={() => router.push('/profile')} style={{
            fontSize: 11, color:`${B}40`, background:'none',
            border:`1px solid ${B}18`, cursor:'pointer',
            letterSpacing:2, padding:'5px 12px', fontFamily: 'var(--font-body)',
          }}>
            EXIT
          </button>
        </div>
      </div>

      {/* ── MAIN CONTENT ── */}
      <div style={{
        position:'relative', zIndex:2,
        flex:1, overflowY:'auto',
        display:'flex', flexDirection:'column', alignItems:'center',
        padding:'0 24px 16px',
      }}>

        {/* Stats row */}
        <div style={{
          display:'flex', gap:8, flexWrap:'wrap', justifyContent:'center',
          padding:'18px 0 0',
          animation:'fadeUp 0.6s ease both',
        }}>
          {cards.length > 0
            ? cards.map(c => <HudCard key={c.label} label={c.label} value={c.value} accent={c.accent} />)
            : (
              <div style={{ padding:'12px 20px', border:`1px solid ${B}15`, background:`${B}04`, fontSize: 12, color:`${B}40`, letterSpacing:3 }}>
                TAP REACTOR TO INITIALIZE BRIEFING
              </div>
            )
          }
        </div>

        {/* Plan breakdown */}
        {context && Object.keys(context.planBreakdown).length > 0 && (
          <div style={{ display:'flex', gap:8, marginTop:10, flexWrap:'wrap', justifyContent:'center' }}>
            {Object.entries(context.planBreakdown).map(([plan, count]) => (
              <div key={plan} style={{
                padding:'3px 12px',
                border:`1px solid ${G}22`, background:`${G}06`,
                fontSize: 11, color:G, letterSpacing:2, fontFamily: 'var(--font-body)',
              }}>
                {plan.toUpperCase()}: {count}
              </div>
            ))}
          </div>
        )}

        {/* ── ARC REACTOR ── */}
        <div style={{
          position:'relative',
          marginTop: cards.length ? 20 : 60,
          display:'flex', flexDirection:'column', alignItems:'center',
        }}>

          {/* Expanding rings (loading / speaking) */}
          {(isSpeaking || isLoading) && [0,1,2].map(i => (
            <div key={i} style={{
              position:'absolute', top:'50%', left:'50%',
              width:310, height:310,
              marginLeft:-155, marginTop:-155,
              borderRadius:'50%',
              border:`1px solid ${isSpeaking ? B : B}${isSpeaking ? '45' : '28'}`,
              animation:`ring-out ${isSpeaking ? 1.8 : 2.6}s ease-out ${i * (isSpeaking ? 0.6 : 0.87)}s infinite`,
              pointerEvents:'none',
            }} />
          ))}

          {/* Audio visualizer bars (speaking only) */}
          {isSpeaking && (
            <div style={{ position:'absolute', top:'50%', left:'50%', width:0, height:0, pointerEvents:'none' }}>
              {Array.from({ length:VIZ_COUNT }).map((_, i) => {
                const angle = (i / VIZ_COUNT) * 360
                const durations = [0.22, 0.31, 0.27, 0.35, 0.24, 0.29, 0.33, 0.26, 0.38, 0.28]
                const dur = durations[i % durations.length]
                const delay = (i * 0.04).toFixed(2)
                return (
                  <div key={i} style={{
                    position:'absolute',
                    width:3, height:16,
                    marginLeft:-1.5, marginTop:0,
                    background:`linear-gradient(to top, transparent, ${B}90, ${B})`,
                    boxShadow:`0 0 4px ${B}60`,
                    transformOrigin:'50% 100%',
                    transform:`rotate(${angle}deg) translateY(-${REACTOR_RADIUS}px)`,
                    animation:`viz-bar ${dur}s ease-in-out ${delay}s infinite alternate`,
                  }} />
                )
              })}
            </div>
          )}

          {/* THE REACTOR */}
          <div
            onClick={handleReactorClick}
            style={{
              position:'relative',
              width:310, height:310,
              cursor: isLoading ? 'wait' : 'pointer',
              display:'flex', alignItems:'center', justifyContent:'center',
            }}
          >
            {/* Outermost rotating dashed ring */}
            <div style={{
              position:'absolute', width:308, height:308,
              borderRadius:'50%',
              border:`1.5px dashed ${B}35`,
              animation:'rot-cw 25s linear infinite',
              pointerEvents:'none',
            }} />

            {/* Outer solid ring */}
            <div style={{
              position:'absolute', width:280, height:280,
              borderRadius:'50%',
              border:`1px solid ${B}50`,
              boxShadow:`0 0 15px ${B}25, inset 0 0 15px ${B}08`,
              pointerEvents:'none',
            }} />

            {/* Counter-rotating mid ring */}
            <div style={{
              position:'absolute', width:246, height:246,
              borderRadius:'50%',
              border:`2px solid ${B}`,
              boxShadow:`0 0 20px ${B}50, inset 0 0 10px ${B}15`,
              animation:`rot-ccw ${isLoading ? 4 : 14}s linear infinite`,
              pointerEvents:'none',
              transition:'animation-duration 0.5s',
            }} />

            {/* Inner dashed ring */}
            <div style={{
              position:'absolute', width:206, height:206,
              borderRadius:'50%',
              border:`1px dashed ${B}45`,
              animation:`rot-cw ${isLoading ? 3 : 10}s linear infinite`,
              pointerEvents:'none',
            }} />

            {/* Segmented conic ring */}
            <div style={{
              position:'absolute', width:166, height:166,
              borderRadius:'50%',
              background:`conic-gradient(
                ${B}55 0deg 42deg, transparent 42deg 60deg,
                ${B}55 60deg 102deg, transparent 102deg 120deg,
                ${B}55 120deg 162deg, transparent 162deg 180deg,
                ${B}55 180deg 222deg, transparent 222deg 240deg,
                ${B}55 240deg 282deg, transparent 282deg 300deg,
                ${B}55 300deg 342deg, transparent 342deg 360deg
              )`,
              animation:`rot-cw ${isLoading ? 2 : 7}s linear infinite`,
              pointerEvents:'none',
            }} />

            {/* Inner circle */}
            <div style={{
              position:'absolute', width:112, height:112,
              borderRadius:'50%',
              border:`2px solid ${B}`,
              background:`radial-gradient(circle, ${B}18 0%, transparent 70%)`,
              boxShadow:`0 0 25px ${B}80, inset 0 0 25px ${B}30`,
              pointerEvents:'none',
            }} />

            {/* Triangle detail ring */}
            <div style={{
              position:'absolute', width:90, height:90,
              borderRadius:'50%',
              border:`1px solid ${B}60`,
              background:`conic-gradient(
                transparent 0deg 26deg, ${B}40 26deg 34deg,
                transparent 34deg 86deg, ${B}40 86deg 94deg,
                transparent 94deg 146deg, ${B}40 146deg 154deg,
                transparent 154deg 206deg, ${B}40 206deg 214deg,
                transparent 214deg 266deg, ${B}40 266deg 274deg,
                transparent 274deg 326deg, ${B}40 326deg 334deg,
                transparent 334deg 360deg
              )`,
              animation:`rot-ccw ${isLoading ? 1.5 : 5}s linear infinite`,
              pointerEvents:'none',
            }} />

            {/* Core */}
            <div style={{
              position:'absolute', width:54, height:54,
              borderRadius:'50%',
              background: isSpeaking
                ? `radial-gradient(circle, #ffffff 0%, ${B} 35%, ${B}aa 65%, transparent 100%)`
                : `radial-gradient(circle, ${B}ee 0%, ${B}88 45%, ${B}30 75%, transparent 100%)`,
              boxShadow: isSpeaking
                ? `0 0 35px ${B}, 0 0 70px ${B}80, 0 0 120px ${B}40`
                : `0 0 22px ${B}, 0 0 44px ${B}50, 0 0 80px ${B}20`,
              animation: isSpeaking ? 'core-speak 0.7s ease-in-out infinite' : 'core-idle 3.5s ease-in-out infinite',
              transition:'box-shadow 0.4s ease',
              pointerEvents:'none',
            }} />

            {/* Loading spinner overlay */}
            {isLoading && (
              <div style={{
                position:'absolute', width:330, height:330,
                borderRadius:'50%',
                border:'2px solid transparent',
                borderTopColor:`${B}90`, borderRightColor:`${B}40`,
                animation:'spin 1s linear infinite',
                pointerEvents:'none',
              }} />
            )}
          </div>

          {/* Reactor label */}
          <div style={{
            marginTop:18, fontSize: 12, letterSpacing:4,
            color: isSpeaking ? G : isLoading ? B : `${B}40`,
            display:'flex', alignItems:'center', gap:10,
            transition:'color 0.3s',
            minHeight:20,
          }}>
            {isSpeaking && (
              <span style={{ display:'flex', gap:3, alignItems:'center' }}>
                {[0,1,2,3,4,5].map(i => (
                  <span key={i} style={{
                    display:'inline-block', width:2, height:4,
                    background:G,
                    animation:`wav 0.45s ease-in-out ${(i*0.07).toFixed(2)}s infinite alternate`,
                  }} />
                ))}
              </span>
            )}
            {reactorLabel}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            marginTop:16, padding:'8px 20px',
            border:'1px solid rgba(255,60,60,0.35)',
            background:'rgba(255,0,0,0.04)',
            color:'rgba(255,80,80,0.9)',
            fontSize:11, letterSpacing:1,
          }}>
            <Glyph name="alert" size={12} style={{ verticalAlign: -2, marginRight: 5 }} />SYSTEM ERROR: {error}
          </div>
        )}

        {/* Briefing text — typewriter */}
        {(displayed || briefing) && (
          <div style={{
            maxWidth:700, width:'100%',
            margin:'16px 0 8px',
            animation:'fadeUp 0.4s ease both',
          }}>
            {/* Header bar */}
            <div style={{
              display:'flex', alignItems:'center', gap:10,
              marginBottom:12, paddingBottom:8,
              borderBottom:`1px solid ${B}15`,
            }}>
              <div style={{ width:4, height:4, borderRadius:'50%', background:G, boxShadow:`0 0 5px ${G}`, animation:'blink 1.5s infinite' }} />
              <span style={{ fontSize: 11, color:`${B}50`, letterSpacing:3 }}>J.A.R.V.I.S — MORNING BRIEFING — CLASSIFIED</span>
              <div style={{ flex:1, height:'1px', background:`linear-gradient(to right, ${B}20, transparent)` }} />
            </div>

            {/* Text */}
            <div style={{
              fontSize:14, lineHeight:1.95,
              color:'rgba(220,240,255,0.85)',
              fontFamily:'"SF Pro Display","Segoe UI",sans-serif',
              letterSpacing:0.2,
            }}>
              {isSpeaking ? (
                briefing.split(/(\s+)/).map((token, i, arr) => {
                  if (!/\S/.test(token)) return <span key={i}>{token}</span>
                  const wordStart = arr.slice(0, i).join('').length
                  const isHighlighted = currentCharIdx >= wordStart && currentCharIdx < wordStart + token.length
                  return (
                    <span key={i} style={{
                      background: isHighlighted ? `rgba(27,165,168,0.28)` : 'transparent',
                      color: isHighlighted ? '#fff' : 'rgba(220,240,255,0.85)',
                      borderRadius: 2,
                      transition: 'background 0.05s',
                    }}>{token}</span>
                  )
                })
              ) : (
                <>
                  {displayed}
                  {displayed.length < briefing.length && (
                    <span style={{ color:B, fontWeight:700, animation:'cursor-blink 0.6s infinite' }}>█</span>
                  )}
                </>
              )}
            </div>

            {/* Play button — shown when briefing is ready and not speaking */}
            {isReady && (
              <button
                onClick={() => speak(briefing)}
                style={{
                  marginTop:16, padding:'10px 28px',
                  background:'transparent',
                  border:`1px solid ${B}50`,
                  color:B, cursor:'pointer',
                  fontSize: 12, letterSpacing:3,
                  fontFamily: 'var(--font-body)',
                  display:'flex', alignItems:'center', gap:10,
                  transition:'border-color 0.2s, color 0.2s',
                }}
                onMouseEnter={e => { (e.target as HTMLElement).style.borderColor = B; (e.target as HTMLElement).style.color = '#fff' }}
                onMouseLeave={e => { (e.target as HTMLElement).style.borderColor = `${B}50`; (e.target as HTMLElement).style.color = B }}
              >
                <Glyph name="play" size={12} /> CLICK TO HEAR BRIEFING
              </button>
            )}
          </div>
        )}

        {/* ── USER LOOKUP ── */}
        {authed && token && <UserLookup token={token} />}

      </div>{/* end main */}

      {/* ── TICKER ── */}
      <div style={{
        position:'relative', zIndex:10,
        height:34, flexShrink:0,
        borderTop:`1px solid ${B}15`,
        background:`rgba(27,165,168,0.015)`,
        overflow:'hidden', display:'flex', alignItems:'center',
      }}>
        {/* Ticker fade edges */}
        <div style={{ position:'absolute', left:0, top:0, bottom:0, width:60, background:'linear-gradient(to right, #000, transparent)', zIndex:2, pointerEvents:'none' }} />
        <div style={{ position:'absolute', right:0, top:0, bottom:0, width:60, background:'linear-gradient(to left, #000, transparent)', zIndex:2, pointerEvents:'none' }} />
        <span style={{
          display:'inline-block',
          whiteSpace:'nowrap',
          fontSize: 12, letterSpacing:2, color:`${B}60`,
          fontFamily: 'var(--font-body)',
          animation:'ticker 50s linear infinite',
        }}>
          {tickStr}
        </span>
      </div>

      <style>{`
        @keyframes scan { 0% { top: -3px; } 100% { top: 100%; } }
        @keyframes blink { 0%,100% { opacity:1; } 50% { opacity:0.2; } }
        @keyframes rot-cw { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
        @keyframes rot-ccw { from { transform:rotate(0deg); } to { transform:rotate(-360deg); } }
        @keyframes ring-out { 0% { transform:scale(1); opacity:0.7; } 100% { transform:scale(2.8); opacity:0; } }
        @keyframes core-speak { 0%,100% { transform:scale(0.88); } 50% { transform:scale(1.18); } }
        @keyframes core-idle { 0%,100% { transform:scale(1); opacity:0.9; } 50% { transform:scale(1.06); opacity:1; } }
        @keyframes hud-glow { 0%,100% { box-shadow:0 0 10px rgba(27,165,168,0.1); } 50% { box-shadow:0 0 18px rgba(27,165,168,0.22); } }
        @keyframes wav { from { height:3px; } to { height:14px; } }
        @keyframes viz-bar { from { height:6px; opacity:0.4; } to { height:30px; opacity:1; } }
        @keyframes cursor-blink { 0%,49% { opacity:1; } 50%,100% { opacity:0; } }
        @keyframes ticker { from { transform:translateX(0); } to { transform:translateX(-50%); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        @keyframes spin { to { transform:rotate(360deg); } }
      `}</style>
    </div>
  )
}

export const dynamic = 'force-dynamic'
