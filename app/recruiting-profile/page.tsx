'use client'
import { useEffect, useState, useRef } from 'react'
import { ScoreRing, Badge, Logo } from '@/components/ui'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { calcOVR, getTier, avgScore, bestDistance, kickResultTag } from '@/lib/kicker'
import AppShell from '@/components/AppShell'
import { PAID_PLANS } from '@/lib/plans'

const PRO_PLANS = PAID_PLANS

interface RecruitStats {
  ovr: number
  tier: string
  kickCount: number
  avgTech: number
  bestFG: number | null
  bestKO: number | null
  bestPunt: number | null
  avgKOHang: number | null
  avgPuntHang: number | null
  position: string
  trend: string | null
  firstAvg: number | null
  recentAvg: number | null
}

function StatRow({ label, value }: { label: string; value: string | number | null }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--border-strong)' }}>
      <span style={{ fontSize: 16, color: 'var(--text)' }}>{label}</span>
      <span style={{ fontFamily: 'var(--font-num)', fontSize: 24, fontWeight: 800, lineHeight: 1, color: value ? '#FFFFFF' : 'var(--text-tertiary)' }}>
        {value !== null && value !== undefined ? value : '—'}
      </span>
    </div>
  )
}

function TrendBadge({ trend }: { trend: string | null }) {
  if (!trend) return null
  const config = {
    improving: { color: '#4ADE80', label: 'Improving', arrow: '↑' },
    declining: { color: '#F87171', label: 'Declining', arrow: '↓' },
    consistent: { color: 'var(--primary)', label: 'Consistent', arrow: '→' },
  }[trend] || { color: 'var(--sage)', label: trend, arrow: '→' }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 'var(--r-full)', background: `${config.color}20`, border: `1px solid ${config.color}40`, fontSize: 11, fontWeight: 700, color: config.color }}>
      {config.arrow} {config.label}
    </span>
  )
}

function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff); d.setHours(0, 0, 0, 0); return d
}

function formatWeekLabel(weekStart: Date): string {
  const end = new Date(weekStart); end.setDate(end.getDate() + 6)
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  return `${weekStart.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', opts)}, ${end.getFullYear()}`
}

function getWeekKicks(kicks: any[], weekStart: Date): any[] {
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 7)
  return kicks.filter(k => { const d = new Date(k.created_at); return d >= weekStart && d < weekEnd })
}

function autoSelectWeeklyReel(kicks: any[]): any[] {
  const withVideo = kicks.filter(k => k.video_url)
  if (!withVideo.length) return []
  const selected = new Map<string, any>()
  for (const type of ['Field goal', 'Kickoff', 'Punt']) {
    const ofType = withVideo.filter(k => k.kick_type === type)
    if (!ofType.length) continue
    const bestScore = ofType.reduce((a: any, b: any) => (a.score ?? -1) > (b.score ?? -1) ? a : b)
    selected.set(bestScore.id, bestScore)
  }
  for (const k of withVideo) { if (selected.size >= 6) break; if (!selected.has(k.id)) selected.set(k.id, k) }
  return Array.from(selected.values()).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).slice(0, 6)
}

function generateBio(profile: any, stats: RecruitStats): string {
  const pos = stats.position
  const name = profile?.name || 'Kicker'
  const age = profile?.age ? `${profile.age}-year-old ` : ''
  const state = profile?.state ? `from ${profile.state}` : ''
  const distLine = stats.bestFG || stats.bestKO || stats.bestPunt
    ? `Self-reported bests: ${[
        stats.bestFG ? `${stats.bestFG}-yd FG` : null,
        stats.bestKO ? `${stats.bestKO}-yd KO${stats.avgKOHang ? ` (${stats.avgKOHang}s hang)` : ''}` : null,
        stats.bestPunt ? `${stats.bestPunt}-yd punt${stats.avgPuntHang ? ` (${stats.avgPuntHang}s hang)` : ''}` : null,
      ].filter(Boolean).join(' · ')}.`
    : ''
  const trendLine = stats.trend === 'improving' ? ' Currently trending upward.' : stats.trend === 'consistent' ? ' Consistent performer.' : ''
  return `${age}${pos} ${name} ${state}. Form-based OVR ${stats.ovr} (${stats.tier}) from ProForm AI Lab's AI technique analysis. ${distLine}${trendLine} ${stats.kickCount} kicks logged.`
}

