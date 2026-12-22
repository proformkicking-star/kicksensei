'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { calcOVR, getTier, avgScore } from '@/lib/kicker'
import AppShell from '@/components/AppShell'
import GoalpostOVR from '@/components/GoalpostOVR'

const CURRENT_APP_VERSION = '2.0'

function computeStreak(dates: string[]): number {
  if (!dates.length) return 0
  const unique = Array.from(new Set(dates.map(d => new Date(d).toDateString())))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
  const today = new Date().toDateString()
  const yesterday = new Date(Date.now() - 86400000).toDateString()
  if (unique[0] !== today && unique[0] !== yesterday) return 0
  let streak = 1
  for (let i = 1; i < unique.length; i++) {
    const diff = Math.round((new Date(unique[i - 1]).getTime() - new Date(unique[i]).getTime()) / 86400000)
    if (diff === 1) streak++
    else break
  }
  return streak
}

export default function Home() {
  const router = useRouter()
  const [profile, setProfile] = useState<any>(null)
  const [kicks, setKicks] = useState<any[]>([])
  const [streak, setStreak] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showTrainingBanner, setShowTrainingBanner] = useState(false)
  const sb = createClient()

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id

      const [{ data: profRaw }, { data: ks }, { data: allDates }] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
        sb.from('kicks').select('*').eq('user_id', uid).eq('season', 2).order('created_at', { ascending: false }).limit(10),
        sb.from('kicks').select('created_at').eq('user_id', uid).order('created_at', { ascending: false }),
      ])
      setStreak(computeStreak((allDates || []).map((r: any) => r.created_at)))

      if (!profRaw) { router.push('/onboarding'); return }
      // Any existing profile row means the user has been through onboarding at some point
      let prof: any = profRaw
      if (!prof.onboarding_complete) {
        await sb.from('profiles').update({ onboarding_complete: true }).eq('id', uid)
        prof = { ...prof, onboarding_complete: true }
      }

      if (prof.app_version_seen !== CURRENT_APP_VERSION) {
        router.push('/version-checkin'); return
      }

      if (prof.color_scheme) {
        localStorage.setItem('ks-scheme', prof.color_scheme)
        document.documentElement.setAttribute('data-scheme', prof.color_scheme)
      }

      setProfile(prof)
      setKicks(ks || [])

      // Show training plan locked banner for free users who've set their goals
      const isFree = !prof.plan || prof.plan === 'free'
      if (isFree && prof.goal_improve) {
        setShowTrainingBanner(true)
      }

      setLoading(false)
    })
  }, [])

  if (loading) {
    return (
      <div className="app">
        <div className="top-bar">
          <span className="logo">Kick<span>Sensei</span></span>
        </div>
        <div className="loading-center">
          <div className="spinner" />
        </div>
      </div>
    )
  }

  const ovr = calcOVR(kicks)
  const tier = getTier(ovr)
  const longest = kicks.length ? Math.max(...kicks.map(k => k.distance)) : 0
  const avgTech = avgScore(kicks, 0)
  const recentKicks = kicks.slice(0, 3)

  // Find current weakness from recent analyses
  const weakness = (() => {
    for (const k of kicks.slice(0, 5)) {
      if (k.analysis?.topFix && !(k.analysis.version >= 2 && !k.analysis.topFixKey)) return k.analysis.topFix
    }
    return null
  })()

  const displayName = profile?.name?.split(' ')[0] || 'Kicker'
  const plan = profile?.plan || 'free'

  return (
    <div className="app">
      <AppShell plan={plan} activeTab="home">
        <div className="scroll-body" style={{ paddingBottom: 0 }}>

          {/* Training plan locked banner */}
          {showTrainingBanner && (
            <div
              onClick={() => router.push('/pricing')}
              style={{
                margin: '12px 20px 0',
                background: 'rgba(212,175,55,0.06)',
                border: '1px solid rgba(212,175,55,0.2)',
                borderRadius: 'var(--r-md)',
                padding: '12px 16px',
                display: 'flex', alignItems: 'center', gap: 12,
                cursor: 'pointer',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)' }}>Training plan locked</div>
                <div style={{ fontSize: 11, color: 'var(--sage)', marginTop: 1 }}>Upgrade to Pro to unlock your personalized plan</div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6"/>
              </svg>
            </div>
          )}

          {/* OVR Hero */}
          <div style={{
            padding: '32px 20px 28px',
            background: 'linear-gradient(160deg, rgba(61,220,255,0.04) 0%, var(--bg) 70%)',
            borderBottom: '1px solid var(--border)',
          }}>
            <div style={{ marginBottom: 6 }}>
              <div style={{ fontSize: 13, color: 'var(--sage)', fontWeight: 500 }}>Welcome back,</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700, color: 'var(--text)', letterSpacing: 0.5, lineHeight: 1.15 }}>
                {displayName}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 24 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1 }}>Overall Rating</div>
                <div style={{ marginTop: 8 }}>
                  <GoalpostOVR ovr={ovr} tier={tier} size="lg" />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-end' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>
                    {longest ? `${longest}` : '—'}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--sage)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 }}>
                    {longest ? 'yd best' : 'no kicks'}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>
                    {kicks.length}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--sage)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 }}>
                    sessions
                  </div>
                </div>
                {avgTech > 0 && (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>
                      {avgTech}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--sage)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 }}>
                      tech avg
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Streak bar */}
          {streak > 0 && (
            <div style={{ margin: '0 20px', marginTop: -8, marginBottom: 0 }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: streak >= 7 ? 'rgba(251,191,36,0.1)' : 'rgba(251,191,36,0.06)',
                border: `1px solid ${streak >= 7 ? 'rgba(251,191,36,0.35)' : 'rgba(251,191,36,0.18)'}`,
                borderRadius: 'var(--r-full)', padding: '7px 14px',
              }}>
                <span style={{ fontSize: 16 }}>🔥</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#FBBF24' }}>
                  {streak}-day streak
                </span>
                {streak >= 7 && (
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'rgba(251,191,36,0.7)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    · On fire
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Continue Training */}
          {weakness && (
            <div style={{ padding: '24px 20px 0' }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 12 }}>
                Continue Training
              </div>
              <div style={{
                background: 'var(--surface-1)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--r-lg)',
                padding: '20px',
              }}>
                <div style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>
                  Current focus
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: 'var(--text)', letterSpacing: 0.3, marginBottom: 10 }}>
                  {weakness}
                </div>
                <div style={{ fontSize: 13, color: 'var(--sage)', marginBottom: 16, lineHeight: 1.5 }}>
                  Your recent kicks show this as your top opportunity for improvement. Log a kick to track your progress.
                </div>
                <button
                  className="btn-primary"
                  onClick={() => router.push('/analyze')}
                  style={{ fontSize: 14 }}
                >
                  Work on it
                </button>
              </div>
            </div>
          )}

          {/* Recent Activity */}
          {recentKicks.length > 0 ? (
            <div style={{ padding: '24px 0 0' }}>
              <div style={{ padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1.2 }}>
                  Recent Activity
                </div>
                <button
                  onClick={() => router.push('/kicks')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: 'var(--primary)', fontWeight: 700 }}
                >
                  View all
                </button>
              </div>
              <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {recentKicks.map(k => {
                  const sc = k.score
                  const col = sc == null ? 'var(--text-tertiary)' : sc >= 80 ? 'var(--success)' : sc >= 65 ? 'var(--warning)' : 'var(--danger)'
                  return (
                    <div
                      key={k.id}
                      style={{
                        background: 'var(--surface-1)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--r-md)',
                        padding: '16px',
                        display: 'flex', alignItems: 'center', gap: 14,
                      }}
                    >
                      <div style={{
                        width: 40, height: 40, borderRadius: 10,
                        background: 'var(--surface-2)', border: '1px solid var(--border)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                        </svg>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
                          {k.kick_type}
                        </div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--sage)', marginTop: 2 }}>
                          {k.distance} yd · {new Date(k.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: col, lineHeight: 1 }}>
                          {k.score ?? '—'}
                        </div>
                        <div style={{ fontSize: 9, color: 'var(--sage)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>
                          score
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <div style={{ padding: '32px 20px', textAlign: 'center' }}>
              <div style={{ fontSize: 15, color: 'var(--sage)', marginBottom: 6 }}>No kicks logged yet.</div>
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>Tap "Analyze a Kick" to get started.</div>
            </div>
          )}

          <div style={{ height: 24 }} />
        </div>

        {/* FAB - always visible */}
        <button className="fab-analyze" onClick={() => router.push('/analyze')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="12" y1="18" x2="12" y2="12"/>
            <line x1="9" y1="15" x2="15" y2="15"/>
          </svg>
          Analyze a Kick
        </button>
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
