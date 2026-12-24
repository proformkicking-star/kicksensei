'use client'
import Glyph from '@/components/ui/Glyph'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { calcOVR, getTier, avgScore, bestScore } from '@/lib/kicker'
import { getKickerAttributes, latestTopFixKey, loadKnowledgeAnswers } from '@/lib/attributeScores'
import type { KnowledgeAnswer } from '@/lib/knowledgeQuestions'
import KnowledgeCard from '@/components/KnowledgeCard'
import AttributeBars from '@/components/AttributeBars'
import KickCard from '@/components/KickCard'
import { toggleFavoriteIn } from '@/lib/favorites'
import { backfillKickThumbnails } from '@/lib/thumbnail'
import ProfileHeader from '@/components/ProfileHeader'
import AppShell from '@/components/AppShell'
import { StatCard, SectionHeading, PrimaryButton, BottomCTA, Logo, CheckCircleIcon, PulseIcon, BookmarkIcon, ClockIcon, ChevronRightIcon } from '@/components/ui'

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
  // Form scores of every kick this season, for the stat cards.
  const [seasonKicks, setSeasonKicks] = useState<any[]>([])
  const [recentFrames, setRecentFrames] = useState<Record<string, any[]>>({})
  // Kicker Attributes: recent kicks plus chat questions and result views.
  const [attrKicks, setAttrKicks] = useState<any[] | null>(null)
  const [knowledgeAnswers, setKnowledgeAnswers] = useState<KnowledgeAnswer[] | null>(null)
  const [streak, setStreak] = useState(0)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [showTrainingBanner, setShowTrainingBanner] = useState(false)
  const sb = createClient()

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)
      setEmail(data.session.user.email || '')

      const [{ data: profRaw }, { data: ks }, { data: allDates }, { data: season }] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
        sb.from('kicks').select('*').eq('user_id', uid).eq('season', 2).order('created_at', { ascending: false }).limit(10),
        sb.from('kicks').select('created_at').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('kicks').select('score').eq('user_id', uid).eq('season', 2),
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
      setSeasonKicks(season || [])
      // Recent Activity cards: the same frames and thumbnail backfill as My Kicks.
      const recent3 = (ks || []).slice(0, 3)
      if (recent3.length) {
        Promise.resolve(sb.from('kick_frame_analyses').select('kick_id, phase_name, timestamp_sec, thumbnail_data_url').in('kick_id', recent3.map((k: any) => k.id)))
          .then(({ data: fr }: any) => {
            const map: Record<string, any[]> = {}
            for (const f of fr || []) (map[f.kick_id] ||= []).push(f)
            setRecentFrames(map)
            return backfillKickThumbnails(sb, uid, recent3, map, (kickId, url) => {
              setKicks(prev => prev.map(k => k.id === kickId ? { ...k, thumbnail_url: url } : k))
            })
          })
          .catch((err: any) => console.error('[thumbnail] recent activity:', err))
      }
      loadKnowledgeAnswers(sb, uid).then(setKnowledgeAnswers)
      Promise.resolve(sb.from('kicks').select('kick_type, score, created_at, analysis').eq('user_id', uid).order('created_at', { ascending: false }).limit(200))
        .then(({ data: recent }: any) => setAttrKicks(recent || []))
        .catch((err: any) => console.error('[attributes] load failed:', err))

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
  // Stat cards: form scores only. Distance and made/missed never count.
  const bestForm = bestScore(seasonKicks)
  const avgForm = avgScore(seasonKicks, null)
  const attrs = attrKicks && knowledgeAnswers ? getKickerAttributes(attrKicks, knowledgeAnswers) : null
  const topFixKey = attrKicks ? latestTopFixKey(attrKicks) : null
  const recentKicks = kicks.slice(0, 3)
  const subLine = ['Kicker', profile?.age ? `Age ${profile.age}` : null, profile?.state || null].filter(Boolean).join(' · ')

  // Find current weakness from recent analyses
  const weakness = (() => {
    for (const k of kicks.slice(0, 5)) {
      if (k.analysis?.topFix && !(k.analysis.version >= 2 && !k.analysis.topFixKey)) return k.analysis.topFix
    }
    return null
  })()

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

          {/* Hero: the same header as the profile page */}
          <div style={{ padding: '28px 20px 0' }}>
            <ProfileHeader avatarUrl={profile?.avatar_url} fullName={profile?.name} fallbackName={email.split('@')[0] || 'Kicker'} ovr={ovr} subLine={subLine}
              label={<div className="tier-badge">{tier}</div>} />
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
            <StatCard icon={<CheckCircleIcon />} label="Best" value={bestForm ?? '—'} unit="form score" />
            <StatCard icon={<PulseIcon />} label="Average" value={avgForm ?? '—'} unit="form score" />
            <StatCard icon={<BookmarkIcon />} label="Analyzed" value={seasonKicks.length} unit="kicks" />
          </div>

          {/* Kicker attributes */}
          <div style={{ padding: '28px 20px 0' }}>
            <KnowledgeCard sb={sb} userId={userId} answers={knowledgeAnswers} topFixKey={topFixKey}
              onAnswersChange={fn => setKnowledgeAnswers(prev => fn(prev ?? []))} />
            <SectionHeading style={{ marginBottom: 0, marginTop: knowledgeAnswers ? 28 : 0 }}>Kicker Attributes</SectionHeading>
            <AttributeBars attrs={attrs} />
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
              {/* Same kick cards as My Kicks, three across */}
              <div style={{ padding: '0 20px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {recentKicks.map(k => (
                  <KickCard key={k.id} kick={k} frames={recentFrames[k.id]} compact onClick={() => router.push('/kicks')}
                    onToggleFavorite={() => toggleFavoriteIn(sb, userId, k, setKicks)} />
                ))}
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
