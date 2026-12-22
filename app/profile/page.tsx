'use client'
import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { calcOVR, getTier, getAttributes, avgScore } from '@/lib/kicker'
import { BADGE_DEFS, TOTAL_BADGE_COUNT, CATEGORY_COLORS, SECRET_BADGE_ID, computeEarnedBadgeIds } from '@/lib/badges'
import { computeEarnedBannerIds, computeEarnedTitleIds, getActiveBanner } from '@/lib/customization'
import BadgeIcon from '@/components/BadgeIcon'
import { FeaturedBadgeDot, FeaturedTitleLabel } from '@/components/FeaturedItems'
import CustomizeProfile from '@/components/CustomizeProfile'
import { ChangePasswordSection } from '@/components/auth/EmailPasswordForm'
import { AUTH_METHODS } from '@/lib/auth/config'
import {
  LegendParticles, LegendTag, EliteRotatingRings, EliteStatusBadge,
  EliteAuroraBanner, GoldShimmerName, TranscendentBanner, TranscendentOVRRing,
  HoloName, TranscendentBadgeComp, TranscendentLabel,
} from '@/components/EliteEffects'
import TranscendentReveal from '@/components/TranscendentReveal'
import { calcOVR as calcOVRFn } from '@/lib/kicker'
import AppShell from '@/components/AppShell'
import { PAID_PLANS } from '@/lib/plans'

const US_STATES = ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming']
const SCHEMES = [{ id:'green', color:'#1D9E75' },{ id:'blue', color:'#2563eb' },{ id:'purple', color:'#7c3aed' },{ id:'red', color:'#dc2626' },{ id:'orange', color:'#ea580c' }]

function ChevronRight() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>
}

