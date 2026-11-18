'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import {
  BADGE_DEFS, TOTAL_BADGE_COUNT,
  computeEarnedBadgeIds, getStoredBadgeIds, storeEarnedBadgeIds,
  type BadgeDef,
} from '@/lib/badges'
import BadgeCelebration from '@/components/BadgeCelebration'
import AppShell from '@/components/AppShell'
import GoalpostOVR from '@/components/GoalpostOVR'
import { getTier } from '@/lib/kicker'

const KICK_TYPES = ['Field goal', 'Kickoff', 'Punt']
const STEPS = [
  { label: 'Processing video frames' },
  { label: 'Tracking body movement' },
  { label: 'Measuring technique' },
  { label: 'Generating AI feedback' },
]
const STEP_ICONS = [
  <svg key="gear" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  <svg key="target" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  <svg key="ruler" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 5L5 2l17 17-3 3Z"/><line x1="8" y1="8" x2="5.5" y2="10.5"/><line x1="12" y1="12" x2="9.5" y2="14.5"/><line x1="16" y1="16" x2="13.5" y2="18.5"/></svg>,
  <svg key="star" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
]
const PHASES = ['Pre-kick', 'Jab Step', 'Touch Step', 'Plant Foot', 'Contact', 'Follow Through'] as const
const PHASE_DESCRIPTIONS: Record<string, string> = {
  'Pre-kick':       'Before your approach begins. Balanced stance, arms set, eyes on target.',
  'Jab Step':       'Your first step into the ball — sets direction and creates momentum.',
  'Touch Step':     'Final step before planting. Power comes from forward momentum through this step, not from pushing off it.',
  'Plant Foot':     'Plant foot lands next to the ball. The foundation of your kick.',
  'Contact':        'Foot meets ball. Ankle locked, leg driving through on impact.',
  'Follow Through': 'After contact. Leg high, body aligned, driving toward your target.',
}

type PhaseCapture = {
  phase: string
  timestampSec: number
  thumbnailDataUrl: string
  /** Larger frame sent to the AI (max 1024px long side, JPEG 80%). Not saved to the DB. */
  analysisDataUrl: string
  analysis: { whatLooksCorrect: string; whatNeedsWork: string; actionableFix: string; rating: string } | null
  analyzing: boolean
  skipped: boolean
}

