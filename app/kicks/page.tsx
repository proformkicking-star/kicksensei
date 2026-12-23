'use client'
import Glyph from '@/components/ui/Glyph'
import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import BadgeCelebration from '@/components/BadgeCelebration'
import GoalpostOVR from '@/components/GoalpostOVR'
import { getTier } from '@/lib/kicker'
import { BADGE_DEFS, TOTAL_BADGE_COUNT, computeEarnedBadgeIds, getStoredBadgeIds, storeEarnedBadgeIds, type BadgeDef } from '@/lib/badges'
import { PAID_PLANS } from '@/lib/plans'
import { analysisVersion, breakdownDefs, breakdownItems, isBreakdownAnalysis } from '@/lib/breakdown'
import { AttributeChips, AttributeCards, UnlockTips } from '@/components/AttributeBreakdown'

// Lazy video thumbnail — lets the browser show the native first-frame poster, no canvas/CORS needed
function GalleryThumb({ url }: { url: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)

  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShow(true); obs.disconnect() } }, { rootMargin: '200px' })
    obs.observe(el); return () => obs.disconnect()
  }, [])

  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, background: '#111' }}>
      {show && <video src={url} preload="metadata" muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
    </div>
  )
}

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

const ac = (v: number) => v >= 88 ? '#FBBF24' : v >= 75 ? '#4ADE80' : v >= 60 ? '#60A5FA' : v >= 45 ? '#FB923C' : '#F87171'
const badgeClass = (r: string) => r === 'Good' ? 'badge-good' : r === 'Fix this' ? 'badge-bad' : 'badge-warn'
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const fmtTs = (s: number) => `${parseFloat(String(s)).toFixed(2)}s`

