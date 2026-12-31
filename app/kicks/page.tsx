'use client'
import { useEffect, useState, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import BadgeCelebration from '@/components/BadgeCelebration'
import GoalpostOVR from '@/components/GoalpostOVR'
import { getTier, formScoreColor } from '@/lib/kicker'
import KickCard from '@/components/KickCard'
import FavoriteStar from '@/components/FavoriteStar'
import RecruitingButton from '@/components/RecruitingButton'
import { kickVideoProps } from '@/lib/videoPreview'
import { VIEW_LABEL, type View } from '@/lib/checks'
import KickResultCard from '@/components/KickResultCard'
import AIVisionOverlay, { AIVisionToggle, baseMoment, useAIVisionSetting } from '@/components/AIVisionOverlay'
import { unpackPose } from '@/lib/pose'

const MOMENT_ORDER = ['Stance', 'First Step', 'Touch Step', 'Backswing Top', 'Contact', 'High Leg', 'Plant Skip']
import ScoreInfo from '@/components/ScoreInfo'
import { KID } from '@/lib/scoreExplanations'
import { toggleRecruiting } from '@/lib/recruiting'
import { toggleFavoriteIn, showToast } from '@/lib/favorites'
import { backfillKickThumbnails } from '@/lib/thumbnail'
import { syncBadges, type BadgeDef } from '@/lib/badges'
import { PAID_PLANS } from '@/lib/plans'
import { analysisVersion, breakdownDefs, breakdownItems, isBreakdownAnalysis, savedTopFix } from '@/lib/breakdown'
import { formOnly } from '@/lib/retiredCoaching'
import { AttributeChips, AttributeCards, UnlockTips } from '@/components/AttributeBreakdown'

function RatingPill({ rating, label }: { rating: string; label?: string }) {
  const map: Record<string, [string, string, string]> = {
    'Good':       ['#4ADE80', 'rgba(74,222,128,0.12)',  'rgba(74,222,128,0.28)'],
    'Fix this':   ['#F87171', 'rgba(239,68,68,0.12)',   'rgba(239,68,68,0.28)'],
    'Needs work': ['#FBBF24', 'rgba(251,191,36,0.12)',  'rgba(251,191,36,0.28)'],
  }
  const [color, bg, border] = map[rating] || ['var(--text-secondary)', 'var(--surface-2)', 'var(--border)']
  return (
    <span style={{ fontSize: 11, fontWeight: 700, color, background: bg, border: `1px solid ${border}`, padding: '3px 10px', borderRadius: 'var(--r-full)' }}>
      {label ?? rating}
    </span>
  )
}

const ANALYSIS_FIELDS: [string, string][] = [
  ['Approach', 'approach'], ['Plant Foot', 'plantFoot'], ['Body Through Ball', 'hipRotation'],
  ['Follow Through', 'followThrough'], ['Contact Timing', 'contactTiming'],
]

function techAreas(k: any): [string, any][] {
  const a = k.analysis
  if (k.kick_type === 'Kickoff') return [['Pre-kick alignment', a?.approach], ['Approach', a?.plantFoot], ['Plant foot', a?.hipRotation], ['Contact', a?.contactTiming], ['Follow through', a?.followThrough]]
  if (k.kick_type === 'Punt')   return [['Stance', a?.approach], ['Ball drop', a?.plantFoot], ['Step pattern', a?.hipRotation], ['Contact', a?.contactTiming], ['Follow through', a?.followThrough]]
  return [['Approach angle', a?.approach], ['Plant foot', a?.plantFoot], ['Body through ball', a?.hipRotation], ['Follow through', a?.followThrough], ['Contact timing', a?.contactTiming]]
}

const badgeClass = (r: string) => r === 'Good' ? 'badge-good' : r === 'Fix this' ? 'badge-bad' : 'badge-warn'
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const fmtTs = (s: number) => `${parseFloat(String(s)).toFixed(2)}s`

// useSearchParams needs a Suspense boundary.
export default function KicksPage() {
  return <Suspense fallback={null}><Kicks /></Suspense>
}

function Kicks() {
  const router = useRouter()
  const [kicks, setKicks] = useState<any[]>([])
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState('free')
  const [userId, setUserId] = useState<string | null>(null)
  const [frameAnalyses, setFrameAnalyses] = useState<Record<string, any[]>>({})
  const [newBadges, setNewBadges] = useState<BadgeDef[]>([])
  const [showGoat, setShowGoat] = useState(false)
  // "All" | "Favorites" tabs; /kicks?tab=favorites opens on Favorites (menu item).
  const searchParams = useSearchParams()
  const tab: 'all' | 'favorites' = searchParams.get('tab') === 'favorites' ? 'favorites' : 'all'
  function chooseTab(t: 'all' | 'favorites') {
    router.replace(t === 'favorites' ? '/kicks?tab=favorites' : '/kicks', { scroll: false })
  }

  // Detail modal
  const [selectedKick, setSelectedKick] = useState<any | null>(null)
  const [detailSlideIdx, setDetailSlideIdx] = useState(0)
  const [aiVision, toggleAiVision] = useAIVisionSetting()
  /** Two-clip kicks: which video the detail view shows. */
  const [detailVideo, setDetailVideo] = useState<'main' | 'second'>('main')
  const [detailRevealedCount, setDetailRevealedCount] = useState(0)
  const detailTouchStart = useRef(0)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  // Compare
  const [compareMode, setCompareMode] = useState(false)
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([])
  const [showCompare, setShowCompare] = useState(false)

  const sb = createClient()
  const isPro = PAID_PLANS.includes(plan)

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)
      const [{ data: ks }, { data: prof }] = await Promise.all([
        sb.from('kicks').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('profiles').select('plan').eq('id', uid).maybeSingle(),
      ])
      const kickList = ks || []
      setKicks(kickList); setPlan(prof?.plan || 'free')
      if (kickList.length) {
        const ids = kickList.map((k: any) => k.id)
        const [{ data: kickNotes }, { data: frameData }] = await Promise.all([
          sb.from('kick_notes').select('kick_id, note').in('kick_id', ids),
          sb.from('kick_frame_analyses').select('*').in('kick_id', ids).order('timestamp_sec', { ascending: true }),
        ])
        const noteMap: Record<string, string> = {}
        for (const n of kickNotes || []) noteMap[n.kick_id] = n.note
        setNotes(noteMap)
        const frameMap: Record<string, any[]> = {}
        for (const f of frameData || []) {
          if (!frameMap[f.kick_id]) frameMap[f.kick_id] = []
          frameMap[f.kick_id].push(f)
        }
        setFrameAnalyses(frameMap)
        // Kicks saved before thumbnails existed get one from their own video, in the background.
        backfillKickThumbnails(sb, uid, kickList, frameMap, (kickId, url) => {
          setKicks(prev => prev.map(k => k.id === kickId ? { ...k, thumbnail_url: url } : k))
        }).catch(err => console.error('[thumbnail] backfill failed:', err))
      }
      // /kicks?kick=<id> (e.g. from Home's Recent Activity) opens that kick's details.
      const openId = new URLSearchParams(window.location.search).get('kick')
      const toOpen = openId ? kickList.find((k: any) => k.id === openId) : null
      if (toOpen) setSelectedKick(toOpen)
      setLoading(false)
      fetch('/api/notifications/count', { method: 'PATCH', headers: { Authorization: `Bearer ${data.session.access_token}` } }).catch(() => {})
      if (kickList.length && uid) syncBadges(sb, uid).then(fresh => { if (fresh.length) setNewBadges(fresh) }).catch(() => {})
    })
  }, [])

  // Stagger technique cards when detail opens
  useEffect(() => {
    if (!selectedKick) return
    setDetailRevealedCount(0); setDetailSlideIdx(0); setDetailVideo('main')
    let count = 0
    const t = setInterval(() => { count++; setDetailRevealedCount(count); if (count >= 10) clearInterval(t) }, 120)
    return () => clearInterval(t)
  }, [selectedKick?.id])

  // Removed from the screen only once the database confirms the row is gone.
  /** "Exclude from recruiting": left out of every recruiting number and can't be a recruiting video. */
  async function setExcluded(kick: any, value: boolean) {
    if (!userId) return
    const patch: Record<string, unknown> = { exclude_from_recruiting: value, ...(value ? { recruiting_order: null } : {}) }
    const apply = (p: Record<string, unknown>) => {
      setKicks(prev => prev.map(k => k.id === kick.id ? { ...k, ...p } : k))
      setSelectedKick((s: any) => s && s.id === kick.id ? { ...s, ...p } : s)
    }
    const before = { exclude_from_recruiting: kick.exclude_from_recruiting ?? false, recruiting_order: kick.recruiting_order ?? null }
    apply(patch)
    const { data, error } = await sb.from('kicks').update(patch).eq('id', kick.id).eq('user_id', userId).select('id')
    if (error || !data?.length) {
      console.error('[excludeFromRecruiting] save failed:', error)
      apply(before)
      showToast("Couldn't save, try again")
    }
  }

  async function deleteKick(id: string) {
    setConfirmDelete(null)
    setDeleting(id)
    const { data, error } = await sb.from('kicks').delete().eq('id', id).select('id')
    setDeleting(null)
    if (error || !data?.length) {
      console.error('[deleteKick] failed:', error)
      showToast("Couldn't delete this kick, try again")
      return
    }
    setKicks(prev => prev.filter(k => k.id !== id))
    if (selectedKick?.id === id) setSelectedKick(null)
  }

  function closeKick() {
    setSelectedKick(null)
    // Drop ?kick= so going back or refreshing doesn't reopen it.
    if (searchParams.get('kick')) router.replace(tab === 'favorites' ? '/kicks?tab=favorites' : '/kicks', { scroll: false })
  }

  function openKick(k: any) {
    if (compareMode) {
      setSelectedForCompare(prev => {
        if (prev.includes(k.id)) return prev.filter(x => x !== k.id)
        if (prev.length >= 2) return prev
        return [...prev, k.id]
      })
    } else {
      setSelectedKick(k)
    }
  }

  if (loading) return (
    <div className="app">
      <AppShell plan={plan} activeTab="kicks" hideAnalyzeButton={compareMode}>
        <div style={{ padding: '24px 20px 0' }}>
          <div className="skeleton" style={{ height: 26, width: 160, borderRadius: 8, marginBottom: 20 }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ aspectRatio: '4/5', borderRadius: 14 }} />)}
          </div>
        </div>
      </AppShell>
    </div>
  )

  const tabKicks = tab === 'favorites' ? kicks.filter(k => k.is_favorite) : kicks
  const visibleKicks = isPro ? tabKicks : tabKicks.slice(0, 5)
  const hiddenCount = isPro ? 0 : Math.max(0, tabKicks.length - 5)
  const toggleFav = (k: any) => toggleFavoriteIn(sb, userId, k, setKicks)
  // Frames in kick order: side clip, then back clip, each from Stance to Plant Skip.
  const detailFrames = selectedKick ? (frameAnalyses[selectedKick.id] || []).filter((f: any) => f.thumbnail_data_url)
    .map((f: any, i: number) => ({ f, i, key: (/\(back\)/i.test(f.phase_name ?? '') ? 100 : 0) + MOMENT_ORDER.indexOf(baseMoment(f.phase_name ?? '')) }))
    .sort((a: any, b: any) => a.key - b.key || a.i - b.i).map((x: any) => x.f) : []

  return (
    <div className="app">
      {(newBadges.length > 0 || showGoat) && (
        <BadgeCelebration badges={newBadges} goat={showGoat} onDismiss={() => { setNewBadges([]); setShowGoat(false) }} />
      )}

      <AppShell plan={plan} activeTab="kicks" hideAnalyzeButton={compareMode}>

        {/* ── HEADER ── */}
        <div style={{ padding: '24px 20px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 4 }}>My Kicks</h1>
            <p style={{ fontSize: 15, color: 'var(--text-secondary)' }}>{kicks.length} kick{kicks.length !== 1 ? 's' : ''} saved{!isPro && kicks.length > 5 ? ' · 5 shown' : ''}</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {kicks.length >= 2 && (
              <button
                onClick={() => compareMode ? (setCompareMode(false), setSelectedForCompare([]), setShowCompare(false)) : setCompareMode(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 5, background: compareMode ? 'var(--primary)' : 'var(--surface-2)', border: `1px solid ${compareMode ? 'var(--primary)' : 'var(--border)'}`, borderRadius: 10, padding: '8px 12px', color: compareMode ? '#000' : 'var(--text-secondary)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="18" rx="1"/><rect x="14" y="3" width="7" height="18" rx="1"/></svg>
                {compareMode ? 'Cancel' : 'Compare'}
              </button>
            )}
            <button onClick={() => router.push('/analyze')} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', borderRadius: 10, padding: '8px 14px', color: 'var(--primary)', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              New
            </button>
          </div>
        </div>
        {compareMode && (
          <div style={{ padding: '8px 20px 0', fontSize: 12, color: 'var(--text-tertiary)' }}>
            {selectedForCompare.length < 2 ? `Select ${2 - selectedForCompare.length} more kick${selectedForCompare.length === 1 ? '' : 's'} to compare` : 'Ready — tap the button below'}
          </div>
        )}

        {/* ── TABS ── */}
        {kicks.length > 0 && (
          <div role="tablist" style={{ display: 'flex', gap: 6, margin: '14px 20px 0', padding: 4, background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: 'var(--card-border)', borderRadius: 12 }}>
            {([['all', 'All'], ['favorites', 'Favorites ★']] as const).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => chooseTab(id)}
                style={{ flex: 1, padding: '9px 0', borderRadius: 9, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-body)',
                  background: tab === id ? 'var(--primary-subtle)' : 'transparent', color: tab === id ? (id === 'favorites' ? 'var(--gold)' : 'var(--primary)') : 'var(--text-secondary)' }}>
                {label}
              </button>
            ))}
          </div>
        )}

        {/* ── GALLERY ── */}
        <div className="scroll-body" style={{ padding: '16px 20px 100px' }}>
          {kicks.length > 0 && tab === 'favorites' && tabKicks.length === 0 && (
            <div style={{ paddingTop: 48, textAlign: 'center', fontSize: 15, color: 'var(--text-secondary)' }}>
              Tap the <span style={{ color: 'var(--gold)' }}>★</span> on any kick to save it here.
            </div>
          )}
          {kicks.length === 0 && (
            <div style={{ paddingTop: 60, textAlign: 'center' }}>
              <div style={{ width: 72, height: 72, borderRadius: 20, background: 'var(--surface-2)', border: '1px solid var(--border-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
              </div>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>No kicks yet</div>
              <div style={{ fontSize: 14, color: 'var(--text-tertiary)', marginBottom: 28 }}>Analyze your first kick to start building your highlight reel.</div>
              <button className="btn-primary" onClick={() => router.push('/analyze')} style={{ maxWidth: 240 }}>Analyze a Kick</button>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {visibleKicks.map(k => {
              const isSelected = selectedForCompare.includes(k.id)
              return (
                <KickCard key={k.id} kick={k} frames={frameAnalyses[k.id]} onClick={() => openKick(k)} onToggleFavorite={() => toggleFav(k)}
                  selected={isSelected} compareCheck={compareMode && isSelected} />
              )
            })}
          </div>

          {compareMode && selectedForCompare.length === 2 && (
            <div style={{ position: 'sticky', bottom: 90, paddingTop: 12 }}>
              <button onClick={() => setShowCompare(true)} className="btn-primary" style={{ width: '100%', fontSize: 14, padding: '14px', boxShadow: '0 4px 24px rgba(0,0,0,0.3)' }}>
                View Comparison
              </button>
            </div>
          )}

          {hiddenCount > 0 && (
            <div style={{ border: '1px dashed var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '24px 20px', textAlign: 'center', marginTop: 10 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{hiddenCount} more kick{hiddenCount !== 1 ? 's' : ''} locked</div>
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 20, lineHeight: 1.5 }}>Upgrade to Pro to unlock your full kick history.</div>
              <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ fontSize: 14, padding: '12px 28px', maxWidth: 220 }}>Unlock Full History</button>
            </div>
          )}
        </div>

        {/* ── DETAIL MODAL ── */}
        {confirmDelete && (
          <div role="dialog" aria-modal="true" onClick={() => setConfirmDelete(null)} style={{ position: 'fixed', inset: 0, zIndex: 1050, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: 20, padding: 24, width: '100%', maxWidth: 340 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Delete this kick?</div>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 20 }}>Its video and analysis will be removed. This can&apos;t be undone.</div>
              <button onClick={() => deleteKick(confirmDelete)} style={{ width: '100%', padding: 14, marginBottom: 10, border: 'none', borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: 'pointer', background: '#DC2626', color: 'white', fontFamily: 'var(--font-body)' }}>Delete</button>
              <button onClick={() => setConfirmDelete(null)} style={{ width: '100%', padding: 14, background: 'none', border: '1px solid var(--border-strong)', borderRadius: 12, fontSize: 15, color: 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Cancel</button>
            </div>
          </div>
        )}

        {selectedKick && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1001, background: 'var(--bg)', overflowY: 'auto' }}>
            {/* Sticky header */}
            <div style={{ position: 'sticky', top: 0, zIndex: 10, background: 'var(--bg)', borderBottom: '1px solid var(--border)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <button onClick={closeKick} style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', lineHeight: 1.1 }}>{selectedKick.kick_type}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{fmtDate(selectedKick.created_at)}</div>
              </div>
              {isPro && selectedKick.video_url && (
                <RecruitingButton
                  on={typeof kicks.find(k => k.id === selectedKick.id)?.recruiting_order === 'number'}
                  onToggle={() => toggleRecruiting(sb, userId, kicks, kicks.find(k => k.id === selectedKick.id) ?? selectedKick, setKicks)}
                />
              )}
              <FavoriteStar
                favorited={!!kicks.find(k => k.id === selectedKick.id)?.is_favorite}
                onToggle={() => toggleFav(kicks.find(k => k.id === selectedKick.id) ?? selectedKick)}
              />
              <button
                onClick={() => setConfirmDelete(selectedKick.id)}
                disabled={deleting === selectedKick.id}
                style={{ fontSize: 12, color: '#F87171', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)', opacity: deleting === selectedKick.id ? 0.5 : 1, flexShrink: 0 }}
              >
                {deleting === selectedKick.id ? '...' : 'Delete'}
              </button>
            </div>

            {/* Video — shown first so it's immediately visible */}
            {selectedKick.video_url && selectedKick.video_url_2 && (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 16px' }}>
                <div style={{ display: 'flex', gap: 4, padding: 3, borderRadius: 999, background: 'var(--surface-2)', border: '1px solid var(--border-strong)' }}>
                  {(['main', 'second'] as const).map(which => {
                    const view = which === 'main' ? selectedKick.video_view : selectedKick.video_2_view
                    const label = VIEW_LABEL[view as View] ?? (which === 'main' ? 'Side' : 'Back')
                    const on = detailVideo === which
                    return (
                      <button key={which} onClick={() => setDetailVideo(which)} aria-pressed={on}
                        style={{ padding: '5px 16px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'var(--font-body)', background: on ? 'var(--gold)' : 'transparent', color: on ? '#000' : 'var(--text-secondary)' }}>
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {selectedKick.video_url && (
              <div style={{ background: '#000' }}>
                {detailVideo === 'second' && selectedKick.video_url_2
                  ? <video key={selectedKick.id + '-2'} {...kickVideoProps(selectedKick.video_url_2)} style={{ width: '100%', maxHeight: '56vw', display: 'block', background: '#000' }} />
                  : <video key={selectedKick.id} {...kickVideoProps(selectedKick.video_url, kicks.find(k => k.id === selectedKick.id)?.thumbnail_url ?? selectedKick.thumbnail_url)} style={{ width: '100%', maxHeight: '56vw', display: 'block', background: '#000' }} />}
              </div>
            )}

            {/* Frame slideshow */}
            {detailFrames.length > 0 && (
              <div style={{ marginBottom: 4 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, padding: '20px 20px 10px' }}>Frame Analysis</div>
                <div
                  style={{ position: 'relative', background: '#000', overflow: 'hidden' }}
                  onTouchStart={e => { detailTouchStart.current = e.touches[0].clientX }}
                  onTouchEnd={e => {
                    const dx = detailTouchStart.current - e.changedTouches[0].clientX
                    if (Math.abs(dx) > 48) {
                      if (dx > 0 && detailSlideIdx < detailFrames.length - 1) setDetailSlideIdx(i => i + 1)
                      if (dx < 0 && detailSlideIdx > 0) setDetailSlideIdx(i => i - 1)
                    }
                  }}
                >
                  {(() => {
                    // AI Vision: body points saved with each frame (kick_frame_analyses.pose).
                    const f = detailFrames[detailSlideIdx]
                    const kickViews: View[] = selectedKick?.analysis?.views ?? selectedKick?.camera_angles ?? []
                    const viewOf = (row: any): View => /\(back\)/i.test(row?.phase_name ?? '') ? 'back' : /\(side\)/i.test(row?.phase_name ?? '') ? 'side' : (kickViews[0] ?? 'side')
                    const view = viewOf(f)
                    const saved = unpackPose(f?.pose)
                    const contactRow = detailFrames.find((r: any) => baseMoment(r.phase_name ?? '') === 'Contact' && viewOf(r) === view)
                    const contact = unpackPose(contactRow?.pose)
                    const inputs = selectedKick?.analysis?.inputs ?? {}
                    const tracked = 'pose' in (f ?? {})
                    return (
                      <div style={{ position: 'relative', width: '100%', height: '56vw', maxHeight: 300 }}>
                        <img key={detailSlideIdx} src={f?.thumbnail_data_url} alt={f?.phase_name} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                        {tracked && aiVision && (
                          <AIVisionOverlay key={`v${detailSlideIdx}`} frame={saved?.frame ?? null} phase={f.phase_name ?? ''} view={view}
                            contactFrame={contact?.frame ?? null} kickingFoot={inputs.kickingFoot ?? null} javelin={inputs.javelin} plantSkip={inputs.plantSkip}
                            ball={saved?.ball ?? null} cameraMoved={saved?.cameraMoved} />
                        )}
                        {tracked && <AIVisionToggle on={aiVision} onToggle={toggleAiVision} />}
                      </div>
                    )
                  })()}
                  <div style={{ position: 'absolute', top: 10, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 5, pointerEvents: 'none' }}>
                    {detailFrames.map((_: any, i: number) => (
                      <div key={i} style={{ width: i === detailSlideIdx ? 20 : 6, height: 6, borderRadius: 3, background: i === detailSlideIdx ? '#fff' : 'rgba(255,255,255,0.38)', transition: 'all 0.2s ease' }} />
                    ))}
                  </div>
                  <div style={{ position: 'absolute', top: 10, right: 14, fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.65)', fontWeight: 700, background: 'rgba(0,0,0,0.45)', padding: '2px 7px', borderRadius: 4 }}>
                    {detailSlideIdx + 1} / {detailFrames.length}
                  </div>
                  {detailSlideIdx > 0 && (
                    <button onClick={() => setDetailSlideIdx(i => i - 1)} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.18)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                    </button>
                  )}
                  {detailSlideIdx < detailFrames.length - 1 && (
                    <button onClick={() => setDetailSlideIdx(i => i + 1)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.18)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                    </button>
                  )}
                </div>

                {/* Frame feedback */}
                {(() => {
                  const f = detailFrames[detailSlideIdx]
                  if (!f) return null
                  const pa = selectedKick.analysis?.phaseAnalyses?.find((a: any) => a.phase === f.phase_name)
                  const rating = pa?.rating
                  const ratingColor = rating === 'Good' ? '#4ADE80' : rating === 'Fix this' ? '#F87171' : '#FBBF24'
                  const ratingBg   = rating === 'Good' ? 'rgba(74,222,128,0.12)' : rating === 'Fix this' ? 'rgba(239,68,68,0.12)' : 'rgba(251,191,36,0.12)'
                  const ratingBdr  = rating === 'Good' ? 'rgba(74,222,128,0.28)' : rating === 'Fix this' ? 'rgba(239,68,68,0.28)' : 'rgba(251,191,36,0.28)'
                  return (
                    <div style={{ background: 'var(--surface-1)', borderTop: '1px solid var(--border)', padding: '16px 20px 22px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                        <div>
                          <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 700, color: 'var(--text)', lineHeight: 1.1 }}>{f.phase_name}</div>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--sage)', marginTop: 2 }}>{fmtTs(f.timestamp_sec)}</div>
                        </div>
                        {rating && <span style={{ fontSize: 11, fontWeight: 700, color: ratingColor, background: ratingBg, border: `1px solid ${ratingBdr}`, borderRadius: 'var(--r-full)', padding: '4px 12px' }}>{rating}</span>}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {formOnly(f.what_looks_correct) && (
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#4ADE80', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Looks Correct</div>
                            <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{formOnly(f.what_looks_correct)}</p>
                          </div>
                        )}
                        {formOnly(f.what_needs_work) && (
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#FBBF24', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Needs Work</div>
                            <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{formOnly(f.what_needs_work)}</p>
                          </div>
                        )}
                        {formOnly(f.actionable_fix) && (
                          <div style={{ background: 'rgba(27,165,168,0.06)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-md)', padding: '12px 14px' }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Fix</div>
                            <p style={{ fontSize: 13, color: '#fff', lineHeight: 1.65, margin: 0 }}>{formOnly(f.actionable_fix)}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })()}
                <div style={{ height: 12 }} />
              </div>
            )}

            {/* Score header */}
            <div style={{ padding: '28px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              {typeof (selectedKick.analysis?.ovr ?? selectedKick.score) === 'number'
                ? <ScoreInfo info={KID.formScore} style={{ flexDirection: 'column', gap: 6 }}><GoalpostOVR ovr={selectedKick.analysis?.ovr ?? selectedKick.score} tier={getTier(selectedKick.analysis?.ovr ?? selectedKick.score)} size="lg" /></ScoreInfo>
                : <div style={{ fontSize: 13, color: 'var(--text-tertiary)', maxWidth: 180, lineHeight: 1.5 }}>Unscored: no video. Doesn&apos;t count toward OVR.</div>}
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2 }}>{selectedKick.kick_type}</div>
              </div>
            </div>

            {/* Test videos or someone else's kick: left out of the recruiting page. */}
            {(() => {
              const k = kicks.find(x => x.id === selectedKick.id) ?? selectedKick
              const on = k.exclude_from_recruiting === true
              return (
                <div style={{ margin: '0 20px 14px', padding: '12px 16px', borderRadius: 'var(--r-lg)', border: '1px solid var(--border-strong)', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Exclude from recruiting</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.45, marginTop: 2 }}>For test videos or someone else&apos;s kick. It stays in My Kicks but never shows or counts on your recruiting page.</div>
                  </div>
                  <button type="button" role="switch" aria-checked={on} aria-label="Exclude from recruiting" onClick={() => setExcluded(k, !on)}
                    style={{ width: 44, height: 26, borderRadius: 13, border: 'none', padding: 0, background: on ? 'var(--primary)' : 'var(--surface-3)', position: 'relative', cursor: 'pointer', flexShrink: 0, transition: 'background 0.2s' }}>
                    <span style={{ position: 'absolute', top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
                  </button>
                </div>
              )
            })()}

            {/* Optional made/missed and distance, for the recruiting profile only (never scored, never sent to the AI). */}
            {selectedKick.kick_type === 'Field goal' && (
              <KickResultCard sb={sb} userId={userId} kickId={selectedKick.id} result={selectedKick.result} distance={selectedKick.distance} style={{ margin: '0 20px 20px' }}
                onSaved={v => { setKicks(prev => prev.map(k => k.id === selectedKick.id ? { ...k, ...v } : k)); setSelectedKick((s: any) => s && s.id === selectedKick.id ? { ...s, ...v } : s) }} />
            )}

            {/* Attribute chips */}
            {isBreakdownAnalysis(selectedKick.analysis) ? (
              <div style={{ margin: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}><AttributeChips analysis={selectedKick.analysis} /><UnlockTips analysis={selectedKick.analysis} /></div>
            ) : selectedKick.analysis && (
              <div style={{ display: 'flex', gap: 6, margin: '0 20px 20px', overflow: 'hidden' }}>
                {[
                  { label: 'TEC', value: selectedKick.analysis.techniqueScore },
                  { label: 'APP', value: selectedKick.analysis.approachAttr },
                  { label: 'PLT', value: selectedKick.analysis.plantAttr },
                  { label: 'FWD', value: selectedKick.analysis.hipAttr },
                  { label: 'FLW', value: selectedKick.analysis.followAttr },
                  { label: 'CON', value: selectedKick.analysis.contactAttr },
                ].map(({ label, value }) => (
                  <div key={label} style={{ flex: 1, background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 10, padding: '10px 2px', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--font-num)', fontSize: 24, fontWeight: 800, color: formScoreColor(value), lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value ?? '—'}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 3 }}>{label}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Technique breakdown */}
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, padding: '4px 20px 12px' }}>Technique Breakdown</div>
            {isBreakdownAnalysis(selectedKick.analysis) ? (
              <div style={{ padding: '0 20px' }}><AttributeCards analysis={selectedKick.analysis} revealed={detailRevealedCount} /></div>
            ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 20px' }}>
              {techAreas(selectedKick).map(([label, area], i) => {
                const revealed = i < detailRevealedCount
                const isFixThis = area?.rating === 'Fix this'
                const isNeedsWork = area?.rating === 'Needs work'
                const borderColor = isFixThis ? 'rgba(239,68,68,0.3)' : isNeedsWork ? 'rgba(251,191,36,0.2)' : 'var(--border)'
                const bgColor = isFixThis ? 'rgba(239,68,68,0.04)' : isNeedsWork ? 'rgba(251,191,36,0.03)' : 'var(--surface-1)'
                return (
                  <div key={label} style={{ borderRadius: 'var(--r-lg)', border: `1px solid ${borderColor}`, borderLeft: (isFixThis || isNeedsWork) ? `3px solid ${isFixThis ? '#F87171' : '#FBBF24'}` : `1px solid ${borderColor}`, background: bgColor, overflow: 'hidden', transform: revealed ? 'translateY(0)' : 'translateY(20px)', opacity: revealed ? 1 : 0, transition: 'opacity 0.35s ease, transform 0.4s cubic-bezier(0.34,1.56,0.64,1)' }}>
                    <div style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: area?.feedback ? 8 : 0 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{label}</span>
                        <span className={`badge ${badgeClass(area?.rating ?? '')}`}>{area?.rating ?? '—'}</span>
                      </div>
                      {area?.feedback && <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{area.feedback}</p>}
                    </div>
                  </div>
                )
              })}
            </div>
            )}

            {/* AI Feedback */}
            {savedTopFix(selectedKick.analysis).title && (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, padding: '20px 20px 12px' }}>AI Feedback</div>
                <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.04)', padding: '20px', marginBottom: 12 }}>
                  <div style={{ fontSize: 12, color: '#F87171', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>{savedTopFix(selectedKick.analysis).title}{isBreakdownAnalysis(selectedKick.analysis) && !selectedKick.analysis.topFixKey ? '' : ' — fix this first'}</div>
                  <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{savedTopFix(selectedKick.analysis).detail}</p>
                </div>
              </>
            )}
            {selectedKick.analysis?.strength && (
              <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid var(--primary-border)', background: 'var(--primary-subtle)', padding: '20px', marginBottom: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>{formOnly(selectedKick.analysis.strength)} — your strength</div>
                <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{formOnly(selectedKick.analysis.strengthDetail)}</p>
              </div>
            )}

            {/* Coach note */}
            {notes[selectedKick.id] && (
              <div style={{ margin: '0 20px 20px', borderRadius: 'var(--r-lg)', border: '1px solid var(--primary-border)', background: 'var(--primary-subtle)', padding: '16px 20px' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>Coach Note</div>
                <p style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.65, margin: 0 }}>{notes[selectedKick.id]}</p>
              </div>
            )}

            {/* Footer */}
            <div style={{ padding: '16px 20px 48px', borderTop: '1px solid var(--border)' }} />
          </div>
        )}

        {/* ── COMPARE MODAL ── */}
        {showCompare && selectedForCompare.length === 2 && (() => {
          const [k1, k2] = selectedForCompare.map(id => kicks.find(k => k.id === id)).filter(Boolean) as any[]
          if (!k1 || !k2) return null
          return (
            <div style={{ position: 'fixed', inset: 0, zIndex: 1002, background: 'var(--bg)', overflowY: 'auto' }}>
              <div style={{ padding: '20px 16px 60px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                  <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>Kick Comparison</div>
                  <button onClick={() => setShowCompare(false)} style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 8, width: 32, height: 32, fontSize: 18, color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 20 }}>
                  {[k1, k2].map((k: any, i: number) => (
                    <div key={i} style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--primary-border)', borderRadius: 14, padding: '14px 12px' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{k.kick_type}</div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--primary)', letterSpacing: -0.5, lineHeight: 1 }}>{k.score ?? '—'}<span style={{ fontSize: 10, fontWeight: 600, marginLeft: 3, color: 'var(--text-tertiary)' }}>{k.score == null ? 'unscored' : 'form'}</span></div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 6 }}>{fmtDate(k.created_at)}</div>
                    </div>
                  ))}
                </div>
                {(() => {
                  const fmt = (a: any) => isBreakdownAnalysis(a) ? analysisVersion(a) : 1
                  return fmt(k1.analysis) !== fmt(k2.analysis) && (
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 14, lineHeight: 1.5 }}>These kicks were analyzed with different formats (Coach Mike&apos;s checkpoints, the 10 attributes or the original 5 sections), so only shared items can be compared.</div>
                  )
                })()}
                {(() => {
                  // Compare on the newest format either kick uses.
                  const versions = [k1.analysis, k2.analysis].filter(isBreakdownAnalysis).map(analysisVersion)
                  return versions.length ? breakdownDefs(Math.max(...versions) as 2 | 3).map(d => [d.name, d.key] as [string, string]) : ANALYSIS_FIELDS
                })().map(([label, key]) => {
                  const pick = (a: any) => {
                    if (!isBreakdownAnalysis(a)) return a?.[key]
                    const x = breakdownItems(a).find(y => y.key === key)
                    if (!x) return undefined
                    const rating = x.tone === 'good' ? 'Good' : x.tone === 'bad' ? 'Fix this' : 'Needs work'
                    return x.gradable ? { rating, label: x.label, feedback: [x.fault, x.fix].filter(Boolean).join(' — ') || x.seen } : { rating: null, feedback: x.seen }
                  }
                  const d1 = pick(k1.analysis); const d2 = pick(k2.analysis)
                  if (!d1 && !d2) return null
                  return (
                    <div key={key} style={{ marginBottom: 14 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 6 }}>{label}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        {[d1, d2].map((d: any, i: number) => (
                          <div key={i} style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 10, padding: '10px 12px' }}>
                            {d ? <>{d.rating ? <RatingPill rating={d.rating} label={d.label} /> : <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>Not scored</span>}<p style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5, margin: '6px 0 0' }}>{d.feedback}</p></> : <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>No data</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })()}

      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