export default function RecruitingProfile() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [plan, setPlan] = useState<string | null>(null)
  const [profile, setProfile] = useState<any>(null)
  const [stats, setStats] = useState<RecruitStats | null>(null)
  const [copied, setCopied] = useState(false)
  const [copiedReel, setCopiedReel] = useState(false)

  // Weekly reel state
  const [allKicks, setAllKicks] = useState<any[]>([])
  const [weekStart] = useState<Date>(() => getWeekStart(new Date()))
  const [weeklySelection, setWeeklySelection] = useState<any[]>([])
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set())
  const [finalized, setFinalized] = useState(false)
  const [finalizing, setFinalizing] = useState(false)
  const [savedReels, setSavedReels] = useState<any[]>([])
  const [currentClipIndex, setCurrentClipIndex] = useState(0)
  const reelVideoRef = useRef<HTMLVideoElement>(null)

  const sb = createClient()

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)

      const [{ data: prof }, { data: kicks, error: kicksError }, { data: reels }] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
        sb.from('kicks').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('reels').select('*').eq('user_id', uid).order('week_start', { ascending: false }).limit(10),
      ])
      if (kicksError) console.error('[recruiting-profile] kicks query error:', kicksError)

      if (!prof) { router.push('/onboarding'); return }
      setPlan(prof.plan || 'free')
      setProfile(prof)

      if (!PRO_PLANS.includes(prof.plan)) return

      const ks = kicks || []
      setAllKicks(ks)
      const ovr = calcOVR(ks)
      const tier = getTier(ovr)

      const fgKicks = ks.filter((k: any) => k.kick_type === 'Field goal')
      const koKicks = ks.filter((k: any) => k.kick_type === 'Kickoff')
      const puntKicks = ks.filter((k: any) => k.kick_type === 'Punt')

      // Optional details: only distances the kicker entered. They are shown to coaches, never scored.
      const bestFG = bestDistance(fgKicks)
      const bestKO = bestDistance(koKicks)
      const bestPunt = bestDistance(puntKicks)
      const koWithHang = koKicks.filter((k: any) => k.hang_time)
      const puntWithHang = puntKicks.filter((k: any) => k.hang_time)
      const avgKOHang = koWithHang.length ? Math.round(koWithHang.reduce((s: number, k: any) => s + parseFloat(k.hang_time), 0) / koWithHang.length * 10) / 10 : null
      const avgPuntHang = puntWithHang.length ? Math.round(puntWithHang.reduce((s: number, k: any) => s + parseFloat(k.hang_time), 0) / puntWithHang.length * 10) / 10 : null
      const avgTech = avgScore(ks, 0)
      const typeCounts: Record<string, number> = {}
      ks.forEach((k: any) => { typeCounts[k.kick_type] = (typeCounts[k.kick_type] || 0) + 1 })
      const dominantType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Field goal'
      const position = dominantType === 'Punt' ? 'Punter' : 'Kicker'
      const half = Math.floor(ks.length / 2)
      const firstHalf = ks.slice(half); const recentHalf = ks.slice(0, half || 1)
      const firstAvg = avgScore(firstHalf, null)
      const recentAvg = avgScore(recentHalf, null)
      const trend = firstAvg && recentAvg ? (recentAvg > firstAvg + 3 ? 'improving' : recentAvg < firstAvg - 3 ? 'declining' : 'consistent') : null

      setStats({ ovr, tier, kickCount: ks.length, avgTech, bestFG, bestKO, bestPunt, avgKOHang, avgPuntHang, position, trend, firstAvg, recentAvg })

      const ws = getWeekStart(new Date())
      const thisWeekKicks = getWeekKicks(ks, ws)
      setWeeklySelection(autoSelectWeeklyReel(thisWeekKicks))

      const thisWeekReel = (reels || []).find((r: any) => new Date(r.week_start).getTime() === ws.getTime())
      if (thisWeekReel?.finalized) setFinalized(true)
      setSavedReels(reels || [])
    })
  }, [])

  async function copyLink() {
    if (!userId) return
    const url = `${window.location.origin}/r/${userId}`
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch {}
  }

  async function copyReelLink() {
    if (!userId) return
    const url = `${window.location.origin}/r/${userId}?reel=1`
    try { await navigator.clipboard.writeText(url); setCopiedReel(true); setTimeout(() => setCopiedReel(false), 2000) } catch {}
  }

  function removeFromReel(id: string) {
    setRemovedIds(prev => { const s = new Set(Array.from(prev)); s.add(id); return s })
    setCurrentClipIndex(0)
  }

  async function finalizeReel() {
    if (!userId || finalizing) return
    setFinalizing(true)
    const activeClips = weeklySelection.filter(k => !removedIds.has(k.id))
    const ws = weekStart.toISOString().split('T')[0]
    await sb.from('reels').upsert({ user_id: userId, week_start: ws, kick_ids: activeClips.map(k => k.id), finalized: true, updated_at: new Date().toISOString() }, { onConflict: 'user_id,week_start' })
    setFinalized(true); setFinalizing(false)
  }

  if (!plan) {
    return (
      <div className="app"><AppShell plan="free"><div className="loading-center"><div className="spinner" /></div></AppShell></div>
    )
  }

  if (!PRO_PLANS.includes(plan)) {
    return (
      <div className="app">
        <AppShell plan={plan}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px 80px', gap: 24, textAlign: 'center' }}>
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 8 }}>Recruiting Profile</div>
              <div style={{ fontSize: 14, color: 'var(--sage)', lineHeight: 1.65 }}>
                Your shareable recruiting card and weekly highlight reel — available on the Pro plan.
              </div>
            </div>
            <div style={{ width: '100%', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--gold-border)', borderRadius: 'var(--r-lg)', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {['Shareable recruiting card with public URL', 'AI-generated recruiting bio', 'Weekly Highlight Reel builder', 'Shareable reel link for coaches'].map(f => (
                <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, color: 'var(--text)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  {f}
                </div>
              ))}
            </div>
            <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ maxWidth: 320 }}>
              Upgrade to Pro
            </button>
          </div>
        </AppShell>
      </div>
    )
  }

  const recruitingUrl = typeof window !== 'undefined' ? `${window.location.origin}/r/${userId}` : ''
  const activeReelKicks = weeklySelection.filter(k => !removedIds.has(k.id))

  return (
    <div className="app">
      <AppShell plan={plan}>
        <div className="scroll-body" style={{ paddingBottom: 40 }}>

          {/* Header */}
          <div style={{ padding: '24px 20px 20px' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05 }}>Recruiting Profile</div>
          </div>

          {/* ── RECRUITING CARD ── */}
          {stats && (
            <div style={{ padding: '0 20px 32px' }}>
              <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1.5px solid var(--gold-border)', borderRadius: 'var(--r-xl)', overflow: 'hidden', marginBottom: 16, boxShadow: '0 0 30px rgba(212,160,23,0.08)' }}>
                {/* Card header */}
                <div style={{ background: 'linear-gradient(135deg, rgba(212,160,23,0.10) 0%, rgba(212,160,23,0.02) 100%)', borderBottom: '1px solid var(--gold-border)', padding: '20px 20px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05 }}>{profile?.name || 'Kicker'}</div>
                      <div style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>
                        {stats.position}{profile?.age ? ` · Age ${profile.age}` : ''}{profile?.state ? ` · ${profile.state}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                      <ScoreRing value={stats.ovr} size={88} />
                      <Badge style={{ marginTop: 0, fontSize: 13 }}>{stats.tier}</Badge>
                    </div>
                  </div>
                  <div style={{ marginTop: 10 }}><TrendBadge trend={stats.trend} /></div>
                </div>

                {/* AI Bio */}
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 6 }}>Recruiting Bio</div>
                  <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>{generateBio(profile, stats)}</p>
                </div>

                {/* Stats */}
                <div style={{ padding: '16px 20px' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 10 }}>Measurables</div>
                  {stats.bestFG !== null && <StatRow label="Best Field Goal" value={`${stats.bestFG} yd`} />}
                  {stats.bestKO !== null && (
                    <><StatRow label="Best Kickoff" value={`${stats.bestKO} yd`} />{stats.avgKOHang !== null && <StatRow label="Avg KO Hang Time" value={`${stats.avgKOHang}s`} />}</>
                  )}
                  {stats.bestPunt !== null && (
                    <><StatRow label="Best Punt" value={`${stats.bestPunt} yd`} />{stats.avgPuntHang !== null && <StatRow label="Avg Punt Hang Time" value={`${stats.avgPuntHang}s`} />}</>
                  )}
                  <StatRow label="Technique Score" value={`${stats.avgTech}/100`} />
                  <StatRow label="Total Kicks Logged" value={stats.kickCount} />
                </div>

                {/* ProForm AI Lab badge */}
                <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Logo href={null} size={16} />
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>· AI Kicking Analytics</span>
                </div>
              </div>

              {/* Share */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button onClick={copyLink} className="btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 14 }}>
                  {copied ? (
                    <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>Link Copied!</>
                  ) : (
                    <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Copy Recruiting Link</>
                  )}
                </button>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center', wordBreak: 'break-all' }}>{recruitingUrl}</div>
              </div>
            </div>
          )}

          {/* ── WEEKLY HIGHLIGHT REEL ── */}
          <div style={{ padding: '0 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 6 }}>Weekly Reel</div>

            {/* Week label */}
            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 900, color: 'var(--text)' }}>{formatWeekLabel(weekStart)}</div>
              {finalized && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#4ADE80', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)', borderRadius: 'var(--r-full)', padding: '4px 10px' }}>Finalized</span>
              )}
            </div>

            {activeReelKicks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', marginBottom: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--border-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                </div>
                {getWeekKicks(allKicks, weekStart).length > 0 ? (
                  <>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>No video recorded this week</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.6 }}>You logged kicks this week but no video was recorded.<br />Record video during analysis to include clips in your reel.</div>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>No kicks logged this week</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.6 }}>Get out and train! Log kicks with video to build your weekly reel.</div>
                  </>
                )}
                <button onClick={() => router.push('/analyze')} className="btn-primary" style={{ margin: '16px auto 0', maxWidth: 200, fontSize: 13 }}>Analyze a Kick</button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Video player */}
                <div style={{ background: '#000', borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '1px solid var(--border-strong)' }}>
                  {activeReelKicks[currentClipIndex]?.video_url ? (
                    <video ref={reelVideoRef} key={activeReelKicks[currentClipIndex]?.id} src={activeReelKicks[currentClipIndex]?.video_url} controls autoPlay playsInline onEnded={() => setCurrentClipIndex(i => Math.min(i + 1, activeReelKicks.length - 1))} style={{ width: '100%', display: 'block', maxHeight: '56vw', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ width: '100%', maxHeight: '56vw', minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>No video available for this kick</div>
                  )}
                  <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <span style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{activeReelKicks[currentClipIndex]?.kick_type}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-tertiary)', marginLeft: 8 }}>Form {activeReelKicks[currentClipIndex]?.score ?? '—'}{kickResultTag(activeReelKicks[currentClipIndex]) ? ` · ${kickResultTag(activeReelKicks[currentClipIndex])}` : ''}</span>
                    </div>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-secondary)' }}>{currentClipIndex + 1} / {activeReelKicks.length}</span>
                  </div>
                </div>

                {/* Clip list */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5 }}>Auto-Selected · {activeReelKicks.length} clips · tap to remove</div>
                  {activeReelKicks.map((clip, i) => (
                    <div key={clip.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: i === currentClipIndex ? 'var(--primary-subtle)' : 'var(--surface-1)', border: `1px solid ${i === currentClipIndex ? 'var(--primary-border)' : 'var(--border)'}`, borderRadius: 'var(--r-md)' }}>
                      <button onClick={() => { setCurrentClipIndex(i); setTimeout(() => reelVideoRef.current?.play(), 50) }} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)', padding: 0 }}>
                        <div style={{ width: 24, height: 24, borderRadius: '50%', background: i === currentClipIndex ? 'var(--primary-strong)' : 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {i === currentClipIndex ? <svg width="8" height="8" viewBox="0 0 10 10" fill="#fff"><polygon points="3,1 9,5 3,9"/></svg> : <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, color: 'var(--sage)' }}>{i + 1}</span>}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 15, fontWeight: 700, color: i === currentClipIndex ? 'var(--primary-alt)' : 'var(--text)' }}>{clip.kick_type}</div>
                          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Form {clip.score ?? '—'}{kickResultTag(clip) ? ` · ${kickResultTag(clip)}` : ''}</div>
                        </div>
                      </button>
                      {!finalized && (
                        <button onClick={() => removeFromReel(clip.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#F87171', padding: 4, display: 'flex' }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Actions */}
                {!finalized ? (
                  <button onClick={finalizeReel} disabled={finalizing || activeReelKicks.length === 0} className="btn-primary" style={{ fontSize: 14 }}>
                    {finalizing ? 'Finalizing...' : `Finalize Reel (${activeReelKicks.length} clips)`}
                  </button>
                ) : (
                  <button onClick={copyReelLink} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '13px', background: copiedReel ? '#4ADE80' : 'var(--surface-1)', border: `1px solid ${copiedReel ? '#4ADE80' : 'var(--border)'}`, borderRadius: 'var(--r-md)', fontSize: 14, fontWeight: 700, color: copiedReel ? '#fff' : 'var(--text)', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>
                    {copiedReel ? 'Link Copied!' : 'Copy Reel Link'}
                  </button>
                )}
              </div>
            )}

            {/* Previous weeks */}
            {savedReels.filter((r: any) => r.finalized).length > 0 && (
              <div style={{ marginTop: 28 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 12 }}>Previous Weeks</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {savedReels.filter((r: any) => r.finalized && r.kick_ids?.length > 0).map((reel: any) => {
                    const ws = new Date(reel.week_start + 'T00:00:00')
                    const reelKicks = allKicks.filter(k => (reel.kick_ids as string[]).includes(k.id))
                    return (
                      <div key={reel.id} style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', padding: '14px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{formatWeekLabel(ws)}</div>
                            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{reelKicks.length} clips</div>
                          </div>
                          <span style={{ fontSize: 10, fontWeight: 700, color: '#4ADE80', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.25)', borderRadius: 'var(--r-full)', padding: '3px 8px' }}>Saved</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

        </div>
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