export default function Analyze() {
  const router = useRouter()

  // Auth
  const [userId, setUserId] = useState<string | null>(null)
  const [profile, setProfile] = useState<any>(null)

  // Form fields
  const [kickType, setKickType] = useState('Field goal')
  const [distance, setDistance] = useState(45)
  const [hangTime, setHangTime] = useState(4.0)
  const [kickResult, setKickResult] = useState<'made' | 'missed' | null>(null)

  // Video
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState('')
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null)
  const [videoThumbnail, setVideoThumbnail] = useState<string | null>(null)
  const [trimDone, setTrimDone] = useState(false)
  const [videoDuration, setVideoDuration] = useState(0)
  const [trimStart, setTrimStartState] = useState(0)
  const [trimEnd, setTrimEndState] = useState(0)
  const trimStartRef = useRef(0)
  const trimEndRef = useRef(0)

  // Step flow
  const [step, setStep] = useState<'form' | 'trim' | 'frames' | 'review' | 'loading' | 'result'>('form')
  const [loadStep, setLoadStep] = useState(0)
  const [result, setResult] = useState<any>(null)

  // Frame selection
  const [phaseCaptures, setPhaseCaptures] = useState<(PhaseCapture | null)[]>(Array(6).fill(null))
  const [activePhase, setActivePhase] = useState(0)
  const [frameTimeDisplay, setFrameTimeDisplay] = useState(0)

  // Slideshow (result step)
  const [slideshowIndex, setSlideshowIndex] = useState(0)
  const touchStartX = useRef(0)

  // Save / result state
  const [saved, setSaved] = useState(false)
  const [savedKickId, setSavedKickId] = useState<string | null>(null)
  const [revealPhase, setRevealPhase] = useState(0)
  const [revealedCount, setRevealedCount] = useState(0)
  const [techRevealed, setTechRevealed] = useState(0)
  const [expandedUpgrade, setExpandedUpgrade] = useState<number | null>(null)
  const [analyzeError, setAnalyzeError] = useState<string | null>(null)
  const [copiedShare, setCopiedShare] = useState(false)

  // Video refs
  const trimVideoRef = useRef<HTMLVideoElement>(null)
  const frameVideoRef = useRef<HTMLVideoElement>(null)
  const resultVideoRef = useRef<HTMLVideoElement>(null)
  const trimTrackRef = useRef<HTMLDivElement>(null)
  const draggingHandle = useRef<'start' | 'end' | null>(null)

  // Camera
  const [cameraMode, setCameraMode] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Badges
  const [newBadges, setNewBadges] = useState<BadgeDef[]>([])
  const [showGoat, setShowGoat] = useState(false)

  // Animation refs (prevent re-runs)
  const attrAnimStarted = useRef(false)
  const techAnimStarted = useRef(false)

  const sb = createClient()
  const showHangTime = kickType === 'Kickoff' || kickType === 'Punt'
  const maxDistance = kickType === 'Kickoff' ? 100 : kickType === 'Punt' ? 90 : 75
  const isPro = ['pro', 'all-american', 'unlimited', 'coach'].includes(profile?.plan || '')

  function setTrimStart(v: number) { trimStartRef.current = v; setTrimStartState(v) }
  function setTrimEnd(v: number) { trimEndRef.current = v; setTrimEndState(v) }

  // Auth — reads plan directly from Supabase (not /api/me) to avoid HTTP cache serving
  // a stale free-tier response after a user upgrades. /api/me is still called in the
  // background so its self-heal logic runs for users whose webhook may have failed.
  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)

      // Direct Supabase read — same pattern as chat page, immune to HTTP caching
      const { data: profRow } = await sb
        .from('profiles')
        .select('plan, analyses_used, analyses_limit, plan_reset_date, onboarding_complete')
        .eq('id', uid)
        .maybeSingle()

      let prof: any = profRow ?? { plan: 'free', analyses_used: 0, analyses_limit: 5, plan_reset_date: null, onboarding_complete: false }

      // Background /api/me call so self-heal still fires for webhook-missed upgrades
      fetch('/api/me', { headers: { Authorization: `Bearer ${data.session.access_token}` }, cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(healed => {
          // If /api/me returned a better plan (e.g. self-heal upgraded free→pro), use it
          const healedPlan = healed?.plan || ''
          const currentPlan = prof?.plan || ''
          const planRank = (p: string) => ['coach', 'all-american', 'pro', 'unlimited'].indexOf(p)
          if (planRank(healedPlan) > planRank(currentPlan)) {
            setProfile((prev: any) => prev ? { ...prev, plan: healedPlan, analyses_limit: healed.analyses_limit ?? prev.analyses_limit } : prev)
          }
        })
        .catch(() => {})

      if (prof?.plan_reset_date && new Date() > new Date(prof.plan_reset_date)) {
        const nextReset = new Date(); nextReset.setMonth(nextReset.getMonth() + 1); nextReset.setDate(1)
        await sb.from('profiles').update({ analyses_used: 0, plan_reset_date: nextReset.toISOString() }).eq('id', uid)
        prof = { ...prof, analyses_used: 0 }
      }
      const isPaidPlan = ['pro', 'all-american', 'unlimited', 'coach'].includes(prof?.plan || '')
      const isUnlimited = isPaidPlan || prof?.analyses_limit === null || prof?.analyses_limit >= 999999
      if (!isUnlimited && prof?.analyses_used >= prof?.analyses_limit) { router.push('/pricing'); return }
      setProfile(prof)
    })
    return () => { stopCamera() }
  }, [])

  // Trim drag events
  useEffect(() => {
    const onMove = (e: MouseEvent | TouchEvent) => {
      if (!draggingHandle.current || !trimTrackRef.current || !videoDuration) return
      if ('touches' in e) e.preventDefault()
      const rect = trimTrackRef.current.getBoundingClientRect()
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      const t = pct * videoDuration
      if (draggingHandle.current === 'start') {
        const v = Math.max(0, Math.min(t, trimEndRef.current - 0.5))
        setTrimStart(v)
        if (trimVideoRef.current) trimVideoRef.current.currentTime = v
      } else {
        const v = Math.min(videoDuration, Math.max(t, trimStartRef.current + 0.5))
        setTrimEnd(v)
        if (trimVideoRef.current) trimVideoRef.current.currentTime = v
      }
    }
    const onUp = () => { draggingHandle.current = null }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onUp)
    }
  }, [videoDuration])

  // Reveal sequence kickoff
  useEffect(() => {
    if (step !== 'result' || !result) return
    setRevealPhase(0)
    setRevealedCount(0)
    setTechRevealed(0)
    attrAnimStarted.current = false
    techAnimStarted.current = false
    const timers = [
      setTimeout(() => setRevealPhase(1), 300),
      setTimeout(() => setRevealPhase(2), 1000),
      setTimeout(() => setRevealPhase(3), 2500),
      setTimeout(() => setRevealPhase(4), 4000),
      setTimeout(() => setRevealPhase(5), 5500),
      setTimeout(() => setRevealPhase(6), 6200),
    ]
    return () => timers.forEach(clearTimeout)
  }, [step, result])

  // Attribute chips stagger (revealPhase 3)
  useEffect(() => {
    if (revealPhase < 3 || attrAnimStarted.current) return
    attrAnimStarted.current = true
    setRevealedCount(0)
    let count = 0
    const t = setInterval(() => { count++; setRevealedCount(count); if (count >= 7) clearInterval(t) }, 180)
    return () => clearInterval(t)
  }, [revealPhase])

  // Technique cards stagger (revealPhase 4)
  // No cleanup return — the interval self-clears at count=5.
  // A cleanup would race with the revealPhase=5 timer (both fire at ~5500ms)
  // and clear the interval before the 5th card (contactTiming) is revealed.
  useEffect(() => {
    if (revealPhase < 4 || techAnimStarted.current) return
    techAnimStarted.current = true
    setTechRevealed(0)
    let count = 0
    const t = setInterval(() => { count++; setTechRevealed(count); if (count >= 5) clearInterval(t) }, 300)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealPhase])

  function handleVideoSelect(file: File) {
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl)
    const url = URL.createObjectURL(file)
    setVideoFile(file)
    setFileName(file.name)
    setVideoObjectUrl(url)
    setTrimDone(false)
    setVideoThumbnail(null)
    // Extract thumbnail from first frame
    const vid = document.createElement('video')
    vid.src = url; vid.muted = true; vid.preload = 'metadata'; vid.crossOrigin = 'anonymous'
    vid.addEventListener('loadedmetadata', () => { vid.currentTime = 0.5 }, { once: true })
    vid.addEventListener('seeked', () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 320; canvas.height = 180
        const ctx = canvas.getContext('2d')
        if (ctx) { ctx.drawImage(vid, 0, 0, 320, 180); setVideoThumbnail(canvas.toDataURL('image/jpeg', 0.75)) }
      } catch {}
    }, { once: true })
    // Stay on form — user taps "Trim clip" to proceed
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      streamRef.current = stream
      setCameraMode(true)
      setTimeout(() => { if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play() } }, 100)
    } catch {
      document.getElementById('vid-upload')?.click()
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    if (timerRef.current) clearInterval(timerRef.current)
    setCameraMode(false); setRecording(false); setRecordingTime(0)
  }

  function startRecording() {
    if (!streamRef.current) return
    const mr = new MediaRecorder(streamRef.current, { mimeType: MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm' })
    chunksRef.current = []
    mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
    mr.onstop = () => {
      const mimeType = mr.mimeType || 'video/webm'
      const blob = new Blob(chunksRef.current, { type: mimeType })
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
      const file = new File([blob], `kick.${ext}`, { type: mimeType })
      stopCamera()
      handleVideoSelect(file)
    }
    mr.start(1000)
    mediaRecorderRef.current = mr
    setRecording(true); setRecordingTime(0)
    timerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000)
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current)
    mediaRecorderRef.current?.stop()
    setRecording(false)
  }

  async function uploadVideo(file: File, kickId: string): Promise<string | null> {
    try {
      const ext = file.name.split('.').pop() || 'mp4'
      const path = `${userId}/${kickId}.${ext}`
      const { error } = await sb.storage.from('kick-videos').upload(path, file, { upsert: true })
      if (error) {
        console.error('[uploadVideo] Storage upload failed:', { kickId, path, error })
        return null
      }
      const { data: { publicUrl } } = sb.storage.from('kick-videos').getPublicUrl(path)
      return publicUrl
    } catch (err) {
      console.error('[uploadVideo] Unexpected error:', { kickId, err })
      return null
    }
  }

  // Frame for AI analysis: keep aspect ratio, max 1024px on the long side, never upscale.
  function captureAnalysisFrame(vid: HTMLVideoElement): string | null {
    const w = vid.videoWidth, h = vid.videoHeight
    if (!w || !h) return null
    const scale = Math.min(1, 1024 / Math.max(w, h))
    const c = document.createElement('canvas')
    c.width = Math.round(w * scale); c.height = Math.round(h * scale)
    const cx = c.getContext('2d')
    if (!cx) return null
    cx.drawImage(vid, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8)
  }

  function capturePhaseFrame() {
    const vid = frameVideoRef.current
    if (!vid || activePhase >= 6) return
    const idx = activePhase
    const phase = PHASES[idx]
    const ts = vid.currentTime
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(vid.videoWidth || 320, 320)
    canvas.height = Math.min(vid.videoHeight || 180, 180)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height)
    const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.65)
    const analysisDataUrl = captureAnalysisFrame(vid) || thumbnailDataUrl
    const newCaptures = [...phaseCaptures]
    newCaptures[idx] = { phase, timestampSec: ts, thumbnailDataUrl, analysisDataUrl, analysis: null, analyzing: true, skipped: false }
    setPhaseCaptures(newCaptures)
    let nextIdx = idx + 1
    while (nextIdx < 6 && newCaptures[nextIdx] !== null) nextIdx++
    if (nextIdx >= 6) setStep('review')
    else setActivePhase(nextIdx)

    // Analyze this frame in the background via the per-frame endpoint
    ;(async () => {
      try {
        const { data: { session } } = await sb.auth.getSession()
        const headers: Record<string, string> = { 'Content-Type': 'application/json' }
        if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`
        const res = await fetch('/api/analyze/frame', {
          method: 'POST',
          headers,
          body: JSON.stringify({ frameDataUrl: analysisDataUrl, kickType, timestampSec: ts, phaseName: phase }),
        })
        const frameData = await res.json()
        setPhaseCaptures(prev => {
          const updated = [...prev]
          if (updated[idx]) updated[idx] = { ...updated[idx]!, analyzing: false, analysis: res.ok && frameData.whatLooksCorrect ? frameData : null }
          return updated
        })
      } catch {
        setPhaseCaptures(prev => {
          const updated = [...prev]
          if (updated[idx]) updated[idx] = { ...updated[idx]!, analyzing: false }
          return updated
        })
      }
    })()
  }

  function skipPhase() {
    const idx = activePhase
    const newCaptures = [...phaseCaptures]
    newCaptures[idx] = { phase: PHASES[idx], timestampSec: 0, thumbnailDataUrl: '', analysisDataUrl: '', analysis: null, analyzing: false, skipped: true }
    setPhaseCaptures(newCaptures)
    let nextIdx = idx + 1
    while (nextIdx < 6 && newCaptures[nextIdx] !== null) nextIdx++
    if (nextIdx >= 6) setStep('review')
    else setActivePhase(nextIdx)
  }

  function redoPhase() {
    if (activePhase <= 0) return
    const idx = activePhase - 1
    setPhaseCaptures(prev => { const n = [...prev]; n[idx] = null; return n })
    setActivePhase(idx)
  }

  function redoPhaseAt(idx: number) {
    setPhaseCaptures(prev => { const n = [...prev]; n[idx] = null; return n })
    setActivePhase(idx)
    setStep('frames')
  }

  function stepFrameInSelector(delta: number) {
    const vid = frameVideoRef.current
    if (!vid) return
    const maxT = trimEndRef.current > trimStartRef.current ? trimEndRef.current : (vid.duration || 9999)
    const newT = Math.max(trimStartRef.current, Math.min(maxT, vid.currentTime + delta))
    vid.currentTime = newT
    setFrameTimeDisplay(newT)
  }

  function handleAnalyzeClick() {
    if (isPro && videoFile) {
      if (!trimDone) { setStep('trim'); return }
      setPhaseCaptures(Array(6).fill(null))
      setActivePhase(0)
      setFrameTimeDisplay(trimStartRef.current)
      setStep('frames')
    } else {
      analyze()
    }
  }

  async function analyze() {
    const isPaidPlanRuntime = ['pro', 'all-american', 'unlimited', 'coach'].includes(profile?.plan || '')
    const isUnlimited = isPaidPlanRuntime || profile?.analyses_limit === null || profile?.analyses_limit >= 999999
    if (!isUnlimited && profile?.analyses_used >= profile?.analyses_limit) { router.push('/pricing'); return }

    setStep('loading'); setLoadStep(0); setAnalyzeError(null)
    let s = 0
    const interval = setInterval(() => { s++; setLoadStep(s); if (s >= STEPS.length) clearInterval(interval) }, 900)

    const body: any = { kickType, distance }
    if (showHangTime) body.hangTime = hangTime
    if (kickResult) body.kickResult = kickResult
    // Send the captured phase frames so paid users get the vision analysis
    // (previously the frames were never sent, so this always ran text-only).
    const framesForAI = phaseCaptures
      .filter((c): c is PhaseCapture => c !== null && !c.skipped && !!c.analysisDataUrl)
      .map(c => ({ phase: c.phase, timestampSec: c.timestampSec, frameDataUrl: c.analysisDataUrl }))
    if (framesForAI.length > 0) body.phasedFrames = framesForAI

    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const { data: { session } } = await sb.auth.getSession()
    if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 270000)

    let data: any
    try {
      const res = await fetch('/api/analyze', { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal })
      clearTimeout(timeoutId)
      data = await res.json()
    } catch (err: any) {
      clearTimeout(timeoutId)
      clearInterval(interval)
      setAnalyzeError(err?.name === 'AbortError' ? 'Analysis timed out — please try again.' : 'Analysis failed. Please try again.')
      setStep(phaseCaptures.some(c => c !== null) ? 'review' : 'form')
      return
    }
    clearInterval(interval); setLoadStep(STEPS.length)

    if (data.error === 'limit_reached') { router.push('/pricing'); return }
    if (data.error) {
      setAnalyzeError(typeof data.error === 'string' ? data.error : 'Analysis failed. Please try again.')
      setStep(phaseCaptures.some(c => c !== null) ? 'review' : 'form')
      return
    }

    setResult(data); setSlideshowIndex(0); setStep('result')

    if (userId) {
      ;(async () => {
        try {
          // Generate kick ID client-side so we can upload video and INSERT in one shot,
          // avoiding a separate UPDATE that RLS may block.
          const kickId = crypto.randomUUID()
          const videoUrl = videoFile ? await uploadVideo(videoFile, kickId) : null

          const { data: inserted, error: insertError } = await sb.from('kicks').insert({
            id: kickId,
            user_id: userId, kick_type: kickType, distance, score: data.score, analysis: data,
            result: kickResult,
            ...(videoUrl ? { video_url: videoUrl } : {}),
          }).select('id').single()
          if (insertError || !inserted?.id) {
            console.error('[saveKick] INSERT failed:', JSON.stringify({ error: insertError, kickId, userId, videoUrl: !!videoUrl }))
          }
          if (inserted?.id) {
            setSavedKickId(inserted.id)
            const framesToSave = phaseCaptures.filter((c): c is PhaseCapture => c !== null && !c.skipped && c.analysis !== null)
            if (framesToSave.length > 0) {
              const frameRows = framesToSave.map(cap => ({
                kick_id: inserted.id, user_id: userId!,
                phase_name: cap.phase, timestamp_sec: cap.timestampSec,
                thumbnail_data_url: cap.thumbnailDataUrl,
                what_looks_correct: cap.analysis?.whatLooksCorrect,
                what_needs_work: cap.analysis?.whatNeedsWork,
                actionable_fix: cap.analysis?.actionableFix,
              }))
              const { error: frameError } = await sb.from('kick_frame_analyses').insert(frameRows)
              if (frameError) console.error('[saveKick] frame_analyses INSERT failed:', JSON.stringify({ error: frameError, kickId }))
            }
            if (session?.access_token) {
              fetch('/api/coach/kick-notification', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
                body: JSON.stringify({ kickId: inserted.id }),
              }).catch(() => {})
            }
            const newCount = (profile?.analyses_used ?? 0) + 1
            await sb.from('profiles').upsert({ id: userId, analyses_used: newCount })
            setProfile((p: any) => p ? { ...p, analyses_used: newCount } : p)
            setSaved(true)
            try { localStorage.removeItem(`ks-rank-${userId}`) } catch {}
            setTimeout(() => checkBadgesAfterSave(), 2000)
          }
        } catch (err: any) {
          console.error('[saveKick] unexpected error:', err?.message ?? err, { kickId: userId })
        }
      })()
    }
  }

  async function checkBadgesAfterSave() {
    if (!userId) return
    try {
      const { data: allKicks } = await sb.from('kicks').select('distance, score, kick_type').eq('user_id', userId)
      if (!allKicks?.length) return
      const earned = computeEarnedBadgeIds(allKicks)
      const prev = getStoredBadgeIds(userId)
      storeEarnedBadgeIds(userId, earned)
      const newIds = earned.filter(id => !prev.includes(id))
      if (newIds.length === 0) return
      const justUnlockedGoat = earned.length >= TOTAL_BADGE_COUNT && prev.length < TOTAL_BADGE_COUNT
      if (justUnlockedGoat) { setNewBadges([]); setShowGoat(true); return }
      const newBadgeDefs = newIds.map(id => BADGE_DEFS.find(b => b.id === id)).filter((b): b is BadgeDef => !!b)
      setNewBadges(newBadgeDefs); setShowGoat(false)
    } catch {}
  }

  function reset() {
    setStep('form'); setResult(null); setLoadStep(0); setFileName(''); setVideoFile(null)
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl)
    setVideoObjectUrl(null); setVideoThumbnail(null); setTrimDone(false)
    setVideoDuration(0); setTrimStart(0); setTrimEnd(0)
    setSaved(false); setNewBadges([]); setShowGoat(false)
    setRevealPhase(0)
    setRevealedCount(0); setTechRevealed(0); setCopiedShare(false)
    setSavedKickId(null); setPhaseCaptures(Array(6).fill(null)); setActivePhase(0)
    setSlideshowIndex(0); setFrameTimeDisplay(0); setExpandedUpgrade(null); setAnalyzeError(null)
    setKickResult(null)
    attrAnimStarted.current = false; techAnimStarted.current = false
  }

  const ac = (v: number) => v >= 88 ? '#FBBF24' : v >= 75 ? '#4ADE80' : v >= 60 ? '#60A5FA' : v >= 45 ? '#FB923C' : '#F87171'
  const fmtTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
  const fmtTs = (s: number) => `${s.toFixed(2)}s`
  const badgeClass = (r: string) => r === 'Good' ? 'badge-good' : r === 'Fix this' ? 'badge-bad' : 'badge-warn'

  const techAreas = kickType === 'Kickoff'
    ? [['Pre-kick alignment', result?.approach], ['Approach', result?.plantFoot], ['Plant foot', result?.hipRotation], ['Contact', result?.contactTiming], ['Follow through', result?.followThrough]]
    : kickType === 'Punt'
    ? [['Stance', result?.approach], ['Ball drop', result?.plantFoot], ['Step pattern', result?.hipRotation], ['Contact', result?.contactTiming], ['Follow through', result?.followThrough]]
    : [['Approach angle', result?.approach], ['Plant foot', result?.plantFoot], ['Body through ball', result?.hipRotation], ['Follow through', result?.followThrough], ['Contact timing', result?.contactTiming]]

  const slideshowFrames = phaseCaptures.filter((c): c is PhaseCapture => c !== null && !c.skipped)

  // Camera overlay
  if (cameraMode) {
    return (
      <div className="camera-overlay">
        <video ref={videoRef} className="camera-preview" muted playsInline autoPlay style={{ objectFit: 'cover' }} />
        <div className="camera-controls">
          <button onClick={stopCamera} style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            {recording && <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, color: '#F87171', fontWeight: 700 }}>{fmtTime(recordingTime)}</div>}
            <div className="record-btn-outer" onClick={recording ? stopRecording : startRecording}>
              <div className={`record-btn-inner ${recording ? 'recording' : ''}`} />
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', fontWeight: 500 }}>{recording ? 'Tap to stop' : 'Tap to record'}</div>
          </div>
          <div style={{ width: 44 }} />
        </div>
      </div>
    )
  }

  const usageEl = profile ? (
    <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--sage)', fontWeight: 600 }}>
      {(['pro', 'all-american', 'unlimited', 'coach'].includes(profile.plan) || profile.analyses_limit === null || profile.analyses_limit >= 999999)
        ? 'Unlimited'
        : `${profile.analyses_used ?? 0}/${profile.analyses_limit}`}
    </div>
  ) : undefined

  return (
    <div className="app">
      <AppShell plan={profile?.plan || 'free'} activeTab="analyze" rightElement={usageEl}>

      {/* ── FORM ── */}
      {step === 'form' && (
        <div className="scroll-body">
          <style>{`
            @keyframes scanLine {
              0%   { top: 0%; opacity: 0; }
              8%   { opacity: 1; }
              92%  { opacity: 1; }
              100% { top: 100%; opacity: 0; }
            }
            @keyframes shimmerSlide {
              0%   { transform: translateX(-100%); }
              100% { transform: translateX(400%); }
            }
            @keyframes madeGlow {
              0%, 100% { box-shadow: 0 0 10px rgba(74,222,128,0.3); }
              50%       { box-shadow: 0 0 22px rgba(74,222,128,0.6); }
            }
            @keyframes missedGlow {
              0%, 100% { box-shadow: 0 0 10px rgba(239,68,68,0.3); }
              50%       { box-shadow: 0 0 22px rgba(239,68,68,0.6); }
            }
            .ks-range {
              -webkit-appearance: none;
              appearance: none;
              height: 6px;
              border-radius: 3px;
              outline: none;
              cursor: pointer;
              width: 100%;
            }
            .ks-range::-webkit-slider-thumb {
              -webkit-appearance: none;
              appearance: none;
              width: 26px;
              height: 26px;
              border-radius: 50%;
              background: #3DDCFF;
              cursor: pointer;
              box-shadow: 0 0 14px rgba(61,220,255,0.55);
              border: 3px solid rgba(255,255,255,0.25);
            }
            .ks-range::-moz-range-thumb {
              width: 26px;
              height: 26px;
              border-radius: 50%;
              background: #3DDCFF;
              cursor: pointer;
              box-shadow: 0 0 14px rgba(61,220,255,0.55);
              border: 3px solid rgba(255,255,255,0.25);
            }
          `}</style>

          {/* Header */}
          <div style={{ padding: '20px 20px 6px' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, color: 'var(--text)', letterSpacing: -0.3, marginBottom: 2 }}>Analyze a kick</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>AI coaching feedback from your film</div>
          </div>

          {/* Video Zone */}
          {!profile ? (
            <div className="skeleton" style={{ margin: '12px 20px', height: 180, borderRadius: 16 }} />
          ) : isPro ? (
            <div style={{ margin: '12px 20px' }}>
              {videoFile && videoThumbnail ? (
                <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000', border: '2px solid rgba(74,222,128,0.5)', boxShadow: '0 0 24px rgba(74,222,128,0.2)' }}>
                  <img src={videoThumbnail} alt="" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block' }} />
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, transparent 50%, rgba(0,0,0,0.75) 100%)' }} />
                  <div style={{ position: 'absolute', bottom: 10, left: 12, right: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {trimDone
                      ? <span style={{ fontSize: 11, fontWeight: 700, color: '#4ADE80', background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.3)', borderRadius: 'var(--r-full)', padding: '3px 10px' }}>✓ Trimmed</span>
                      : <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', background: 'rgba(61,220,255,0.15)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-full)', padding: '3px 10px' }}>Trim before analysis</span>
                    }
                    <button onClick={() => document.getElementById('vid-upload')?.click()} style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.8)', background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.25)', borderRadius: 'var(--r-full)', padding: '3px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Change</button>
                  </div>
                </div>
              ) : videoFile && !videoThumbnail ? (
                <div style={{ borderRadius: 16, background: 'var(--surface-1)', border: '1px solid var(--primary-border)', aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                  <div style={{ width: 20, height: 20, border: '2px solid var(--primary-border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--primary)' }}>{fileName}</div>
                </div>
              ) : (
                <div style={{ position: 'relative', borderRadius: 16, background: 'var(--surface-1)', border: '1px solid rgba(61,220,255,0.2)', overflow: 'hidden', aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {/* Scan line */}
                  <div style={{ position: 'absolute', left: 0, right: 0, height: 2, background: 'linear-gradient(90deg, transparent, #3DDCFF, transparent)', top: 0, animation: 'scanLine 2.4s ease-in-out infinite', pointerEvents: 'none', zIndex: 1 }} />
                  {/* Corner brackets */}
                  {(['top','bottom'] as const).flatMap(v => (['left','right'] as const).map(h => (
                    <div key={`${v}${h}`} style={{ position: 'absolute', [v]: 14, [h]: 14, width: 20, height: 20, borderTop: v === 'top' ? '2px solid rgba(61,220,255,0.55)' : 'none', borderBottom: v === 'bottom' ? '2px solid rgba(61,220,255,0.55)' : 'none', borderLeft: h === 'left' ? '2px solid rgba(61,220,255,0.55)' : 'none', borderRight: h === 'right' ? '2px solid rgba(61,220,255,0.55)' : 'none' }} />
                  )))}
                  {/* Record / Upload */}
                  <div style={{ display: 'flex', gap: 14, zIndex: 2 }}>
                    <button onClick={startCamera} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 22px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 14, cursor: 'pointer', minWidth: 90 }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
                      <span style={{ fontSize: 10, fontWeight: 800, color: '#F87171', letterSpacing: 0.5, fontFamily: 'var(--font-display)' }}>RECORD</span>
                    </button>
                    <button onClick={() => document.getElementById('vid-upload')?.click()} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 22px', background: 'rgba(61,220,255,0.06)', border: '1px solid rgba(61,220,255,0.25)', borderRadius: 14, cursor: 'pointer', minWidth: 90 }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#3DDCFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      <span style={{ fontSize: 10, fontWeight: 800, color: '#3DDCFF', letterSpacing: 0.5, fontFamily: 'var(--font-display)' }}>UPLOAD</span>
                    </button>
                  </div>
                </div>
              )}
              <input id="vid-upload" type="file" accept="video/*" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleVideoSelect(f); (e.target as HTMLInputElement).value = '' }} />
            </div>
          ) : (
            <div style={{ margin: '12px 20px', background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>Text-based analysis</div>
                <div style={{ fontSize: 11, color: 'var(--sage)', marginTop: 1 }}>Upgrade for real video frame analysis</div>
              </div>
              <button onClick={() => router.push('/pricing')} style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', background: 'none', border: '1px solid var(--primary-border)', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0 }}>Upgrade</button>
            </div>
          )}

          {/* Made / Missed */}
          <div style={{ padding: '16px 20px 4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1.2 }}>Result</div>
              {!kickResult && <span style={{ fontSize: 10, color: '#F87171', fontWeight: 700, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--r-full)', padding: '2px 8px' }}>Required</span>}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {(['made', 'missed'] as const).map(r => {
                const isSelected = kickResult === r
                const isMade = r === 'made'
                return (
                  <button
                    key={r}
                    onClick={() => setKickResult(r)}
                    style={{
                      padding: '18px 10px',
                      minHeight: 64,
                      background: isSelected ? (isMade ? 'rgba(74,222,128,0.1)' : 'rgba(239,68,68,0.09)') : 'var(--surface-1)',
                      border: `2px solid ${isSelected ? (isMade ? '#4ADE80' : '#F87171') : 'var(--border)'}`,
                      borderRadius: 16,
                      cursor: 'pointer',
                      fontFamily: 'var(--font-display)',
                      fontSize: 17,
                      fontWeight: 800,
                      color: isSelected ? (isMade ? '#4ADE80' : '#F87171') : 'var(--text-secondary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                      transition: 'border-color 0.15s, color 0.15s, background 0.15s',
                      animation: isSelected ? (isMade ? 'madeGlow 2s ease-in-out infinite' : 'missedGlow 2s ease-in-out infinite') : 'none',
                      letterSpacing: 0.5,
                    }}
                  >
                    {isMade
                      ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="8 12 11 15 16 9"/></svg>
                      : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                    }
                    {isMade ? 'MADE' : 'MISSED'}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Kick Type */}
          <div style={{ padding: '16px 20px 4px' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 10 }}>Kick Type</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              {([
                { type: 'Field goal', label: 'FIELD\nGOAL', icon: (c: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round"><line x1="12" y1="22" x2="12" y2="10"/><line x1="6" y1="10" x2="18" y2="10"/><line x1="6" y1="10" x2="6" y2="2"/><line x1="18" y1="10" x2="18" y2="2"/></svg> },
                { type: 'Kickoff',    label: 'KICKOFF',     icon: (c: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> },
                { type: 'Punt',       label: 'PUNT',        icon: (c: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20 Q12 3 20 7"/><polyline points="16 4 20 7 17 11"/></svg> },
              ]).map(({ type, icon, label }) => {
                const isSelected = kickType === type
                const iconColor = isSelected ? '#3DDCFF' : 'var(--text-secondary)'
                return (
                  <button
                    key={type}
                    onClick={() => { setKickType(type); setDistance(type === 'Kickoff' ? 55 : type === 'Punt' ? 45 : 40) }}
                    style={{
                      padding: '16px 8px',
                      background: isSelected ? 'rgba(61,220,255,0.1)' : 'var(--surface-1)',
                      border: `2px solid ${isSelected ? '#3DDCFF' : 'var(--border)'}`,
                      borderRadius: 14,
                      cursor: 'pointer',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                      transition: 'border-color 0.15s, background 0.15s',
                      boxShadow: isSelected ? '0 0 18px rgba(61,220,255,0.18)' : 'none',
                    }}
                  >
                    {icon(iconColor)}
                    <span style={{ fontSize: 9, fontWeight: 800, color: iconColor, textTransform: 'uppercase', letterSpacing: 0.8, fontFamily: 'var(--font-display)', textAlign: 'center', lineHeight: 1.3, whiteSpace: 'pre-line' }}>{label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Distance */}
          <div style={{ padding: '16px 20px 4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1.2 }}>{kickType === 'Punt' ? 'Gross Distance' : 'Distance'}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 40, fontWeight: 900, color: '#fff', letterSpacing: -1.5, lineHeight: 1 }}>{distance}<span style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-secondary)', marginLeft: 3 }}>yd</span></div>
            </div>
            <input
              type="range"
              min={10}
              max={maxDistance}
              step={1}
              value={distance}
              onChange={e => setDistance(Number(e.target.value))}
              className="ks-range"
              style={{ backgroundImage: `linear-gradient(to right, #3DDCFF 0%, #3DDCFF ${((distance - 10) / (maxDistance - 10)) * 100}%, #1C1C26 ${((distance - 10) / (maxDistance - 10)) * 100}%, #1C1C26 100%)` }}
            />
          </div>

          {/* Hang Time — slides in/out */}
          <div style={{ overflow: 'hidden', maxHeight: showHangTime ? '120px' : '0px', opacity: showHangTime ? 1 : 0, transition: 'max-height 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.25s ease' }}>
            <div style={{ padding: '16px 20px 4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1.2 }}>Hang Time</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 40, fontWeight: 900, color: '#fff', letterSpacing: -1.5, lineHeight: 1 }}>{hangTime.toFixed(1)}<span style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-secondary)', marginLeft: 3 }}>s</span></div>
              </div>
              <input
                type="range"
                min={2.0}
                max={6.0}
                step={0.1}
                value={hangTime}
                onChange={e => setHangTime(Number(e.target.value))}
                className="ks-range"
                style={{ backgroundImage: `linear-gradient(to right, #3DDCFF 0%, #3DDCFF ${((hangTime - 2) / 4) * 100}%, #1C1C26 ${((hangTime - 2) / 4) * 100}%, #1C1C26 100%)` }}
              />
            </div>
          </div>

          {analyzeError && (
            <div style={{ margin: '0 20px 8px', padding: '12px 16px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--r-md)', fontSize: 13, color: '#F87171' }}>
              {analyzeError}
            </div>
          )}

          {/* Submit */}
          <div style={{ padding: '12px 20px 36px' }}>
            <button
              onClick={handleAnalyzeClick}
              disabled={!kickResult}
              style={{
                position: 'relative',
                overflow: 'hidden',
                width: '100%',
                minHeight: 64,
                padding: '18px',
                background: kickResult
                  ? 'linear-gradient(135deg, rgba(61,220,255,0.18) 0%, rgba(61,220,255,0.06) 50%, rgba(61,220,255,0.16) 100%)'
                  : 'var(--surface-1)',
                border: `2px solid ${kickResult ? '#3DDCFF' : 'var(--border)'}`,
                borderRadius: 18,
                cursor: kickResult ? 'pointer' : 'not-allowed',
                fontFamily: 'var(--font-display)',
                fontSize: 18,
                fontWeight: 800,
                color: kickResult ? '#3DDCFF' : 'var(--text-tertiary)',
                letterSpacing: 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                boxShadow: kickResult ? '0 0 28px rgba(61,220,255,0.18), inset 0 1px 0 rgba(255,255,255,0.08)' : 'none',
                transition: 'border-color 0.25s, color 0.25s, background 0.25s, box-shadow 0.25s',
              }}
            >
              {kickResult && (
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', borderRadius: 16, pointerEvents: 'none' }}>
                  <div style={{ position: 'absolute', top: 0, bottom: 0, width: '35%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)', animation: 'shimmerSlide 2.4s ease-in-out infinite' }} />
                </div>
              )}
              <span style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                {isPro && videoFile && !trimDone ? (
                  <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>Trim Clip First</>
                ) : isPro && videoFile && trimDone ? (
                  <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>Select Frames</>
                ) : (
                  <><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>Analyze Kick</>
                )}
              </span>
            </button>
            {!kickResult && (
              <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>Select Made or Missed to continue</div>
            )}
          </div>
        </div>
      )}

      {/* ── TRIM ── */}
      {step === 'trim' && videoObjectUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 'calc(100vh - 56px)' }}>
          <div style={{ background: '#000', flexShrink: 0 }}>
            <video
              ref={trimVideoRef}
              src={videoObjectUrl}
              style={{ width: '100%', maxHeight: '42vw', objectFit: 'contain', display: 'block' }}
              onLoadedMetadata={() => {
                const dur = trimVideoRef.current?.duration || 0
                setVideoDuration(dur)
                setTrimStart(0)
                setTrimEnd(Math.min(dur, 60))
                const vid = trimVideoRef.current
                if (vid) { vid.currentTime = 0.1; vid.play().then(() => vid.pause()).catch(() => {}) }
              }}
              muted playsInline preload="auto"
            />
          </div>
          <div style={{ flex: 1, padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Trim your clip</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Select the portion of video that shows the kick.</div>
            </div>
            {videoDuration > 0 ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--sage)' }}>{fmtTs(trimStart)} → {fmtTs(trimEnd)}</div>
                  <div style={{ padding: '4px 12px', borderRadius: 'var(--r-full)', background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>{(trimEnd - trimStart).toFixed(1)}s selected</div>
                </div>
                <div ref={trimTrackRef} style={{ position: 'relative', height: 48, cursor: 'crosshair', userSelect: 'none' }}>
                  <div style={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 0, right: 0, height: 6, background: 'var(--surface-2)', borderRadius: 3 }} />
                  <div style={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', height: 6, left: `${(trimStart / videoDuration) * 100}%`, width: `${((trimEnd - trimStart) / videoDuration) * 100}%`, background: 'var(--primary)', borderRadius: 3, boxShadow: '0 0 10px var(--primary-glow)' }} />
                  <div onMouseDown={e => { e.preventDefault(); draggingHandle.current = 'start' }} onTouchStart={e => { e.preventDefault(); draggingHandle.current = 'start' }} style={{ position: 'absolute', top: '50%', transform: 'translateX(-50%) translateY(-50%)', left: `${(trimStart / videoDuration) * 100}%`, width: 20, height: 36, background: 'var(--primary)', borderRadius: 5, cursor: 'ew-resize', boxShadow: '0 0 12px var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ width: 2, height: 16, background: 'rgba(0,0,0,0.4)', borderRadius: 1 }} />
                  </div>
                  <div onMouseDown={e => { e.preventDefault(); draggingHandle.current = 'end' }} onTouchStart={e => { e.preventDefault(); draggingHandle.current = 'end' }} style={{ position: 'absolute', top: '50%', transform: 'translateX(-50%) translateY(-50%)', left: `${(trimEnd / videoDuration) * 100}%`, width: 20, height: 36, background: 'var(--primary)', borderRadius: 5, cursor: 'ew-resize', boxShadow: '0 0 12px var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ width: 2, height: 16, background: 'rgba(0,0,0,0.4)', borderRadius: 1 }} />
                  </div>
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--sage)', fontSize: 13 }}>Loading video...</div>
            )}
            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                className="btn-primary"
                onClick={() => {
                  setTrimDone(true)
                  setPhaseCaptures(Array(6).fill(null))
                  setActivePhase(0)
                  setFrameTimeDisplay(trimStartRef.current)
                  setStep('frames')
                }}
                style={{ fontFamily: 'var(--font-display)', fontSize: 16, letterSpacing: 0.3 }}
              >
                Use this clip →
              </button>
              <button
                onClick={() => { setStep('form') }}
                style={{ background: 'none', border: 'none', color: 'var(--sage)', fontSize: 13, padding: '8px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}
              >
                ← Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── FRAMES ── */}
      {step === 'frames' && videoObjectUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 'calc(100vh - 56px)' }}>
          <div style={{ background: '#000', flexShrink: 0 }}>
            <video
              ref={frameVideoRef}
              src={videoObjectUrl}
              muted playsInline preload="auto"
              style={{ width: '100%', maxHeight: '42vw', objectFit: 'contain', display: 'block' }}
              onLoadedMetadata={() => {
                const vid = frameVideoRef.current
                if (vid) { vid.currentTime = trimStartRef.current; setFrameTimeDisplay(trimStartRef.current); vid.play().then(() => vid.pause()).catch(() => {}) }
              }}
              onTimeUpdate={() => { if (frameVideoRef.current) setFrameTimeDisplay(frameVideoRef.current.currentTime) }}
            />
          </div>
          <div style={{ flex: 1, padding: '20px', display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 3 }}>Step {activePhase + 1} of 6</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>{PHASES[activePhase]}</div>
              </div>
              {phaseCaptures.some(c => c !== null) && (
                <button onClick={() => setStep('review')} style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-full)', padding: '6px 14px', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0, marginTop: 2 }}>Review →</button>
              )}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{PHASE_DESCRIPTIONS[PHASES[activePhase]]}</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {PHASES.map((_, i) => {
                const cap = phaseCaptures[i]
                const isDone = cap !== null; const isActive = i === activePhase
                return (
                  <div key={i} style={{ height: 6, width: isActive ? 24 : 6, borderRadius: 3, background: isDone ? (cap.skipped ? 'var(--border)' : 'var(--primary)') : isActive ? 'var(--primary)' : 'var(--surface-2)', border: `1px solid ${isActive ? 'var(--primary)' : isDone ? 'transparent' : 'var(--border)'}`, transition: 'all 0.25s ease' }} />
                )
              })}
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>{fmtTs(frameTimeDisplay)}</span>
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>clip: {fmtTs(trimStart)} → {fmtTs(trimEnd > trimStart ? trimEnd : videoDuration || 0)}</span>
              </div>
              <input type="range" min={trimStart} max={trimEnd > trimStart ? trimEnd : (videoDuration || 10)} step={0.033} value={frameTimeDisplay}
                onChange={e => { const t = Number(e.target.value); if (frameVideoRef.current) frameVideoRef.current.currentTime = t; setFrameTimeDisplay(t) }}
                style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer', height: 24 }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6 }}>
              {[{ label: '← 0.1s', delta: -0.1 }, { label: '← 1f', delta: -0.033 }, { label: '1f →', delta: 0.033 }, { label: '0.1s →', delta: 0.1 }].map(({ label, delta }) => (
                <button key={label} onClick={() => stepFrameInSelector(delta)} style={{ padding: '10px 4px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', fontSize: 11, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', fontFamily: 'var(--font-mono)' }}>{label}</button>
              ))}
            </div>
            <div style={{ marginTop: 'auto', display: 'flex', gap: 8 }}>
              {activePhase > 0 && (
                <button onClick={redoPhase} style={{ padding: '12px 14px', background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0 }}>← Back</button>
              )}
              <button onClick={skipPhase} style={{ padding: '12px 14px', background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0 }}>Skip</button>
              <button onClick={capturePhaseFrame} style={{ flex: 1, padding: '12px 14px', background: 'var(--primary)', border: 'none', borderRadius: 'var(--r-md)', fontSize: 14, fontWeight: 700, color: '#000', cursor: 'pointer', fontFamily: 'var(--font-display)', letterSpacing: 0.3 }}>Confirm this frame →</button>
            </div>
          </div>
        </div>
      )}

      {/* ── REVIEW ── */}
      {step === 'review' && (
        <div className="scroll-body" style={{ padding: '24px 20px 100px' }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Review Your Frames</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>Tap any frame to redo it. When you're satisfied, get your AI analysis.</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
            {PHASES.map((phase, i) => {
              const cap = phaseCaptures[i]
              if (!cap) return (
                <div key={i} style={{ aspectRatio: '16/9', background: 'var(--surface-1)', border: '1px dashed var(--border)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 8 }}>
                  <div style={{ fontSize: 8, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700, textAlign: 'center' }}>{phase}</div>
                  <div style={{ fontSize: 8, color: 'var(--text-tertiary)' }}>not set</div>
                </div>
              )
              if (cap.skipped) return (
                <button key={i} onClick={() => redoPhaseAt(i)} style={{ aspectRatio: '16/9', background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 8, cursor: 'pointer' }}>
                  <div style={{ fontSize: 8, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700, textAlign: 'center' }}>{phase}</div>
                  <div style={{ fontSize: 8, color: 'var(--text-tertiary)' }}>skipped · redo</div>
                </button>
              )
              return (
                <button key={i} onClick={() => redoPhaseAt(i)} style={{ position: 'relative', aspectRatio: '16/9', border: '2px solid var(--primary-border)', borderRadius: 'var(--r-md)', overflow: 'hidden', cursor: 'pointer', background: '#000', padding: 0, display: 'block' }}>
                  <img src={cap.thumbnailDataUrl} alt={phase} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(0,0,0,0.9))', padding: '14px 5px 4px' }}>
                    <div style={{ fontSize: 8, fontWeight: 700, color: '#fff', textTransform: 'uppercase', letterSpacing: 0.5 }}>{phase}</div>
                  </div>
                  <div style={{ position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {cap.analyzing
                      ? <div style={{ width: 8, height: 8, border: '1.5px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                      : cap.analysis
                        ? <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                        : <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    }
                  </div>
                </button>
              )
            })}
          </div>
          {(() => {
            const confirmed = phaseCaptures.filter(c => c && !c.skipped).length
            const skipped = phaseCaptures.filter(c => c && c.skipped).length
            return <div style={{ fontSize: 12, color: 'var(--sage)', marginBottom: 24 }}>{confirmed} frame{confirmed !== 1 ? 's' : ''} ready{skipped > 0 ? ` · ${skipped} skipped` : ''}</div>
          })()}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {analyzeError && (
              <div style={{ padding: '12px 16px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--r-md)', fontSize: 13, color: '#F87171', lineHeight: 1.5 }}>{analyzeError}</div>
            )}
            <button
              className="btn-primary"
              onClick={analyze}
              disabled={phaseCaptures.filter(c => c && !c.skipped).length === 0}
              style={{ fontFamily: 'var(--font-display)', fontSize: 16, letterSpacing: 0.3, opacity: phaseCaptures.filter(c => c && !c.skipped).length === 0 ? 0.4 : 1 }}
            >
              Get My Analysis →
            </button>
            <button
              onClick={() => { const lastCaptured = phaseCaptures.reduce((acc, c, i) => c !== null ? i : acc, -1); setActivePhase(Math.max(0, lastCaptured)); setStep('frames') }}
              style={{ background: 'none', border: 'none', color: 'var(--sage)', fontSize: 13, padding: '8px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}
            >
              ← Back to frame selection
            </button>
          </div>
        </div>
      )}

      {/* ── LOADING ── */}
      {step === 'loading' && (
        <div style={{ padding: '40px 20px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
          {/* Pulsing reticle */}
          <div style={{ animation: 'pulse-glow 1.4s ease-in-out infinite' }}>
            <svg width="52" height="52" viewBox="0 0 52 52" fill="none" stroke="var(--primary)" strokeLinecap="round">
              <circle cx="26" cy="26" r="22" strokeWidth="1" opacity="0.25"/>
              <circle cx="26" cy="26" r="14" strokeWidth="1.5"/>
              <circle cx="26" cy="26" r="4" fill="var(--primary)" stroke="none"/>
              <line x1="26" y1="2" x2="26" y2="10" strokeWidth="1.5"/>
              <line x1="26" y1="42" x2="26" y2="50" strokeWidth="1.5"/>
              <line x1="2" y1="26" x2="10" y2="26" strokeWidth="1.5"/>
              <line x1="42" y1="26" x2="50" y2="26" strokeWidth="1.5"/>
            </svg>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Analyzing your kick</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {slideshowFrames.length > 0
                ? `Reviewing ${slideshowFrames.length} frames with your AI coach...`
                : 'AI coach is reviewing your technique...'}
            </div>
          </div>

          {/* Progress bar */}
          <div style={{ width: '100%', height: 4, background: 'var(--surface-2)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ height: '100%', background: 'linear-gradient(90deg, var(--primary), #60A5FA)', borderRadius: 2, width: `${Math.min(100, (loadStep / STEPS.length) * 100)}%`, transition: 'width 0.8s ease' }} />
          </div>

          {/* Steps */}
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {STEPS.map((s, i) => {
              const isDone = loadStep > i; const isActive = loadStep === i
              return (
                <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', background: isDone ? 'rgba(61,220,255,0.04)' : 'var(--surface-1)', border: `1px solid ${isDone ? 'rgba(61,220,255,0.2)' : isActive ? 'var(--primary-border)' : 'var(--border)'}`, borderRadius: 'var(--r-lg)', opacity: i > loadStep + 1 ? 0.3 : 1, transform: isActive ? 'scale(1.01)' : 'scale(1)', transition: 'all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: isDone ? 'rgba(61,220,255,0.15)' : isActive ? 'rgba(61,220,255,0.08)' : 'var(--surface-2)', border: `1px solid ${isDone || isActive ? 'var(--primary-border)' : 'var(--border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {isDone
                      ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      : <span style={{ color: 'var(--primary)', display: 'flex' }}>{STEP_ICONS[i]}</span>}
                  </div>
                  <div style={{ flex: 1, fontSize: 14, fontWeight: 600, color: isDone || isActive ? 'var(--text)' : 'var(--text-secondary)' }}>{s.label}</div>
                  {isActive && <div style={{ width: 14, height: 14, border: '2px solid var(--primary-border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />}
                  {isDone && <span style={{ fontSize: 10, color: 'var(--primary)', fontWeight: 700, letterSpacing: 0.5, flexShrink: 0 }}>DONE</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── RESULT ── */}
      {step === 'result' && result && (
        <div className="scroll-body" style={{ paddingBottom: 0 }}>
          <style>{`
            @keyframes badgeIn {
              0%   { opacity: 0; transform: translateY(-12px) scale(0.9); }
              70%  { transform: translateY(2px) scale(1.03); opacity: 1; }
              100% { transform: translateY(0) scale(1); opacity: 1; }
            }
            @keyframes scoreBurst {
              0%   { transform: scale(1); }
              30%  { transform: scale(1.12); }
              60%  { transform: scale(0.97); }
              100% { transform: scale(1); }
            }
            @keyframes chipIn {
              0%   { opacity: 0; transform: translateY(8px); }
              100% { opacity: 1; transform: translateY(0); }
            }
          `}</style>

          {/* Phase 1: Tier badge */}
          <div style={{ padding: '28px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: revealPhase >= 1 ? 1 : 0, transform: revealPhase >= 1 ? 'none' : 'translateY(-8px)', transition: 'opacity 0.4s ease, transform 0.4s ease', animation: revealPhase === 1 ? 'badgeIn 0.6s cubic-bezier(0.34,1.56,0.64,1) forwards' : 'none' }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{kickType} · {distance} yd{showHangTime ? ` · ${hangTime.toFixed(1)}s` : ''}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{getTier(result.ovr ?? result.score ?? 0)}</div>
                {kickResult && (
                  kickResult === 'made'
                    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="8 12 11 15 16 9"/></svg>
                    : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                )}
              </div>
            </div>
            <GoalpostOVR ovr={result.ovr ?? result.score ?? 0} tier={getTier(result.ovr ?? result.score ?? 0)} size="lg" />
          </div>

          {/* Phase 2: Score */}
          <div style={{ padding: '16px 20px 0', opacity: revealPhase >= 2 ? 1 : 0, transition: 'opacity 0.3s ease' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              <div
                style={{
                  fontFamily: 'var(--font-mono)', fontSize: 72, fontWeight: 900, lineHeight: 1,
                  color: ac(result.ovr ?? result.score ?? 0),
                  letterSpacing: -2,
                }}
              >
                {result.ovr ?? result.score ?? 0}
              </div>
              <div style={{ paddingBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>OVR</div>
              </div>
            </div>
          </div>

          {/* Phase 3: Attribute chips */}
          <div style={{ display: 'flex', gap: 6, margin: '16px 20px 0', overflow: 'hidden' }}>
            {[
              { label: 'POW', value: result.powerScore },
              { label: 'TEC', value: result.techniqueScore },
              { label: 'APP', value: result.approachAttr },
              { label: 'PLT', value: result.plantAttr },
              { label: 'FWD', value: result.hipAttr },
              { label: 'FLW', value: result.followAttr },
              { label: 'CON', value: result.contactAttr },
            ].map(({ label, value }, i) => (
              <div key={label} style={{ flex: 1, background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 2px', textAlign: 'center', opacity: i < revealedCount ? 1 : 0, transform: i < revealedCount ? 'none' : 'translateY(8px)', transition: 'opacity 0.3s ease, transform 0.3s ease' }}>
                <div style={{ fontSize: 17, fontWeight: 900, color: ac(value ?? 0), lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value ?? '—'}</div>
                <div style={{ fontSize: 8, color: 'var(--text-secondary)', letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 3 }}>{label}</div>
              </div>
            ))}
          </div>

          {/* Phase 4: Technique breakdown */}
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1.2, padding: '20px 20px 12px', opacity: revealPhase >= 4 ? 1 : 0, transition: 'opacity 0.3s ease' }}>Technique Breakdown</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 20px' }}>
            {(techAreas as [string, any][]).map(([label, area], i) => {
              const revealed = i < techRevealed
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
                    {area?.feedback && <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{area.feedback}</p>}
                  </div>
                  {(isFixThis || isNeedsWork) && (
                    <>
                      <button
                        onClick={() => { if (isPro) { router.push('/coach-chat') } else { setExpandedUpgrade(expandedUpgrade === i ? null : i) } }}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 20px', borderTop: `1px solid ${borderColor}`, background: isFixThis ? 'rgba(239,68,68,0.05)' : 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)' }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={isFixThis ? '#F87171' : '#FBBF24'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                        <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: isFixThis ? '#F87171' : '#FBBF24' }}>How to fix this →</span>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: (!isPro && expandedUpgrade === i) ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}><path d="M9 18l6-6-6-6"/></svg>
                      </button>
                      {!isPro && expandedUpgrade === i && (
                        <div style={{ padding: '14px 20px 16px', borderTop: `1px solid ${borderColor}`, background: 'var(--surface-2)' }}>
                          <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600, marginBottom: 8 }}>Get a personalized fix from your AI coach</div>
                          <div style={{ fontSize: 12, color: 'var(--sage)', marginBottom: 12, lineHeight: 1.5 }}>Your AI Coach can give you specific drills and technique corrections for this area.</div>
                          <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ fontSize: 13, padding: '10px 16px', width: 'auto' }}>Upgrade to Pro →</button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>

          {/* Phase 5: AI Feedback + Frame slideshow */}
          <div style={{ opacity: revealPhase >= 5 ? 1 : 0, transform: revealPhase >= 5 ? 'none' : 'translateY(16px)', transition: 'opacity 0.4s ease, transform 0.4s ease' }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1.2, padding: '20px 20px 12px' }}>AI Feedback</div>
            <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.04)', padding: '20px', marginBottom: 12 }}>
              <div style={{ fontSize: 10, color: '#F87171', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>{result.topFix} — fix this first</div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{result.topFixDetail}</p>
            </div>
            <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid var(--primary-border)', background: 'var(--primary-subtle)', padding: '20px', marginBottom: 20 }}>
              <div style={{ fontSize: 10, color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>{result.strength} — your strength</div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{result.strengthDetail}</p>
            </div>

            {/* Frame slideshow */}
            {slideshowFrames.length > 0 && slideshowFrames.some(c => c.analysis) && (
              <div style={{ marginBottom: 4 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1.2, padding: '0 20px 10px' }}>Frame Analysis</div>
                <div style={{ position: 'relative', background: '#000', overflow: 'hidden' }}
                  onTouchStart={e => { touchStartX.current = e.touches[0].clientX }}
                  onTouchEnd={e => {
                    const dx = touchStartX.current - e.changedTouches[0].clientX
                    if (Math.abs(dx) > 48) {
                      if (dx > 0 && slideshowIndex < slideshowFrames.length - 1) setSlideshowIndex(i => i + 1)
                      if (dx < 0 && slideshowIndex > 0) setSlideshowIndex(i => i - 1)
                    }
                  }}
                >
                  <img key={slideshowIndex} src={slideshowFrames[slideshowIndex]?.thumbnailDataUrl} alt={slideshowFrames[slideshowIndex]?.phase} style={{ width: '100%', height: '56vw', maxHeight: 300, objectFit: 'contain', display: 'block' }} />
                  <div style={{ position: 'absolute', top: 10, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 5, pointerEvents: 'none' }}>
                    {slideshowFrames.map((_, i) => (
                      <div key={i} onClick={() => setSlideshowIndex(i)} style={{ width: i === slideshowIndex ? 20 : 6, height: 6, borderRadius: 3, background: i === slideshowIndex ? '#fff' : 'rgba(255,255,255,0.38)', transition: 'all 0.2s ease', cursor: 'pointer', pointerEvents: 'all' }} />
                    ))}
                  </div>
                  <div style={{ position: 'absolute', top: 10, right: 14, fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.65)', fontWeight: 700, background: 'rgba(0,0,0,0.45)', padding: '2px 7px', borderRadius: 4 }}>{slideshowIndex + 1} / {slideshowFrames.length}</div>
                  {slideshowIndex > 0 && (
                    <button onClick={() => setSlideshowIndex(i => i - 1)} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.18)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                    </button>
                  )}
                  {slideshowIndex < slideshowFrames.length - 1 && (
                    <button onClick={() => setSlideshowIndex(i => i + 1)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.18)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                    </button>
                  )}
                </div>
                {(() => {
                  const cap = slideshowFrames[slideshowIndex]
                  const pa = cap?.analysis
                  if (!cap || !pa) return <div style={{ padding: '16px 20px', fontSize: 13, color: 'var(--sage)' }}>Analysis unavailable for this frame.</div>
                  const ratingColor = pa.rating === 'Good' ? '#4ADE80' : pa.rating === 'Fix this' ? '#F87171' : '#FBBF24'
                  const ratingBg = pa.rating === 'Good' ? 'rgba(74,222,128,0.12)' : pa.rating === 'Fix this' ? 'rgba(239,68,68,0.12)' : 'rgba(251,191,36,0.12)'
                  const ratingBorder = pa.rating === 'Good' ? 'rgba(74,222,128,0.28)' : pa.rating === 'Fix this' ? 'rgba(239,68,68,0.28)' : 'rgba(251,191,36,0.28)'
                  return (
                    <div style={{ background: 'var(--surface-1)', borderTop: '1px solid var(--border)', padding: '16px 20px 22px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                        <div>
                          <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 700, color: 'var(--text)', lineHeight: 1.1 }}>{cap.phase}</div>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--sage)', marginTop: 2 }}>{fmtTs(cap.timestampSec)}</div>
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 700, color: ratingColor, background: ratingBg, border: `1px solid ${ratingBorder}`, borderRadius: 'var(--r-full)', padding: '4px 12px' }}>{pa.rating || 'Good'}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div>
                          <div style={{ fontSize: 9, fontWeight: 700, color: '#4ADE80', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 5 }}>Looks Correct</div>
                          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{pa.whatLooksCorrect}</p>
                        </div>
                        <div>
                          <div style={{ fontSize: 9, fontWeight: 700, color: '#FBBF24', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 5 }}>Needs Work</div>
                          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{pa.whatNeedsWork}</p>
                        </div>
                        <div style={{ background: 'rgba(61,220,255,0.06)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-md)', padding: '12px 14px' }}>
                          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 5 }}>Fix</div>
                          <p style={{ fontSize: 13, color: '#fff', lineHeight: 1.65, margin: 0 }}>{pa.actionableFix}</p>
                        </div>
                      </div>
                    </div>
                  )
                })()}
                <div style={{ height: 12 }} />
              </div>
            )}

            {/* Video player */}
            {videoObjectUrl && (
              <div style={{ padding: '0 20px 20px' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sage)', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 10 }}>Your Kick</div>
                <video ref={resultVideoRef} src={videoObjectUrl} controls playsInline style={{ width: '100%', borderRadius: 'var(--r-lg)', display: 'block', background: '#000' }} />
              </div>
            )}
          </div>

          {/* Phase 6: Action buttons */}
          <div style={{ padding: '0 20px 32px', opacity: revealPhase >= 6 ? 1 : 0, transform: revealPhase >= 6 ? 'none' : 'translateY(12px)', transition: 'opacity 0.4s ease, transform 0.4s ease' }}>
            {saved && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--primary)', marginBottom: 14, justifyContent: 'center' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                Saved to My Kicks
              </div>
            )}
            {/* Share button */}
            {saved && (
              <button
                onClick={() => {
                  const tier = getTier(result.ovr ?? result.score ?? 0)
                  const text = `${kickResult === 'made' ? '✅' : kickResult === 'missed' ? '❌' : ''} ${distance} yd ${kickType} — OVR ${result.ovr ?? result.score} (${tier}) | KickSensei`
                  navigator.clipboard.writeText(text).then(() => { setCopiedShare(true); setTimeout(() => setCopiedShare(false), 2500) }).catch(() => {})
                }}
                style={{ width: '100%', padding: '14px', background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', fontSize: 14, fontWeight: 700, color: copiedShare ? '#4ADE80' : 'var(--text)', cursor: 'pointer', fontFamily: 'var(--font-display)', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, transition: 'color 0.2s, border-color 0.2s', borderColor: copiedShare ? 'rgba(74,222,128,0.4)' : 'var(--border)' }}
              >
                {copiedShare
                  ? <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Copied!</>
                  : <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg> Share Result</>
                }
              </button>
            )}
            <button className="btn-ghost" onClick={reset} style={{ marginBottom: 8 }}>Analyze another kick</button>
            <button className="btn-ghost" onClick={() => router.push('/kicks')}>View My Kicks</button>
          </div>
        </div>
      )}

      {(newBadges.length > 0 || showGoat) && (
        <BadgeCelebration badges={newBadges} goat={showGoat} onDismiss={() => { setNewBadges([]); setShowGoat(false) }} />
      )}
      </AppShell>
    </div>
  )
}
export const dynamic = 'force-dynamic'
