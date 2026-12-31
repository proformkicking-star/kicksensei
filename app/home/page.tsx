'use client'
import Glyph from '@/components/ui/Glyph'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import InviteNudge from '@/components/InviteNudge'
import { applyScheme } from '@/lib/colorScheme'
import { kickerStats, getTier, scoredKicks } from '@/lib/kicker'
import { getKickerAttributes, latestTopFixKey, loadKnowledgeAnswers } from '@/lib/attributeScores'
import type { KnowledgeAnswer } from '@/lib/knowledgeQuestions'
import KnowledgeCard from '@/components/KnowledgeCard'
import BadgeCelebration from '@/components/BadgeCelebration'
import { syncBadges, seedBadgesIfNeeded, type BadgeDef } from '@/lib/badges'
import AttributeBars from '@/components/AttributeBars'
import KickCard from '@/components/KickCard'
import { toggleFavoriteIn } from '@/lib/favorites'
import { backfillKickThumbnails } from '@/lib/thumbnail'
import ProfileHeader from '@/components/ProfileHeader'
import PlayerCard, { RatingLabel, cardFrame } from '@/components/PlayerCard'
import { computeEarnedBannerIds, getActiveBanner, loadCaptainFrame } from '@/lib/customization'
import AppShell from '@/components/AppShell'
import ScoreInfo, { InfoDot } from '@/components/ScoreInfo'
import { KID } from '@/lib/scoreExplanations'
import { StatCard, SectionHeading, Logo, CheckCircleIcon, PulseIcon, BookmarkIcon, ClockIcon, ChevronRightIcon } from '@/components/ui'
import { savedTopFix } from '@/lib/breakdown'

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
  // Every kick, newest first: OVR and the stat cards use them all (same as Profile and Progress).
  const [kicks, setKicks] = useState<any[]>([])
  const [recentFrames, setRecentFrames] = useState<Record<string, any[]>>({})
  const [knowledgeAnswers, setKnowledgeAnswers] = useState<KnowledgeAnswer[] | null>(null)
  // Links from other pages (/home#knowledge-check): scroll once the card has loaded.
  useEffect(() => {
    if (knowledgeAnswers && window.location.hash === '#knowledge-check')
      setTimeout(() => document.getElementById('knowledge-check')?.scrollIntoView({ block: 'start' }), 100)
  }, [knowledgeAnswers !== null]) // eslint-disable-line react-hooks/exhaustive-deps
  const [streak, setStreak] = useState(0)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [newBadges, setNewBadges] = useState<BadgeDef[]>([])
  const [captain, setCaptain] = useState(false)
  // Knowledge badges: checked after each new Knowledge Check answer (not on the first load).
  const answersSeen = useRef<number | null>(null)
  const [showTrainingBanner, setShowTrainingBanner] = useState(false)
  const sb = createClient()

  useEffect(() => {
    if (!knowledgeAnswers || !userId) return
    const n = knowledgeAnswers.length
    if (answersSeen.current === null || n <= answersSeen.current) { answersSeen.current = n; return }
    answersSeen.current = n
    const t = setTimeout(() => { syncBadges(sb, userId, knowledgeAnswers).then(f => { if (f.length) setNewBadges(f) }).catch(() => {}) }, 1200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knowledgeAnswers, userId])


  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)
      seedBadgesIfNeeded(sb, uid)
      loadCaptainFrame(sb, uid).then(setCaptain)
      setEmail(data.session.user.email || '')

      const [{ data: profRaw }, { data: ks }] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
        sb.from('kicks').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      ])
      setStreak(computeStreak((ks || []).map((r: any) => r.created_at)))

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

      applyScheme(prof.color_scheme)

      setProfile(prof)
      setKicks(ks || [])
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

  // Stat cards: form scores only.
  const stats = kickerStats(kicks)
  const ovr = stats.ovr
  const tier = getTier(ovr, scoredKicks(kicks).length > 0)
  const attrs = knowledgeAnswers ? getKickerAttributes(kicks, knowledgeAnswers) : null
  const topFixKey = latestTopFixKey(kicks)
  const recentKicks = kicks.slice(0, 3)
  const subLine = ['Kicker', profile?.age ? `Age ${profile.age}` : null, profile?.state || null].filter(Boolean).join(' · ')

  // Find current weakness from recent analyses
  const weakness = (() => {
    for (const k of kicks.slice(0, 5)) {
      if (k.analysis?.topFix && !(k.analysis.version >= 2 && !k.analysis.topFixKey)) { const t = savedTopFix(k.analysis).title; if (t) return t }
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
          <div style={{ padding: '28px 20px 12px' }}>
            <PlayerCard frame={cardFrame(tier, getActiveBanner(profile?.featured_banner ?? null, computeEarnedBannerIds({ ovr, captain })))} level={tier} attrs={attrs} accent={profile?.card_accent}>
              <ProfileHeader avatarUrl={profile?.avatar_url} fullName={profile?.name} fallbackName={email.split('@')[0] || 'Kicker'} ovr={ovr} subLine={subLine}
                label={<ScoreInfo info={KID.level} style={{ gap: 6 }}><span className="tier-badge">{tier}</span></ScoreInfo>} ringLabel={<RatingLabel />} />
            </PlayerCard>
          </div>

          {/* Streak bar */}
          {streak > 0 && (
            <div style={{ margin: '4px 20px 0' }}>
              <ScoreInfo info={KID.streak} dot={false} style={{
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
                <InfoDot />
              </ScoreInfo>
            </div>
          )}

          {/* Continue Training */}
          {weakness && (
            <div style={{ padding: '20px 20px 0' }}>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.5 }}>
                <span className="pf-label" style={{ color: 'var(--primary-alt)', marginRight: 8 }}>Current focus</span>
                <span style={{ color: 'var(--text)', fontWeight: 600 }}>{weakness}</span>
              </div>
              {/* Secondary: the gold "Analyze a Kick" bar is the page's one main button */}
              <button className="btn-outline" onClick={() => router.push('/analyze')}
                style={{ width: 'auto', minHeight: 0, padding: '8px 16px', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ClockIcon size={16} /> Work on it
              </button>
            </div>
          )}

          {/* Stat cards */}
          <div className="stat-grid" style={{ padding: '20px 20px 0' }}>
            <StatCard icon={<CheckCircleIcon />} label="Best" value={stats.best ?? '—'} unit="form score" info={KID.best} />
            <StatCard icon={<PulseIcon />} label="Average" value={stats.average ?? '—'} unit="form score" info={KID.average} />
            <StatCard icon={<BookmarkIcon />} label="Analyzed" value={stats.analyzed} unit="kicks" info={KID.analyzed} />
          </div>

          {/* Kicker attributes, then the Knowledge Check that raises Knowledge */}
          <div style={{ padding: '28px 20px 0' }}>
            <SectionHeading style={{ marginBottom: 0, marginTop: 0 }}>Kicker Attributes</SectionHeading>
            <AttributeBars attrs={attrs} home={{ hasFocus: !!weakness, onKnowledgeTap: () => document.getElementById('knowledge-check')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} />
            {knowledgeAnswers && <div style={{ height: 28 }} />}
            <div id="knowledge-check" style={{ scrollMarginTop: 80 }}>
            <KnowledgeCard sb={sb} userId={userId} answers={knowledgeAnswers} topFixKey={topFixKey}
              onAnswersChange={fn => setKnowledgeAnswers(prev => fn(prev ?? []))} />
            </div>
          </div>

          {/* Invite a teammate: slim nudge (hidden when both rewards are earned, dismissed, or not loaded) */}
          <InviteNudge sb={sb} />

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
                  <KickCard key={k.id} kick={k} frames={recentFrames[k.id]} compact onClick={() => router.push(`/kicks?kick=${k.id}`)}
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
      {newBadges.length > 0 && <BadgeCelebration badges={newBadges} goat={false} onDismiss={() => setNewBadges([])} />}
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