export default function Profile() {
  const router = useRouter()
  const [paymentSuccess, setPaymentSuccess] = useState(false)
  const [newPlan, setNewPlan] = useState<string | null>(null)
  const [user, setUser] = useState<any>(null)
  const [kicks, setKicks] = useState<any[]>([])
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [state, setState] = useState('')
  // Body inputs for the technique checks (lateral plant target, left/right mirroring).
  const [legLength, setLegLength] = useState('')
  const [kickingFoot, setKickingFoot] = useState('')
  const [bodyMsg, setBodyMsg] = useState<string | null>(null)
  const [scheme, setScheme] = useState('green')
  const [saving, setSaving] = useState(false)
  const [activeField, setActiveField] = useState<string | null>(null)
  const [showDelete, setShowDelete] = useState(false)
  const [deleteText, setDeleteText] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState<string | null>(null)
  const [openingPortal, setOpeningPortal] = useState(false)
  const [leaderboardRank, setLeaderboardRank] = useState<number | null>(null)
  const [showTranscendReveal, setShowTranscendReveal] = useState(false)
  const [ovrRevealed, setOvrRevealed] = useState(false)
  const [featuredBadgeId, setFeaturedBadgeId] = useState<string | null>(null)
  const [featuredBanner, setFeaturedBanner] = useState<string | null>(null)
  const [featuredTitle, setFeaturedTitle] = useState<string | null>(null)
  const [showCustomize, setShowCustomize] = useState(false)
  const [isPublic, setIsPublic] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)
  const sb = createClient()

  const isPro = PAID_PLANS.includes(profile?.plan || 'free')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const isPaymentSuccess = params.get('success') === '1'
    setPaymentSuccess(isPaymentSuccess)
    setNewPlan(params.get('plan'))
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUser(data.session.user)
      const [{ data: ks }, { data: prof }] = await Promise.all([
        sb.from('kicks').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('profiles').select('*').eq('id', uid).maybeSingle()
      ])
      setKicks(ks || [])
      if (prof) {
        if (!prof.onboarding_complete && !prof.name) { router.push('/onboarding'); return }
        setProfile(prof)
        setName(prof.name || '')
        setAge(prof.age?.toString() || '')
        setState(prof.state || '')
        setLegLength(prof.leg_length_in != null ? String(prof.leg_length_in) : '')
        setKickingFoot(prof.kicking_foot || '')
        setScheme(prof.color_scheme || 'green')
        setAvatarUrl(prof.avatar_url || null)
        setFeaturedBadgeId(prof.featured_badge_id ?? null)
        setFeaturedBanner(prof.featured_banner ?? null)
        setFeaturedTitle(prof.featured_title ?? null)
        setIsPublic(prof.is_public !== false)
        document.documentElement.setAttribute('data-scheme', prof.color_scheme || 'green')
      }
      // OVR reveal animation — once per session
      const sessionKey = `ks-ovr-revealed-${uid}`
      if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, '1')
        setTimeout(() => setOvrRevealed(true), 400)
      } else {
        setOvrRevealed(true)
      }

      setLoading(false)
      // Auto-sync plan after payment — don't rely solely on webhook timing
      if (isPaymentSuccess) {
        fetch('/api/stripe/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: uid }) })
          .then(r => r.json())
          .then(d => { if (d.synced) setProfile((p: any) => p ? { ...p, plan: d.plan, analyses_limit: 999999 } : p) })
          .catch(() => {})
      }
    })
  }, [])

  async function upsert(extra: Record<string, any> = {}) {
    if (!user) return
    await sb.from('profiles').update({ name, age: age ? parseInt(age) : null, state: state || null, color_scheme: scheme, is_public: isPublic, ...extra }).eq('id', user.id)
  }

  // Saved on its own so a problem with these columns never blocks the other profile fields.
  async function saveBody(next: { leg?: string; foot?: string }) {
    if (!user) return
    const leg = next.leg ?? legLength
    const foot = next.foot ?? kickingFoot
    const legNum = leg.trim() === '' ? null : Number(leg)
    if (legNum !== null && (!isFinite(legNum) || legNum < 15 || legNum > 60)) { setBodyMsg('Enter your leg length in inches (15 to 60).'); return }
    setSaving(true); setBodyMsg(null)
    const { error } = await sb.from('profiles').update({ leg_length_in: legNum, kicking_foot: foot || null }).eq('id', user.id)
    setSaving(false)
    if (error) { setBodyMsg("Couldn't save. Try again."); return }
    setProfile((p: any) => ({ ...p, leg_length_in: legNum, kicking_foot: foot || null }))
    setActiveField(null)
  }

  async function saveField() {
    setSaving(true)
    await upsert()
    setProfile((p: any) => ({ ...p, name, age, state }))
    setSaving(false)
    setActiveField(null)
  }

  async function saveScheme(s: string) {
    setScheme(s)
    localStorage.setItem('ks-scheme', s)
    document.documentElement.setAttribute('data-scheme', s)
    await upsert({ color_scheme: s })
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingAvatar(true)
    const ext = file.name.split('.').pop()
    const path = `${user.id}/avatar.${ext}`
    const { error } = await sb.storage.from('avatars').upload(path, file, { upsert: true })
    if (error) { alert('Upload failed: ' + error.message); setUploadingAvatar(false); return }
    const { data: { publicUrl } } = sb.storage.from('avatars').getPublicUrl(path)
    setAvatarUrl(publicUrl)
    await upsert({ avatar_url: publicUrl })
    setUploadingAvatar(false)
  }

  async function handleDeleteAccount() {
    if (deleteText !== 'DELETE' || !user) return
    const { data: { session } } = await sb.auth.getSession()
    if (!session) return
    const res = await fetch('/api/delete-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
      body: JSON.stringify({ userId: user.id }),
    })
    if (res.ok) { await sb.auth.signOut(); router.push('/login') }
  }

  async function signOut() { await sb.auth.signOut(); router.push('/login') }

  async function saveFeatured(badgeId: string | null, banner: string | null, title: string | null) {
    if (!user) return
    setFeaturedBadgeId(badgeId)
    setFeaturedBanner(banner)
    setFeaturedTitle(title)
    setShowCustomize(false)
    await sb.from('profiles').update({ featured_badge_id: badgeId, featured_banner: banner, featured_title: title }).eq('id', user.id)
  }

  async function openBillingPortal() {
    if (openingPortal) return
    setOpeningPortal(true)
    try {
      const { data: { session } } = await sb.auth.getSession()
      if (!session) return
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      })
      const data = await res.json()
      if (data.url) window.location.href = data.url
    } catch {}
    setOpeningPortal(false)
  }

  async function syncPlan() {
    if (!user?.id || syncing) return
    setSyncing(true); setSyncMsg(null)
    try {
      const res = await fetch('/api/stripe/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      })
      const data = await res.json()
      if (data.synced) {
        setProfile((p: any) => ({ ...p, plan: data.plan, analyses_limit: 999999 }))
        setSyncMsg(`Plan synced: ${data.plan}`)
      } else {
        setSyncMsg(data.message || 'No active subscription found')
      }
    } catch {
      setSyncMsg('Sync failed — try again')
    }
    setSyncing(false)
  }

  // Elite tiers — computed from state (safe before early return; 0 when kicks not yet loaded)
  const ovr0 = calcOVR(kicks)
  const isLegend0       = ovr0 >= 90
  const isElite0        = ovr0 >= 95
  const isTop3_0        = leaderboardRank !== null && leaderboardRank <= 2
  const isTranscendent0 = isElite0 && isTop3_0

  // Fetch leaderboard rank once for pro users (cached 10 min)
  useEffect(() => {
    if (!user || !isPro) return
    const cacheKey = `ks-rank-${user.id}`
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null')
      if (cached && Date.now() - cached.ts < 10 * 60 * 1000) {
        setLeaderboardRank(cached.rank)
        return
      }
    } catch {}
    async function fetchRank() {
      const { data: allProfiles } = await sb.from('profiles').select('id').eq('is_public', true)
      if (!allProfiles?.length) return
      const results = await Promise.all(allProfiles.map(async (p: any) => {
        const { data: ks } = await sb.from('kicks').select('distance, score, kick_type').eq('user_id', p.id)
        return { id: p.id, ovr: calcOVRFn(ks || []) }
      }))
      const sorted = results.sort((a, b) => b.ovr - a.ovr)
      const rank = sorted.findIndex(r => r.id === user.id)
      try { localStorage.setItem(cacheKey, JSON.stringify({ rank, ts: Date.now() })) } catch {}
      setLeaderboardRank(rank)
    }
    fetchRank()
  }, [user?.id, isPro])

  // Show TRANSCENDENT reveal once per user
  useEffect(() => {
    if (!isTranscendent0 || !user) return
    const key = `ks-transcendent-${user.id}`
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, '1')
      setShowTranscendReveal(true)
    }
  }, [isTranscendent0, user?.id])

  // Play whoosh sound every time a TRANSCENDENT user views their own profile
  useEffect(() => {
    if (!isTranscendent0) return
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
      const osc = ctx.createOscillator(), gain = ctx.createGain(), filt = ctx.createBiquadFilter()
      filt.type = 'bandpass'
      filt.frequency.setValueAtTime(200, ctx.currentTime)
      filt.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + 0.3)
      filt.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.9)
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(70, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.3)
      osc.frequency.exponentialRampToValueAtTime(35, ctx.currentTime + 0.9)
      gain.gain.setValueAtTime(0.001, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 0.1)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9)
      osc.connect(filt); filt.connect(gain); gain.connect(ctx.destination)
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.9)
    } catch {}
  }, [isTranscendent0])

  if (loading) {
    return (
      <div className="app">
        <AppShell plan={profile?.plan || 'free'}>
          <div style={{ flex: 1, padding: '20px' }}>
            <div className="skeleton" style={{ height: 200, marginBottom: 16 }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 80 }} />)}
            </div>
          </div>
        </AppShell>
      </div>
    )
  }

  const ovr = calcOVR(kicks)
  const tier = getTier(ovr)
  const attrs = getAttributes(kicks)
  const longest = kicks.length ? Math.max(...kicks.map(k => k.distance)) : 0
  const earnedBadgeIds = computeEarnedBadgeIds(kicks)
  const earnedCount = earnedBadgeIds.length
  const hasGoat = earnedCount >= TOTAL_BADGE_COUNT

  // Elite tiers (re-derived after loading for use in render)
  const isLegend       = ovr >= 90
  const isElite        = ovr >= 95
  const isTop3         = leaderboardRank !== null && leaderboardRank <= 2
  const isTranscendent = isElite && isTop3

  // Customization
  const earnedBannerIds = computeEarnedBannerIds({ ovr, isTop3 })
  const earnedTitleIds  = computeEarnedTitleIds({ ovr, kickCount: kicks.length, isTop3, createdAt: user?.created_at })
  const activeBanner    = getActiveBanner(featuredBanner, earnedBannerIds)
  const avgDist = kicks.length ? Math.round(kicks.reduce((s, k) => s + k.distance, 0) / kicks.length) : 0
  const avgTech = avgScore(kicks, 0)
  const displayName = profile?.name || user?.email?.split('@')[0] || 'Kicker'
  const initials = displayName.slice(0, 2).toUpperCase()
  const recentKicks = kicks.slice(0, 3)

  const row = (label: string, value: React.ReactNode, onClick?: () => void, danger = false) => (
    <div onClick={onClick} className="settings-row" style={{ cursor: onClick ? 'pointer' : 'default' }}>
      <span className="settings-label" style={{ color: danger ? '#F87171' : 'var(--text)' }}>{label}</span>
      {value && <span className="settings-value">{value}</span>}
      {onClick && !danger && <ChevronRight />}
    </div>
  )

  if (showCustomize) {
    return (
      <CustomizeProfile
        earnedBadgeIds={earnedBadgeIds}
        earnedBannerIds={earnedBannerIds}
        earnedTitleIds={earnedTitleIds}
        currentBadgeId={featuredBadgeId}
        currentBanner={featuredBanner ?? 'default'}
        currentTitle={featuredTitle}
        onSave={saveFeatured}
        onBack={() => setShowCustomize(false)}
      />
    )
  }

  if (editing) {
    return (
      <div className="app">
        <div className="top-bar">
          <button onClick={() => { setEditing(false); setActiveField(null) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', fontSize: 14, display: 'flex', alignItems: 'center', gap: 4, padding: 0, fontFamily: 'var(--font-body)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
            Back
          </button>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, color: 'var(--text)', position: 'absolute', left: '50%', transform: 'translateX(-50%)' }}>Settings</span>
        </div>
        <div className="scroll-body">
          {/* Avatar */}
          <div className="section-head">Profile</div>
          <div onClick={() => fileRef.current?.click()} className="settings-row" style={{ cursor: 'pointer' }}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0, position: 'relative' }}>
              {avatarUrl ? <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>{initials}</span>}
              {uploadingAvatar && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /></div>}
            </div>
            <span className="settings-label" style={{ color: 'var(--primary)', marginLeft: 14 }}>Change photo</span>
            <ChevronRight />
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
          </div>

          {/* Name */}
          <div>
            {row('Display name', name || '—', () => setActiveField(activeField === 'name' ? null : 'name'))}
            {activeField === 'name' && (
              <div style={{ padding: '0 20px 14px', display: 'flex', gap: 8, borderBottom: '1px solid var(--border)' }}>
                <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" autoFocus style={{ flex: 1 }} />
                <button className="btn-primary" onClick={saveField} disabled={saving} style={{ width: 'auto', padding: '0 18px' }}>Save</button>
              </div>
            )}
          </div>

          {/* Age */}
          <div>
            {row('Age', age || '—', () => setActiveField(activeField === 'age' ? null : 'age'))}
            {activeField === 'age' && (
              <div style={{ padding: '0 20px 14px', display: 'flex', gap: 8, borderBottom: '1px solid var(--border)' }}>
                <input className="input" type="number" value={age} onChange={e => setAge(e.target.value)} placeholder="Your age" autoFocus style={{ flex: 1 }} />
                <button className="btn-primary" onClick={saveField} disabled={saving} style={{ width: 'auto', padding: '0 18px' }}>Save</button>
              </div>
            )}
          </div>

          {/* Kicking foot */}
          <div>
            {row('Kicking foot', kickingFoot === 'left' ? 'Left' : kickingFoot === 'right' ? 'Right' : '—', () => setActiveField(activeField === 'foot' ? null : 'foot'))}
            {activeField === 'foot' && (
              <div style={{ padding: '0 20px 14px', display: 'flex', gap: 8, borderBottom: '1px solid var(--border)' }}>
                {(['right', 'left'] as const).map(f => (
                  <button key={f} type="button" onClick={() => { setKickingFoot(f); saveBody({ foot: f }) }} disabled={saving}
                    style={{ flex: 1, padding: '10px', borderRadius: 10, border: `2px solid ${kickingFoot === f ? '#3DDCFF' : 'var(--border)'}`, background: kickingFoot === f ? 'rgba(61,220,255,0.1)' : 'var(--surface-1)', color: kickingFoot === f ? '#3DDCFF' : 'var(--text-secondary)', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'var(--font-body)' }}>
                    {f === 'right' ? 'Right' : 'Left'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Leg length */}
          <div>
            {row('Leg length', legLength ? `${legLength} in` : '—', () => setActiveField(activeField === 'leg' ? null : 'leg'))}
            {activeField === 'leg' && (
              <div style={{ padding: '0 20px 14px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8, lineHeight: 1.5 }}>Stand straight in socks and measure from the floor to your waistline, in inches. It sets your lateral plant foot target.</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="input" type="number" inputMode="decimal" step="0.5" value={legLength} onChange={e => setLegLength(e.target.value)} placeholder="e.g. 36" autoFocus style={{ flex: 1 }} />
                  <button className="btn-primary" onClick={() => saveBody({})} disabled={saving} style={{ width: 'auto', padding: '0 18px' }}>Save</button>
                </div>
              </div>
            )}
          </div>
          {bodyMsg && <div style={{ padding: '8px 20px', fontSize: 12, color: '#F87171' }}>{bodyMsg}</div>}

          {/* State */}
          <div>
            {row('State', state || '—', () => setActiveField(activeField === 'state' ? null : 'state'))}
            {activeField === 'state' && (
              <div style={{ padding: '0 20px 14px', display: 'flex', gap: 8, borderBottom: '1px solid var(--border)' }}>
                <select className="input" value={state} onChange={e => setState(e.target.value)} style={{ flex: 1 }}>
                  <option value="">Select state</option>
                  {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <button className="btn-primary" onClick={saveField} disabled={saving} style={{ width: 'auto', padding: '0 18px' }}>Save</button>
              </div>
            )}
          </div>

          {/* Leaderboard visibility */}
          <div className="section-head" style={{ marginTop: 8 }}>Privacy</div>
          <div
            className="settings-row"
            onClick={async () => {
              const next = !isPublic
              setIsPublic(next)
              await sb.from('profiles').update({ is_public: next }).eq('id', user?.id)
            }}
            style={{ cursor: 'pointer' }}
          >
            <div>
              <span className="settings-label">Leaderboard visibility</span>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {isPublic ? 'Visible on national leaderboard' : 'Hidden from leaderboard'}
              </div>
            </div>
            <div style={{
              width: 44, height: 26, borderRadius: 13,
              background: isPublic ? 'var(--primary)' : 'var(--border)',
              position: 'relative', transition: 'background 0.2s', flexShrink: 0,
            }}>
              <div style={{
                position: 'absolute', top: 3, left: isPublic ? 21 : 3,
                width: 20, height: 20, borderRadius: '50%', background: '#fff',
                transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
              }} />
            </div>
          </div>

          {/* Color scheme */}
          <div className="section-head" style={{ marginTop: 8 }}>Appearance</div>
          <div style={{ padding: '0 20px 16px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 14 }}>Color scheme</div>
            <div style={{ display: 'flex', gap: 14 }}>
              {SCHEMES.map(s => (
                <button key={s.id} onClick={() => saveScheme(s.id)} style={{
                  width: 36, height: 36, borderRadius: '50%', background: s.color,
                  border: scheme === s.id ? '3px solid white' : '3px solid transparent',
                  cursor: 'pointer', transition: 'transform 0.15s',
                  transform: scheme === s.id ? 'scale(1.2)' : 'scale(1)',
                }} />
              ))}
            </div>
          </div>

          {/* Customization */}
          <div className="section-head" style={{ marginTop: 8 }}>Customization</div>
          {row('Customize Profile', 'Badges · Banners · Titles', () => setShowCustomize(true))}

          {/* Account */}
          <div className="section-head" style={{ marginTop: 8 }}>Account</div>
          {row('Email', user?.email)}
          {/* Password change only exists for email/password accounts (disabled, see lib/auth/config.ts) */}
          {AUTH_METHODS.emailPassword && (
            <div style={{ padding: '4px 20px 14px', borderBottom: '1px solid var(--border)' }}>
              <ChangePasswordSection />
            </div>
          )}
          {row('Sign out', null, signOut)}
          {isPro && (
            <div onClick={openBillingPortal} className="settings-row" style={{ cursor: openingPortal ? 'wait' : 'pointer' }}>
              <span className="settings-label">{openingPortal ? 'Opening…' : 'Manage Subscription'}</span>
              {!openingPortal && <ChevronRight />}
            </div>
          )}
          <div>
            <div onClick={syncPlan} className="settings-row" style={{ cursor: syncing ? 'wait' : 'pointer' }}>
              <span className="settings-label">{syncing ? 'Syncing plan…' : 'Sync plan from Stripe'}</span>
              {!syncing && <ChevronRight />}
            </div>
            {syncMsg && <div style={{ fontSize: 12, color: syncMsg.includes('synced') ? 'var(--primary)' : '#FB923C', padding: '0 20px 10px' }}>{syncMsg}</div>}
          </div>

          <div className="section-head" style={{ marginTop: 8 }}>Danger Zone</div>
          {row('Delete account', null, () => setShowDelete(true), true)}
          <div style={{ height: 40 }} />
        </div>

        {showDelete && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 24 }}>
            <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 20, padding: 28, width: '100%', maxWidth: 340 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginBottom: 10 }}>Delete account?</div>
              <div style={{ fontSize: 14, color: 'var(--text-tertiary)', lineHeight: 1.6, marginBottom: 20 }}>This permanently deletes your account, all kicks, and stats. There is no going back.</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>Type <strong style={{ color: '#F87171' }}>DELETE</strong> to confirm</div>
              <input className="input" value={deleteText} onChange={e => setDeleteText(e.target.value)} placeholder="DELETE" style={{ marginBottom: 14 }} />
              <button onClick={handleDeleteAccount} disabled={deleteText !== 'DELETE'} style={{ width: '100%', padding: 14, marginBottom: 10, border: 'none', borderRadius: 12, fontSize: 15, fontWeight: 600, cursor: deleteText === 'DELETE' ? 'pointer' : 'not-allowed', background: deleteText === 'DELETE' ? '#DC2626' : 'var(--surface-3)', color: deleteText === 'DELETE' ? 'white' : 'var(--text-tertiary)' }}>Delete my account</button>
              <button onClick={() => { setShowDelete(false); setDeleteText('') }} style={{ width: '100%', padding: 14, background: 'none', border: '1px solid var(--border)', borderRadius: 12, fontSize: 15, color: 'var(--text-secondary)', cursor: 'pointer' }}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── PROFILE VIEW ──
  const profileRightElement = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      {user?.email === 'giopadrino.kp@gmail.com' && (
        <button onClick={() => router.push('/admin')} style={{ fontSize: 11, color: 'var(--sage)', background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Admin</button>
      )}
      <button onClick={() => setEditing(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--sage)', display: 'flex', alignItems: 'center', padding: 4 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
      </button>
    </div>
  )

  return (
    <div className="app">
      <AppShell plan={profile?.plan || 'free'} rightElement={profileRightElement}>

      <div className="scroll-body">
        {paymentSuccess && (
          <div style={{ margin: '12px 20px 0', background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', borderRadius: 14, padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)' }}>
                  You're on {newPlan ? newPlan.charAt(0).toUpperCase() + newPlan.slice(1) : 'a paid plan'}!
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                  {profile?.analyses_limit >= 999999 ? 'Unlimited analyses unlocked.' : 'If your plan shows Free below, tap "Sync Plan".'}
                </div>
              </div>
              {profile?.analyses_limit < 999999 && (
                <button
                  onClick={syncPlan}
                  disabled={syncing}
                  style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', background: 'var(--bg)', border: '1px solid var(--primary-border)', borderRadius: 8, padding: '6px 12px', cursor: syncing ? 'wait' : 'pointer', whiteSpace: 'nowrap' }}
                >
                  {syncing ? 'Syncing…' : 'Sync Plan'}
                </button>
              )}
            </div>
            {syncMsg && <div style={{ fontSize: 12, color: syncMsg.includes('synced') ? 'var(--primary)' : '#FB923C', marginTop: 8, paddingLeft: 32 }}>{syncMsg}</div>}
          </div>
        )}

        {/* Hero — tier-conditional wrapper */}
        {(() => {
          const avatar = (
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--primary-subtle)', border: '2px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {avatarUrl ? <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--primary)' }}>{initials}</span>}
              </div>
              {featuredBadgeId && earnedBadgeIds.includes(featuredBadgeId) && (
                <FeaturedBadgeDot badgeId={featuredBadgeId} />
              )}
            </div>
          )
          const sub = (
            <div className="hero-sub">
              Kicker{profile?.age ? ` · Age ${profile.age}` : ''}{profile?.state ? ` · ${profile.state}` : ''}
            </div>
          )
          const trainBtn = (
            <button onClick={() => router.push('/analyze')} style={{ width: '100%', padding: '14px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 3"/></svg>
              Start Training
            </button>
          )

          const titleEl = featuredTitle && earnedTitleIds.includes(featuredTitle)
            ? <FeaturedTitleLabel titleId={featuredTitle} />
            : null

          // ── TRANSCENDENT ──────────────────────────────────
          if (activeBanner === 'transcendent') return (
            <TranscendentBanner>
              <div style={{ padding: '28px 20px 24px', position: 'relative' }}>
                <div className="hero-top">
                  {avatar}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <HoloName>{displayName}</HoloName>
                    {titleEl ?? <TranscendentLabel />}
                    {sub}
                  </div>
                  <TranscendentOVRRing ovr={ovr} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '16px 0', padding: '14px 16px', background: 'rgba(255,215,0,0.05)', border: '1px solid rgba(255,215,0,0.15)', borderRadius: 14 }}>
                  <TranscendentBadgeComp />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: 'rgba(255,215,0,0.9)', letterSpacing: 0.3 }}>Transcendent</div>
                    <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>Top 3 · OVR {ovr} · Rarest status</div>
                  </div>
                </div>
                {trainBtn}
              </div>
            </TranscendentBanner>
          )

          // ── ELITE AURORA (95+) ────────────────────────────
          if (activeBanner === 'elite-aurora') return (
            <EliteAuroraBanner>
              <div style={{ padding: '28px 20px 24px' }}>
                <div className="hero-top">
                  {avatar}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <GoldShimmerName>{displayName}</GoldShimmerName>
                    {titleEl ?? <EliteStatusBadge />}
                    {sub}
                  </div>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <EliteRotatingRings />
                    <div className="ovr-ring" style={{ animation: ovrRevealed ? 'ovrReveal 0.6s cubic-bezier(0.34,1.56,0.64,1) forwards' : 'none' }}>
                      <span className="ovr-num">{ovr}</span>
                      <span className="ovr-label">OVR</span>
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 16 }}>{trainBtn}</div>
              </div>
            </EliteAuroraBanner>
          )

          // ── LEGEND AURA (90+) ─────────────────────────────
          if (activeBanner === 'legend') return (
            <div className="profile-hero">
              <div className="hero-top">
                {avatar}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="hero-name">{displayName}</div>
                  {titleEl ?? <div className="tier-badge">{tier}</div>}
                  {sub}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <LegendParticles />
                    <div className="ovr-ring" style={{ animationName: 'legendAura', animationDuration: '2.2s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' }}>
                      <span className="ovr-num">{ovr}</span>
                      <span className="ovr-label">OVR</span>
                    </div>
                  </div>
                  <LegendTag />
                </div>
              </div>
              {trainBtn}
            </div>
          )

          // ── DEFAULT ───────────────────────────────────────
          return (
            <div className="profile-hero">
              <div className="hero-top">
                {avatar}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="hero-name">{displayName}</div>
                  {titleEl ?? <div className="tier-badge">{tier}</div>}
                  {sub}
                </div>
                <div
                  className="ovr-ring"
                  style={{
                    animation: ovrRevealed ? 'ovrReveal 0.6s cubic-bezier(0.34,1.56,0.64,1) forwards' : 'none',
                    boxShadow: ovrRevealed ? '0 0 22px var(--primary-glow), 0 0 44px rgba(61,220,255,0.15)' : 'none',
                    transition: 'box-shadow 0.6s ease',
                  }}
                >
                  <span className="ovr-num">{ovr}</span>
                  <span className="ovr-label">OVR</span>
                </div>
              </div>
              {trainBtn}
            </div>
          )
        })()}

        {/* Stats */}
        <div className="stat-grid" style={isPro && leaderboardRank !== null && leaderboardRank >= 0 ? { gridTemplateColumns: 'repeat(4, 1fr)' } : undefined}>
          <div className="stat-card">
            <div className="stat-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <div className="stat-label">Longest</div>
            <div className="stat-val">{longest ? `${longest}` : '—'}</div>
            <div className="stat-sub">{longest ? 'yards' : 'no kicks yet'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            </div>
            <div className="stat-label">Avg Dist</div>
            <div className="stat-val">{avgDist ? `${avgDist}` : '—'}</div>
            <div className="stat-sub">{avgDist ? 'yards avg' : 'no kicks yet'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            </div>
            <div className="stat-label">Sessions</div>
            <div className="stat-val">{kicks.length}</div>
            <div className="stat-sub">total kicks</div>
          </div>
          {isPro && leaderboardRank !== null && leaderboardRank >= 0 && (
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
              </div>
              <div className="stat-label">Nat'l Rank</div>
              <div className="stat-val">#{leaderboardRank + 1}</div>
              <div className="stat-sub">nationally</div>
            </div>
          )}
        </div>

        {/* Kicker attributes */}
        <div className="section-head">Kicker Attributes</div>
        {Object.entries(attrs).map(([key, val]) => (
          <div className="attr-row" key={key}>
            <span className="attr-name">{key.charAt(0).toUpperCase() + key.slice(1)}</span>
            <div className="attr-bar"><div className="attr-fill" style={{ width: `${val}%` }} /></div>
            <span className="attr-val">{val}</span>
          </div>
        ))}

        {/* Badges */}
        <div className="section-head" style={{ marginTop: 4 }}>
          Badges
          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600, letterSpacing: 0, textTransform: 'none' }}>
            {earnedCount}/{TOTAL_BADGE_COUNT} earned
          </span>
        </div>

        {/* Secret GOAT badge — only shown once earned */}
        {hasGoat && (
          <div style={{ margin: '0 20px 16px', background: 'rgba(0,0,0,0.5)', border: '1.5px solid rgba(255,100,255,0.35)', borderRadius: 16, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="goat-badge-outer" style={{ width: 60, height: 60 }}>
              <div className="goat-badge-inner" style={{ width: 52, height: 52 }}>
                <BadgeIcon category="secret" size={26} color="white" />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 900, color: 'white', letterSpacing: -0.3 }}>GOAT</div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 2 }}>All badges unlocked</div>
            </div>
          </div>
        )}

        <div style={{ padding: '0 20px 24px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px 12px' }}>
          {BADGE_DEFS.map(badge => {
            const isEarned = earnedBadgeIds.includes(badge.id)
            const c = CATEGORY_COLORS[badge.category]
            return (
              <div key={badge.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: isEarned ? 1 : 0.28 }}>
                <div style={{
                  width: 62, height: 62, borderRadius: '50%',
                  background: isEarned ? c.bg : 'var(--surface-2)',
                  border: `1.5px solid ${isEarned ? c.border : 'var(--border)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: isEarned ? `0 0 14px ${c.glow}` : 'none',
                  transition: 'all 0.3s',
                }}>
                  <BadgeIcon category={badge.category} size={26} color={isEarned ? c.text : 'rgba(255,255,255,0.3)'} />
                </div>
                <div style={{ fontSize: 9, color: isEarned ? c.text : 'var(--text-tertiary)', textAlign: 'center', fontWeight: 700, lineHeight: 1.3, letterSpacing: 0.2, maxWidth: 64 }}>
                  {badge.label}
                </div>
              </div>
            )
          })}
        </div>

        {/* Recent kicks */}
        {recentKicks.length > 0 && (
          <>
            <div className="section-head" style={{ marginTop: 4 }}>Recent Activity</div>
            {recentKicks.map(k => {
              const sc = k.score
              const color = sc == null ? 'var(--text-tertiary)' : sc >= 80 ? '#4ADE80' : sc >= 65 ? '#FCD34D' : '#F87171'
              return (
                <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 20px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="15" height="12" rx="2"/><path d="M17 9l5-3v12l-5-3"/></svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{k.kick_type} · {k.distance} yd</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{new Date(k.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color, letterSpacing: -0.5 }}>{k.score ?? '—'}</div>
                    <div style={{ fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>score</div>
                  </div>
                </div>
              )
            })}
            <div style={{ padding: '12px 20px' }}>
              <button onClick={() => router.push('/kicks')} className="btn-ghost" style={{ fontSize: 13 }}>View all kicks</button>
            </div>
          </>
        )}

        {kicks.length === 0 && (
          <div style={{ padding: '40px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: 15, color: 'var(--text-tertiary)', marginBottom: 16 }}>No kicks yet. Analyze your first kick to start building your profile.</div>
            <button className="btn-primary" onClick={() => router.push('/analyze')} style={{ maxWidth: 280, margin: '0 auto' }}>Analyze First Kick</button>
          </div>
        )}

        <div style={{ height: 20 }} />
      </div>
      {showTranscendReveal && (
        <TranscendentReveal onDone={() => setShowTranscendReveal(false)} />
      )}
      </AppShell>
    </div>
  )
}
export const dynamic = 'force-dynamic'