export default function Kicks() {
  const router = useRouter()
  const [kicks, setKicks] = useState<any[]>([])
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState('free')
  const [userId, setUserId] = useState<string | null>(null)
  const [frameAnalyses, setFrameAnalyses] = useState<Record<string, any[]>>({})
  const [newBadges, setNewBadges] = useState<BadgeDef[]>([])
  const [showGoat, setShowGoat] = useState(false)

  // Detail modal
  const [selectedKick, setSelectedKick] = useState<any | null>(null)
  const [detailSlideIdx, setDetailSlideIdx] = useState(0)
  const [detailRevealedCount, setDetailRevealedCount] = useState(0)
  const detailTouchStart = useRef(0)
  const [deleting, setDeleting] = useState<string | null>(null)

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
          sb.from('kick_frame_analyses').select('kick_id, timestamp_sec, phase_name, thumbnail_data_url, what_looks_correct, what_needs_work, actionable_fix').in('kick_id', ids).order('timestamp_sec', { ascending: true }),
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
      }
      setLoading(false)
      fetch('/api/notifications/count', { method: 'PATCH', headers: { Authorization: `Bearer ${data.session.access_token}` } }).catch(() => {})
      if (kickList.length && uid) {
        const earned = computeEarnedBadgeIds(kickList)
        const prev = getStoredBadgeIds(uid)
        storeEarnedBadgeIds(uid, earned)
        const newIds = earned.filter(id => !prev.includes(id))
        if (newIds.length) {
          if (earned.length >= TOTAL_BADGE_COUNT && prev.length < TOTAL_BADGE_COUNT) setShowGoat(true)
          else setNewBadges(newIds.map(id => BADGE_DEFS.find(b => b.id === id)).filter((b): b is BadgeDef => !!b))
        }
      }
    })
  }, [])

  // Stagger technique cards when detail opens
  useEffect(() => {
    if (!selectedKick) return
    setDetailRevealedCount(0); setDetailSlideIdx(0)
    let count = 0
    const t = setInterval(() => { count++; setDetailRevealedCount(count); if (count >= 10) clearInterval(t) }, 120)
    return () => clearInterval(t)
  }, [selectedKick?.id])

  async function deleteKick(id: string) {
    setDeleting(id)
    await sb.from('kicks').delete().eq('id', id)
    setKicks(prev => prev.filter(k => k.id !== id))
    setDeleting(null)
    if (selectedKick?.id === id) setSelectedKick(null)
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
      <AppShell plan={plan} activeTab="kicks">
        <div style={{ padding: '24px 20px 0' }}>
          <div className="skeleton" style={{ height: 26, width: 160, borderRadius: 8, marginBottom: 20 }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ aspectRatio: '4/5', borderRadius: 14 }} />)}
          </div>
        </div>
      </AppShell>
    </div>
  )

  const visibleKicks = isPro ? kicks : kicks.slice(0, 5)
  const hiddenCount = isPro ? 0 : Math.max(0, kicks.length - 5)
  const detailFrames = selectedKick ? (frameAnalyses[selectedKick.id] || []).filter((f: any) => f.thumbnail_data_url) : []

  return (
    <div className="app">
      {(newBadges.length > 0 || showGoat) && (
        <BadgeCelebration badges={newBadges} goat={showGoat} onDismiss={() => { setNewBadges([]); setShowGoat(false) }} />
      )}

      <AppShell plan={plan} activeTab="kicks">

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

        {/* ── GALLERY ── */}
        <div className="scroll-body" style={{ padding: '16px 20px 100px' }}>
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
              const frames = frameAnalyses[k.id] || []
              const firstThumb = frames.find((f: any) => f.thumbnail_data_url)?.thumbnail_data_url
              const ovrRaw = k.analysis?.ovr ?? k.score
              const ovr = typeof ovrRaw === 'number' ? ovrRaw : null
              const ovrColor = ovr === null ? 'rgba(255,255,255,0.5)' : ovr >= 88 ? '#FBBF24' : ovr >= 75 ? '#4ADE80' : ovr >= 60 ? '#60A5FA' : '#F87171'
              return (
                <button
                  key={k.id}
                  onClick={() => openKick(k)}
                  style={{ position: 'relative', aspectRatio: '4/5', borderRadius: 'var(--r-lg)', overflow: 'hidden', border: `2px solid ${isSelected ? 'var(--gold)' : 'var(--border-strong)'}`, padding: 0, background: '#0c0c0c', cursor: 'pointer', display: 'block', width: '100%' }}
                >
                  {firstThumb
                    ? <img src={firstThumb} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                    : k.video_url
                    ? <GalleryThumb url={k.video_url} />
                    : <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #111 0%, #1a1a2e 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                      </div>
                  }
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0.65) 65%, rgba(0,0,0,0.95) 100%)' }} />

                  {/* OVR */}
                  <div style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', borderRadius: 8, padding: '4px 8px', backdropFilter: 'blur(4px)' }}>
                    <span style={{ fontFamily: 'var(--font-num)', fontSize: 22, fontWeight: 800, color: ovrColor, lineHeight: 1 }}>{ovr ?? '—'}</span>
                  </div>

                  {/* Frame count badge */}
                  {frames.length > 0 && (
                    <div style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(0,0,0,0.55)', borderRadius: 6, padding: '3px 7px', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', gap: 3 }}>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.65)' }}>{frames.length}</span>
                    </div>
                  )}

                  {/* Info */}
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '10px 11px 12px' }}>
                    <div style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 2 }}>{k.kick_type}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <div style={{ fontFamily: 'var(--font-num)', fontSize: 30, fontWeight: 800, color: '#fff', lineHeight: 1 }}>{k.distance}<span style={{ fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 600, marginLeft: 3, color: 'var(--gold)' }}>yd</span></div>
                      {k.result && (
                        <span role="img" aria-label={k.result === 'made' ? 'Made' : 'Missed'} style={{ width: 18, height: 18, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#0A0A0F', background: k.result === 'made' ? 'var(--success)' : '#F87171' }}>
                          <Glyph name={k.result === 'made' ? 'check' : 'x'} size={11} strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>{fmtDate(k.created_at)}</div>
                  </div>

                  {/* Compare check */}
                  {compareMode && isSelected && (
                    <div style={{ position: 'absolute', top: 8, left: 8, width: 22, height: 22, borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    </div>
                  )}
                </button>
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
        {selectedKick && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1001, background: 'var(--bg)', overflowY: 'auto' }}>
            {/* Sticky header */}
            <div style={{ position: 'sticky', top: 0, zIndex: 10, background: 'var(--bg)', borderBottom: '1px solid var(--border)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <button onClick={() => setSelectedKick(null)} style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', lineHeight: 1.1 }}>{selectedKick.kick_type} · {selectedKick.distance} yd</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{fmtDate(selectedKick.created_at)}</div>
              </div>
              <button
                onClick={() => deleteKick(selectedKick.id)}
                disabled={deleting === selectedKick.id}
                style={{ fontSize: 12, color: '#F87171', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)', opacity: deleting === selectedKick.id ? 0.5 : 1, flexShrink: 0 }}
              >
                {deleting === selectedKick.id ? '...' : 'Delete'}
              </button>
            </div>

            {/* Video — shown first so it's immediately visible */}
            {selectedKick.video_url && (
              <div style={{ background: '#000' }}>
                <video src={selectedKick.video_url} controls playsInline style={{ width: '100%', maxHeight: '56vw', display: 'block', background: '#000' }} />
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
                  <img key={detailSlideIdx} src={detailFrames[detailSlideIdx]?.thumbnail_data_url} alt={detailFrames[detailSlideIdx]?.phase_name} style={{ width: '100%', height: '56vw', maxHeight: 300, objectFit: 'contain', display: 'block' }} />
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
                        {f.what_looks_correct && (
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#4ADE80', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Looks Correct</div>
                            <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{f.what_looks_correct}</p>
                          </div>
                        )}
                        {f.what_needs_work && (
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#FBBF24', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Needs Work</div>
                            <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{f.what_needs_work}</p>
                          </div>
                        )}
                        {f.actionable_fix && (
                          <div style={{ background: 'rgba(27,165,168,0.06)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-md)', padding: '12px 14px' }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Fix</div>
                            <p style={{ fontSize: 13, color: '#fff', lineHeight: 1.65, margin: 0 }}>{f.actionable_fix}</p>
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
                ? <GoalpostOVR ovr={selectedKick.analysis?.ovr ?? selectedKick.score} tier={getTier(selectedKick.analysis?.ovr ?? selectedKick.score)} size="lg" />
                : <div style={{ fontSize: 13, color: 'var(--text-tertiary)', maxWidth: 180, lineHeight: 1.5 }}>Unscored: no video. Doesn&apos;t count toward OVR.</div>}
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: 'var(--font-num)', fontSize: 32, fontWeight: 800, color: 'var(--text)', letterSpacing: -0.5 }}>{selectedKick.distance} yd</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginTop: 4 }}>{selectedKick.kick_type}</div>
              </div>
            </div>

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
                  <div key={label} style={{ flex: 1, background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: 10, padding: '10px 2px', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--font-num)', fontSize: 24, fontWeight: 800, color: ac(value ?? 0), lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value ?? '—'}</div>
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
            {selectedKick.analysis?.topFix && (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, padding: '20px 20px 12px' }}>AI Feedback</div>
                <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.04)', padding: '20px', marginBottom: 12 }}>
                  <div style={{ fontSize: 12, color: '#F87171', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>{selectedKick.analysis.topFix}{isBreakdownAnalysis(selectedKick.analysis) && !selectedKick.analysis.topFixKey ? '' : ' — fix this first'}</div>
                  <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{selectedKick.analysis.topFixDetail}</p>
                </div>
              </>
            )}
            {selectedKick.analysis?.strength && (
              <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid var(--primary-border)', background: 'var(--primary-subtle)', padding: '20px', marginBottom: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>{selectedKick.analysis.strength} — your strength</div>
                <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{selectedKick.analysis.strengthDetail}</p>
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
                    <div key={i} style={{ background: 'var(--surface-1)', border: '1px solid var(--primary-border)', borderRadius: 14, padding: '14px 12px' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{k.kick_type}</div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--primary)', letterSpacing: -0.5, lineHeight: 1 }}>{k.distance}<span style={{ fontSize: 10, fontWeight: 600, marginLeft: 2 }}>yds</span></div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginTop: 4 }}>{k.score ?? '—'}<span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>/100</span></div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 6 }}>{fmtDate(k.created_at)}</div>
                    </div>
                  ))}
                </div>
                {(() => {
                  const fmt = (a: any) => isBreakdownAnalysis(a) ? analysisVersion(a) : 1
                  return fmt(k1.analysis) !== fmt(k2.analysis) && (
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 14, lineHeight: 1.5 }}>These kicks were analyzed with different formats (Coach Mike&apos;s 9 checks, the 10 attributes or the original 5 sections), so only shared items can be compared.</div>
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
                          <div key={i} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: 10, padding: '10px 12px' }}>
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
