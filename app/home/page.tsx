'use client'
import Glyph from '@/components/ui/Glyph'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { calcOVR, getTier, avgScore, getAttributes } from '@/lib/kicker'
import AppShell from '@/components/AppShell'
import { Avatar, Badge, ScoreRing, StatCard, ProgressBar, SectionHeading, PrimaryButton, BottomCTA, Logo, CheckCircleIcon, PulseIcon, BookmarkIcon, ClockIcon, ChevronRightIcon } from '@/components/ui'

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
          <Logo />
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
  const attrs = getAttributes(kicks)
  const subLine = ['Kicker', profile?.age ? `Age ${profile.age}` : null, profile?.state || null].filter(Boolean).join(' · ')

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
                background: 'var(--gold-subtle)',
                border: '1px solid var(--gold-border)',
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
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--gold-bright)' }}>Training plan locked</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 1 }}>Upgrade to Pro to unlock your personalized plan</div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6"/>
              </svg>
            </div>
          )}

          {/* Hero: avatar, name, tier badge, details, OVR ring */}
          <div style={{ padding: '28px 20px 8px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <Avatar src={profile?.avatar_url} size={84} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="pf-title" style={{ fontSize: 32, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {displayName}
              </div>
              <Badge>{tier}</Badge>
              <div style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 8 }}>{subLine}</div>
            </div>
            <ScoreRing value={ovr} size={98} />
          </div>

          {/* Streak bar */}
          {streak > 0 && (
            <div style={{ margin: '4px 20px 0' }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: streak >= 7 ? 'rgba(251,191,36,0.1)' : 'rgba(251,191,36,0.06)',
                border: `1px solid ${streak >= 7 ? 'rgba(251,191,36,0.35)' : 'rgba(251,191,36,0.18)'}`,
                borderRadius: 'var(--r-full)', padding: '7px 14px',
              }}>
                <Glyph name="flame" size={16} style={{ color: 'var(--gold-bright)' }} />
                <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--gold-bright)' }}>
                  {streak}-day streak
                </span>
                {streak >= 7 && (
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 1.5 }}>
                    · On fire
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Continue Training */}
          {weakness && (
            <div style={{ padding: '20px 20px 0' }}>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.5 }}>
                <span className="pf-label" style={{ color: 'var(--primary-alt)', marginRight: 8 }}>Current focus</span>
                <span style={{ color: 'var(--text)', fontWeight: 600 }}>{weakness}</span>
              </div>
              <PrimaryButton icon={<ClockIcon />} onClick={() => router.push('/analyze')}>
                Work on it
              </PrimaryButton>
            </div>
          )}

          {/* Stat cards */}
          <div className="stat-grid" style={{ padding: '20px 20px 0' }}>
            <StatCard icon={<CheckCircleIcon />} label="Longest" value={longest || '—'} unit={longest ? 'yards' : 'no kicks'} />
            <StatCard icon={<BookmarkIcon />} label="Sessions" value={kicks.length} unit="total kicks" />
            <StatCard icon={<PulseIcon />} label="Tech Avg" value={avgTech > 0 ? avgTech : '—'} unit="score avg" />
          </div>

          {/* Kicker attributes */}
          <div style={{ padding: '28px 20px 0' }}>
            <SectionHeading style={{ marginBottom: 0 }}>Kicker Attributes</SectionHeading>
            <ProgressBar label="Accuracy" value={attrs.accuracy} />
            <ProgressBar label="Consistency" value={attrs.consistency} />
            <ProgressBar label="Technique" value={attrs.technique} />
          </div>

          {/* Recent Activity */}
          {recentKicks.length > 0 ? (
            <div style={{ padding: '28px 0 0' }}>
              <SectionHeading style={{ padding: '0 20px' }} action={
                <button
                  onClick={() => router.push('/kicks')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: 'var(--primary-alt)', fontWeight: 700, letterSpacing: 0, textTransform: 'none', fontFamily: 'var(--font-body)', display: 'inline-flex', alignItems: 'center', gap: 2 }}
                >
                  View all <ChevronRightIcon size={14} />
                </button>
              }>Recent Activity</SectionHeading>
              <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {recentKicks.map(k => {
                  const sc = k.score
                  const col = sc == null ? 'var(--text-tertiary)' : sc >= 80 ? 'var(--success)' : sc >= 65 ? 'var(--warning)' : 'var(--danger)'
                  return (
                    <div
                      key={k.id}
                      style={{
                        background: 'rgba(15, 21, 27, 0.85)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 'var(--r-lg)',
                        padding: '14px 16px',
                        display: 'flex', alignItems: 'center', gap: 14,
                      }}
                    >
                      <div className="pf-icon-tile">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                        </svg>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                          {k.kick_type}
                        </div>
                        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {k.distance} yd · {new Date(k.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'var(--font-num)', fontSize: 30, fontWeight: 800, color: col, lineHeight: 1 }}>
                          {k.score ?? '—'}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.5, marginTop: 2 }}>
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
              <div style={{ fontSize: 17, color: 'var(--text)', marginBottom: 6 }}>No kicks logged yet.</div>
              <div style={{ fontSize: 15, color: 'var(--text-secondary)' }}>Tap "Analyze a Kick" to get started.</div>
            </div>
          )}

          <div style={{ height: 24 }} />
        </div>

        {/* Bottom CTA - always visible */}
        <BottomCTA onClick={() => router.push('/analyze')} />
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
