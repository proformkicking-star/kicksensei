'use client'
import Glyph from '@/components/ui/Glyph'
import { kickVideoProps } from '@/lib/videoPreview'
import { CheckpointThumbs, type KickFrame } from '@/components/CheckpointFrames'
import AIVisionOverlay, { AIVisionToggle, useAIVisionSetting } from '@/components/AIVisionOverlay'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { syncBadges, seedBadgesIfNeeded, type BadgeDef } from '@/lib/badges'
import BadgeCelebration from '@/components/BadgeCelebration'
import AppShell from '@/components/AppShell'
import GoalpostOVR from '@/components/GoalpostOVR'
import { getTier, formScoreColor } from '@/lib/kicker'
import { FREE_VIDEO_TRIAL, PAID_PLANS, hasVideoAnalysis, planLabel } from '@/lib/plans'
import { MOMENTS, MOMENT_DESCRIPTIONS, VIEWS, VIEW_LABEL, teeInches, type ApproachSteps, type View } from '@/lib/checks'
import { celebrationFor, type Celebration } from '@/lib/celebration'
import { latestTopFixKey } from '@/lib/attributeScores'
import ScoreReveal from '@/components/ScoreReveal'
import { isBreakdownAnalysis, type BreakdownAnalysis } from '@/lib/breakdown'
import { insertKick } from '@/lib/kickRow'
import { packPose } from '@/lib/pose'
import { detectKickerPose, poseLoadState, preloadPose, subscribePoseLoad, type PoseLoadState, type PoseResult } from '@/lib/poseClient'
import { cameraMovedBetween, findContactFrame, seekVideo } from '@/lib/videoFrames'
import { contactPoseProblem, timingIssues, type FramePoint } from '@/lib/momentChecks'
import { AttributeChips, AttributeCards, UnlockTips } from '@/components/AttributeBreakdown'
import { makeThumbnail, pickThumbnailCapture, uploadKickThumbnail } from '@/lib/thumbnail'
import { setKickFavorite, showToast } from '@/lib/favorites'
import FavoriteStar from '@/components/FavoriteStar'
import BestResults, { BestResultsSheet, openBestResults } from '@/components/BestResults'
import KickResultCard from '@/components/KickResultCard'
import ScoreInfo from '@/components/ScoreInfo'
import { KID } from '@/lib/scoreExplanations'

// Field goal only for launch. Kickoff and punt are switched off, not deleted: their
// evaluation code is kept. Add 'Kickoff' / 'Punt' back here to offer them again.
const OFFERED_KICK_TYPES = ['Field goal']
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
// The moments the kicker marks in each clip (Coach Mike's technique reference, in kick order).
const PHASES = MOMENTS
const PHASE_DESCRIPTIONS: Record<string, string> = MOMENT_DESCRIPTIONS
const N_PHASES = PHASES.length
const TEE_KEY = 'ks-tee-height'
const STEPS_KEY = 'ks-approach-steps'
const FIRST_STEP_IDX = (MOMENTS as readonly string[]).indexOf('First Step')
// Vercel refuses request bodies over 4.5 MB. Two clips (up to 14 frames) can pass that at full
// size, so frames are re-encoded smaller until the request fits this budget (characters of JSON).
const BODY_BUDGET_CHARS = 3_800_000
const SHRINK_STEPS: [number, number][] = [[1024, 0.72], [896, 0.68], [768, 0.65], [640, 0.6]]

/** A frame re-encoded as JPEG with its long side at most maxSide px (never upscaled). */
function shrinkDataUrl(dataUrl: string, maxSide: number, quality: number): Promise<string> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const cx = c.getContext('2d')
      if (!cx) { resolve(dataUrl); return }
      cx.drawImage(img, 0, 0, c.width, c.height)
      const out = c.toDataURL('image/jpeg', quality)
      resolve(out.length < dataUrl.length ? out : dataUrl)
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}
/** Tee heights offered, in inches (0 = no tee). 3-in. tees aren't used anymore. */
const TEE_HEIGHTS = [0, 0.5, 1, 2]
const CONTACT_IDX = PHASES.indexOf('Contact')

type PhaseCapture = {
  phase: string
  /** "Filmed from" of the clip this frame came from. */
  view: View
  timestampSec: number
  thumbnailDataUrl: string
  /** Larger frame sent to the AI (max 1024px long side, JPEG 80%). Not saved to the DB. */
  analysisDataUrl: string
  analysis: { whatLooksCorrect: string; whatNeedsWork: string; actionableFix: string; rating: string } | null
  analyzing: boolean
  skipped: boolean
  /** First Step of a 2-step kicker: not part of the approach, so never marked. */
  notInApproach?: boolean
  /** Contact only: where the kicker tapped the ball (0..1 of the frame). */
  ball?: FramePoint
  /** Body points found on the frame: side Contact and Plant Skip before the analysis (javelin, plant skip),
   *  every other frame in the background after it (AI Vision overlay). */
  pose?: PoseResult
  /** Plant Skip only: the camera moved after contact. */
  cameraMoved?: boolean
}

/** The first clip, set aside while the kicker adds a clip from the other view. */
type StashedClip = { file: File; objectUrl: string; thumbnail: string | null; view: View; captures: (PhaseCapture | null)[]; trimStart: number; trimEnd: number }

/** Phase label the API uses for a frame: "Contact", or "Contact (Side)" when both views were filmed. */
/** Moments when the kicker is at the ball: body points are looked for around the tapped ball first. */
const NEAR_BALL_PHASES = ['Backswing Top', 'High Leg', 'Plant Skip']

const tipLabel = (c: { phase: string; view: View }, twoViews: boolean) => twoViews ? `${c.phase} (${VIEW_LABEL[c.view]})` : c.phase

type SaveJob = {
  kickId: string
  row: Record<string, unknown>
  analysis: any
  mainVideo: File | null
  /** With two clips: the other clip (Back when the main one is Side). */
  secondVideo: File | null
  mainView: View | null
  secondView: View | null
  captures: PhaseCapture[]
  frames: PhaseCapture[]
  twoViews: boolean
  videoUrl?: string | null
  videoUrl2?: string | null
  thumbnailUrl?: string | null
  inserted?: boolean
  /** AI Vision body points, found in the background after the result shows. */
  poses?: Promise<void>
  frameRows?: Record<string, unknown>[]
  framesSaved?: boolean
}

export default function Analyze() {
  const router = useRouter()

  // Auth
  const [userId, setUserId] = useState<string | null>(null)
  const [profile, setProfile] = useState<any>(null)

  // Form fields
  const [kickType, setKickType] = useState('Field goal')
  // Optional result details: blank by default, never sent to the AI, never scored.
  // "Filmed from" of the current clip: the only source of camera-view information for the analysis.
  const [clipView, setClipView] = useState<View | null>(null)
  // First clip, kept while a second clip (other view) is added.
  const [firstClip, setFirstClip] = useState<StashedClip | null>(null)
  // Tee height in inches (null = not given). Defaults to the last one used.
  const [teeHeight, setTeeHeight] = useState<number | null>(null)
  // 3-step (first step, touch step, plant) or 2-step (touch step, plant). Defaults to the last one used.
  const [approachSteps, setApproachSteps] = useState<ApproachSteps>(3)
  // Leg length + kicking foot from the profile (read separately; see the auth effect).
  const [bodyInputs, setBodyInputs] = useState<{ leg: number | null; foot: string | null } | null>(null)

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
  const [phaseCaptures, setPhaseCaptures] = useState<(PhaseCapture | null)[]>(Array(N_PHASES).fill(null))
  // All frames (both clips) with their tips, for the results slideshow.
  const [resultCaptures, setResultCaptures] = useState<PhaseCapture[]>([])
  const [activePhase, setActivePhase] = useState(0)
  const [frameTimeDisplay, setFrameTimeDisplay] = useState(0)
  // Contact snap: the kicker taps the ball, the app finds the frame where it's hit, the kicker confirms.
  const [ball, setBall] = useState<FramePoint | null>(null)
  const [snap, setSnap] = useState<{ status: 'tap' | 'searching' | 'confirm' | 'manual'; framePeriod: number; message?: string }>({ status: 'manual', framePeriod: 1 / 30 })
  const [poseWarn, setPoseWarn] = useState<{ message: string; capture: PhaseCapture } | null>(null)
  const [checkingPose, setCheckingPose] = useState(false)
  const [poseLoad, setPoseLoad] = useState<PoseLoadState | null>(null)

  // Slideshow (result step)
  const [slideshowIndex, setSlideshowIndex] = useState(0)
  // AI Vision overlay on/off (remembered on this device; on by default).
  const [aiVision, toggleAiVision] = useAIVisionSetting()
  const touchStartX = useRef(0)

  // Save / result state
  const [saved, setSaved] = useState(false)
  const [tipsSheet, setTipsSheet] = useState(false)
  const [savedKickId, setSavedKickId] = useState<string | null>(null)
  // The last analysed kick waiting to be saved, so Try again never pays for a new analysis.
  const saveJobRef = useRef<SaveJob | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [framesFailed, setFramesFailed] = useState(false)
  const [retryingFrames, setRetryingFrames] = useState(false)
  const [retryingSave, setRetryingSave] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)
  useEffect(() => { setIsFavorite(false) }, [savedKickId])
  function toggleResultFavorite() {
    if (!userId || !savedKickId) return
    const next = !isFavorite
    setIsFavorite(next)
    setKickFavorite(sb, userId, savedKickId, next).then(ok => { if (!ok) { setIsFavorite(!next); showToast("Couldn't save, try again") } })
  }
  const [revealPhase, setRevealPhase] = useState(0)
  // Score Reveal: confetti reasons for this result, and whether the count-up has finished.
  const [celebration, setCelebration] = useState<Celebration>({ personalBest: false, fixedName: null })
  const [scoreRevealed, setScoreRevealed] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [techRevealed, setTechRevealed] = useState(0)
  const [expandedUpgrade, setExpandedUpgrade] = useState<number | null>(null)
  const [analyzeError, setAnalyzeError] = useState<string | null>(null)
  // The login expired: the analysis was refused (401) and the kicker must sign in again.
  const [needsSignIn, setNeedsSignIn] = useState(false)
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
  const isPro = hasVideoAnalysis(profile?.plan)
  // Free plan: one real video analysis to try it. 'unknown' until read; 'unavailable' if it can't be read.
  const [freeVideo, setFreeVideo] = useState<'unknown' | 'available' | 'used' | 'unavailable'>('unknown')
  const canVideo = isPro || freeVideo === 'available'

  // Start loading body tracking as soon as a Pro kicker picks a clip: the model (about 9 MB)
  // downloads once and is then kept on the phone. It checks the Contact frame and measures the javelin.
  useEffect(() => {
    if (canVideo && videoFile && clipView) preloadPose().catch(() => {})
  }, [canVideo, videoFile, clipView])
  useEffect(() => subscribePoseLoad(setPoseLoad), [])
  // Arriving at Contact: ask for a tap on the ball (punts: mark it by hand), then confirm.
  useEffect(() => {
    if (step !== 'frames' || activePhase !== CONTACT_IDX) return
    setPoseWarn(null)
    setSnap({ status: kickType === 'Punt' ? 'manual' : 'tap', framePeriod: 1 / 30 })
    // The tap and the search start from the Backswing Top frame (ball still on the tee).
    const top = phaseCaptures[CONTACT_IDX - 1]
    const vid = frameVideoRef.current
    if (vid && top && !top.skipped) { seekVideo(vid, top.timestampSec); setFrameTimeDisplay(top.timestampSec) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, activePhase, kickType])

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
      seedBadgesIfNeeded(sb, uid)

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
          const planRank = (p: string) => ['pro', 'elite', 'unlimited'].indexOf(p)
          if (planRank(healedPlan) > planRank(currentPlan)) {
            setProfile((prev: any) => prev ? { ...prev, plan: healedPlan, analyses_limit: healed.analyses_limit ?? prev.analyses_limit } : prev)
          }
        })
        .catch(() => {})

      // The monthly reset itself happens on the server (/api/analyze); here it only affects what's shown.
      if (prof?.plan_reset_date && new Date() > new Date(prof.plan_reset_date)) {
        prof = { ...prof, analyses_used: 0 }
      }
      const isPaidPlan = PAID_PLANS.includes(prof?.plan || '')
      const isUnlimited = isPaidPlan || prof?.analyses_limit === null || prof?.analyses_limit >= 999999
      if (!isUnlimited && prof?.analyses_used >= prof?.analyses_limit) { router.push('/pricing'); return }
      setProfile(prof)
      // Free plan: has the one video analysis been used? (Only the server can mark it used.)
      if (!hasVideoAnalysis(prof?.plan) && FREE_VIDEO_TRIAL) {
        const { data: trial, error: trialErr } = await sb.from('free_video_trials').select('used_at').eq('user_id', uid).maybeSingle()
        setFreeVideo(trialErr ? 'unavailable' : trial ? 'used' : 'available')
      }
      const { data: body, error: bodyErr } = await sb.from('profiles').select('leg_length_in, kicking_foot').eq('id', uid).maybeSingle()
      setBodyInputs(bodyErr ? { leg: null, foot: null } : { leg: body?.leg_length_in ?? null, foot: body?.kicking_foot ?? null })
    })
    // 3-in. tees are no longer offered: a remembered 3 in. (or more) becomes 2 in.
    try { const t = localStorage.getItem(TEE_KEY); if (t !== null && t !== '' && Number.isFinite(Number(t))) setTeeHeight(Math.min(2, Math.max(0, Number(t)))) } catch {}
    try { const s = localStorage.getItem(STEPS_KEY); if (s === '2' || s === '3') setApproachSteps(Number(s) as ApproachSteps) } catch {}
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
    setScoreRevealed(false)
    // The score build-up and count-up take about 2.2 s, so the later sections wait for it
    // (not with Reduce motion, where the score shows at once).
    let reduce = false
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch {}
    const wait = reduce ? 0 : 900
    const timers = [
      setTimeout(() => setRevealPhase(1), 300),
      setTimeout(() => setRevealPhase(2), 1000),
      setTimeout(() => setRevealPhase(3), 2500 + wait),
      setTimeout(() => setRevealPhase(4), 4000 + wait),
      setTimeout(() => setRevealPhase(5), 5500 + wait),
      setTimeout(() => setRevealPhase(6), 6200 + wait),
    ]
    return () => timers.forEach(clearTimeout)
  }, [step, result])

  // Attribute chips stagger (revealPhase 3)
  useEffect(() => {
    if (revealPhase < 3 || attrAnimStarted.current) return
    attrAnimStarted.current = true
    setRevealedCount(0)
    let count = 0
    const t = setInterval(() => { count++; setRevealedCount(count); if (count >= 11) clearInterval(t) }, 180)
    return () => clearInterval(t)
  }, [revealPhase])

  // Technique cards stagger (revealPhase 4)
  // No cleanup return — the interval self-clears at count=10.
  // A cleanup would race with the revealPhase=5 timer and clear the interval
  // before the last card is revealed.
  useEffect(() => {
    if (revealPhase < 4 || techAnimStarted.current) return
    techAnimStarted.current = true
    setTechRevealed(0)
    let count = 0
    const t = setInterval(() => { count++; setTechRevealed(count); if (count >= 10) clearInterval(t) }, 150)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealPhase])

  function handleVideoSelect(file: File) {
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl)
    const url = URL.createObjectURL(file)
    setVideoFile(file)
    setFileName(file.name)
    setVideoObjectUrl(url)
    setTrimDone(false)
    setBall(null)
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

  /** suffix '-2' saves a kick's second clip next to the first: {userId}/{kickId}-2.mp4 */
  async function uploadVideo(file: File, kickId: string, suffix = ''): Promise<string | null> {
    try {
      const ext = file.name.split('.').pop() || 'mp4'
      const path = `${userId}/${kickId}${suffix}.${ext}`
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

  /** Saves the kick's card thumbnail (Contact frame, else Backswing Top) next to its video. */
  async function uploadThumbnail(captures: PhaseCapture[], kickId: string): Promise<string | null> {
    try {
      const cap = pickThumbnailCapture(captures)
      if (!cap) return null
      const blob = await makeThumbnail(cap.analysisDataUrl || cap.thumbnailDataUrl)
      if (!blob) return null
      return userId ? await uploadKickThumbnail(sb, userId, kickId, blob) : null
    } catch (err) {
      console.error('[uploadThumbnail] Unexpected error:', { kickId, err })
      return null
    }
  }

  /** Empty frames for a new clip. A 2-step kicker has no First Step, so it's set aside, never marked. */
  function freshCaptures(view: View | null): (PhaseCapture | null)[] {
    const caps: (PhaseCapture | null)[] = Array(N_PHASES).fill(null)
    if (approachSteps === 2 && kickType !== 'Punt' && FIRST_STEP_IDX >= 0) {
      caps[FIRST_STEP_IDX] = { phase: PHASES[FIRST_STEP_IDX], view: view ?? 'side', timestampSec: 0, thumbnailDataUrl: '', analysisDataUrl: '', analysis: null, analyzing: false, skipped: true, notInApproach: true }
    }
    return caps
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

  /** The frame on screen as a capture for the active moment (not saved yet). */
  function grabCapture(): PhaseCapture | null {
    const vid = frameVideoRef.current
    if (!vid || activePhase >= N_PHASES || !clipView) return null
    const phase = PHASES[activePhase]
    const ts = vid.currentTime
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(vid.videoWidth || 320, 320)
    canvas.height = Math.min(vid.videoHeight || 180, 180)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height)
    const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.65)
    const analysisDataUrl = captureAnalysisFrame(vid) || thumbnailDataUrl
    return { phase, view: clipView, timestampSec: ts, thumbnailDataUrl, analysisDataUrl, analysis: null, analyzing: false, skipped: false }
  }

  /** Save a capture for its moment and move to the next unmarked moment. */
  function commitCapture(cap: PhaseCapture) {
    const idx = PHASES.indexOf(cap.phase as typeof PHASES[number])
    const newCaptures = [...phaseCaptures]
    newCaptures[idx] = cap
    setPhaseCaptures(newCaptures)
    setPoseWarn(null)
    let nextIdx = idx + 1
    while (nextIdx < N_PHASES && newCaptures[nextIdx] !== null) nextIdx++
    if (nextIdx >= N_PHASES) setStep('review')
    else setActivePhase(nextIdx)
  }

  function capturePhaseFrame() {
    // Contact is always confirmed first ("Is this the moment your foot hits the ball?").
    if (activePhase === CONTACT_IDX && snap.status !== 'confirm') { setSnap(sn => ({ ...sn, status: 'confirm', message: undefined })); return }
    const cap = grabCapture()
    if (cap) commitCapture(cap)
  }

  /** Where a tap landed on the video picture (0..1), allowing for the black bars of object-fit. */
  function videoPoint(clientX: number, clientY: number): FramePoint | null {
    const vid = frameVideoRef.current
    if (!vid || !vid.videoWidth || !vid.videoHeight) return null
    const r = vid.getBoundingClientRect()
    const sc = Math.min(r.width / vid.videoWidth, r.height / vid.videoHeight)
    const dw = vid.videoWidth * sc, dh = vid.videoHeight * sc
    const x = (clientX - r.left - (r.width - dw) / 2) / dw
    const y = (clientY - r.top - (r.height - dh) / 2) / dh
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null
  }

  /** Position of the tapped-ball marker over the video, in px. */
  function ballMarker(): { left: number; top: number } | null {
    const vid = frameVideoRef.current
    if (!vid || !ball || !vid.videoWidth) return null
    const r = vid.getBoundingClientRect()
    const sc = Math.min(r.width / vid.videoWidth, r.height / vid.videoHeight)
    const dw = vid.videoWidth * sc, dh = vid.videoHeight * sc
    return { left: (r.width - dw) / 2 + ball.x * dw, top: (r.height - dh) / 2 + ball.y * dh }
  }

  /** Kicker tapped the ball: find the frame where it's hit and ask them to confirm it. */
  async function handleBallTap(e: React.MouseEvent<HTMLDivElement>) {
    const vid = frameVideoRef.current
    if (!vid || snap.status !== 'tap') return
    const pt = videoPoint(e.clientX, e.clientY)
    if (!pt) return
    setBall(pt)
    setSnap(sn => ({ ...sn, status: 'searching', message: undefined }))
    const from = vid.currentTime
    const end = trimEndRef.current > trimStartRef.current ? trimEndRef.current : (vid.duration || from + 1.5)
    const found = await findContactFrame(vid, pt, from, Math.min(end, from + 1.5)).catch(() => null)
    if (found) {
      await seekVideo(vid, found.time)
      setFrameTimeDisplay(found.time)
      setSnap({ status: 'confirm', framePeriod: found.framePeriod })
    } else {
      await seekVideo(vid, from)
      setFrameTimeDisplay(from)
      setSnap({ status: 'manual', framePeriod: 1 / 30, message: "Couldn't see the ball get hit. Find the frame where your foot hits the ball, then press Confirm." })
    }
  }

  /** "Yes, that's contact": check the body position (when body tracking is ready), then save. */
  async function confirmContact(force = false) {
    if (force && poseWarn) { commitCapture(poseWarn.capture); return }
    const cap = grabCapture()
    if (!cap) return
    if (ball) {
      cap.ball = ball
      setCheckingPose(true)
      // Don't hold the kicker up while the model is still downloading: skip the check then.
      const pose = await detectKickerPose(cap.analysisDataUrl, { ball, timeoutMs: poseLoadState().status === 'ready' ? 15000 : 4000 })
      setCheckingPose(false)
      cap.pose = pose
      const problem = 'contact' in pose ? contactPoseProblem(pose.contact, ball) : null
      if (problem) { setPoseWarn({ message: problem, capture: cap }); return }
    }
    commitCapture(cap)
  }

  // Per-phase tips come from the main analysis (phaseAnalyses), matched by phase name.
  // Matched by moment and view ("Contact (Side)" when both views were filmed).
  function attachPhaseTips(captures: PhaseCapture[], phaseAnalyses: any[] | undefined, twoViews: boolean): PhaseCapture[] {
    if (!Array.isArray(phaseAnalyses) || phaseAnalyses.length === 0) return captures
    return captures.map(c => {
      const pa = phaseAnalyses.find(p => p.phase === tipLabel(c, twoViews))
      return pa ? { ...c, analysis: { whatLooksCorrect: pa.whatLooksCorrect, whatNeedsWork: pa.whatNeedsWork, actionableFix: pa.actionableFix, rating: pa.rating } } : c
    })
  }

  /** Set the current clip aside and start a second clip from the other view. */
  function addSecondClip() {
    if (!videoFile || !videoObjectUrl || !clipView) return
    setFirstClip({ file: videoFile, objectUrl: videoObjectUrl, thumbnail: videoThumbnail, view: clipView, captures: phaseCaptures, trimStart: trimStartRef.current, trimEnd: trimEndRef.current })
    setVideoFile(null); setFileName(''); setVideoObjectUrl(null); setVideoThumbnail(null); setTrimDone(false)
    setVideoDuration(0); setTrimStart(0); setTrimEnd(0)
    setPhaseCaptures(freshCaptures(clipView === 'side' ? 'back' : 'side')); setActivePhase(0); setBall(null)
    setClipView(clipView === 'side' ? 'back' : 'side')
    setStep('form')
  }

  /** Drop the second clip and go back to the first one. */
  function cancelSecondClip() {
    if (!firstClip) return
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl)
    setVideoFile(firstClip.file); setFileName(firstClip.file.name); setVideoObjectUrl(firstClip.objectUrl); setVideoThumbnail(firstClip.thumbnail)
    setTrimDone(true); setTrimStart(firstClip.trimStart); setTrimEnd(firstClip.trimEnd)
    setPhaseCaptures(firstClip.captures); setClipView(firstClip.view)
    setBall(firstClip.captures[CONTACT_IDX]?.ball ?? null)
    setFirstClip(null)
    setStep('review')
  }

  function skipPhase() {
    const idx = activePhase
    const newCaptures = [...phaseCaptures]
    newCaptures[idx] = { phase: PHASES[idx], view: clipView ?? 'side', timestampSec: 0, thumbnailDataUrl: '', analysisDataUrl: '', analysis: null, analyzing: false, skipped: true }
    setPhaseCaptures(newCaptures)
    let nextIdx = idx + 1
    while (nextIdx < N_PHASES && newCaptures[nextIdx] !== null) nextIdx++
    if (nextIdx >= N_PHASES) setStep('review')
    else setActivePhase(nextIdx)
  }

  function redoPhase() {
    if (activePhase <= 0) return
    let idx = activePhase - 1
    if (phaseCaptures[idx]?.notInApproach) idx--
    if (idx < 0) return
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
    setPoseWarn(null)
    const maxT = trimEndRef.current > trimStartRef.current ? trimEndRef.current : (vid.duration || 9999)
    const newT = Math.max(trimStartRef.current, Math.min(maxT, vid.currentTime + delta))
    vid.currentTime = newT
    setFrameTimeDisplay(newT)
  }

  function handleAnalyzeClick() {
    if (canVideo && videoFile) {
      if (!trimDone) { setStep('trim'); return }
      setPhaseCaptures(freshCaptures(clipView))
      setActivePhase(0)
      setFrameTimeDisplay(trimStartRef.current)
      setStep('frames')
    } else {
      analyze()
    }
  }

  // One analysis at a time: a second tap while one is starting or running does nothing.
  const analyzingRef = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  async function analyze() {
    if (analyzingRef.current) return
    analyzingRef.current = true
    setSubmitting(true)
    try { await runAnalyze() } finally { analyzingRef.current = false; setSubmitting(false) }
  }

  async function runAnalyze() {
    const isPaidPlanRuntime = PAID_PLANS.includes(profile?.plan || '')
    const isUnlimited = isPaidPlanRuntime || profile?.analyses_limit === null || profile?.analyses_limit >= 999999
    if (!isUnlimited && profile?.analyses_used >= profile?.analyses_limit) { router.push('/pricing'); return }

    setStep('loading'); setLoadStep(0); setAnalyzeError(null); setNeedsSignIn(false)
    // Before this kick is saved: the best earlier form score for this kick type, and the
    // previous analysis's Top Fix (Current Focus), for the Score Reveal's confetti.
    const earlierPromise = userId
      ? Promise.all([
          sb.from('kicks').select('score').eq('user_id', userId).eq('kick_type', kickType).not('score', 'is', null).order('score', { ascending: false }).limit(1),
          sb.from('kicks').select('created_at, analysis').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
        ]).then(([best, recent]) => ({
          best: typeof best.data?.[0]?.score === 'number' ? best.data[0].score as number : null,
          topFixKey: latestTopFixKey(recent.data ?? []),
        })).catch(() => ({ best: null, topFixKey: null }))
      : Promise.resolve({ best: null as number | null, topFixKey: null as string | null })
    let s = 0
    const interval = setInterval(() => { s++; setLoadStep(s); if (s >= STEPS.length) clearInterval(interval) }, 900)

    // Only the kick type goes with the frames.
    const body: any = { kickType }
    if (kickType !== 'Punt') {
      body.approachSteps = approachSteps
      try { localStorage.setItem(STEPS_KEY, String(approachSteps)) } catch {}
    }
    if (kickType !== 'Punt' && teeHeight !== null) {
      body.teeHeightIn = teeHeight
      try { localStorage.setItem(TEE_KEY, String(teeHeight)) } catch {}
    }
    // Frames from both clips, each with its clip's "Filmed from" view.
    const allCaptures = [...(firstClip?.captures ?? []), ...phaseCaptures]
      .filter((c): c is PhaseCapture => c !== null && !c.skipped && !!c.analysisDataUrl)
    const twoViews = new Set(allCaptures.map(c => c.view)).size > 1
    const framesForAI = await Promise.all(allCaptures.map(async c => {
      const f: { phase: string; view: View; timestampSec: number; frameDataUrl: string; cameraMoved?: boolean } =
        { phase: c.phase, view: c.view, timestampSec: c.timestampSec, frameDataUrl: c.analysisDataUrl }
      // Plant Skip can't be judged if the camera moved after contact (each clip has its own view).
      if (c.phase === 'Plant Skip') {
        const ref = ['Contact', 'High Leg', 'Backswing Top'].map(p => allCaptures.find(o => o.view === c.view && o.phase === p)).find(Boolean)
        if (ref && await cameraMovedBetween(ref.analysisDataUrl, c.analysisDataUrl)) { f.cameraMoved = true; c.cameraMoved = true }
      }
      return f
    }))
    if (framesForAI.length > 0) body.phasedFrames = framesForAI
    // Javelin is measured, not estimated: body points on the side-view Contact frame
    // (already found when the kicker confirmed contact, else found now).
    const sideContact = canVideo ? allCaptures.find(c => c.phase === 'Contact' && c.view === 'side') : undefined
    if (sideContact) {
      const contactPose: PoseResult = sideContact.pose && 'contact' in sideContact.pose
        ? sideContact.pose
        : await detectKickerPose(sideContact.analysisDataUrl, { ball: sideContact.ball })
      sideContact.pose = contactPose // kept for the AI Vision overlay on the results
      body.pose = { ...contactPose }
      // Plant skip is measured too: the plant foot from Contact to the Plant Skip frame (camera still).
      const sideSkip = framesForAI.find(f => f.phase === 'Plant Skip' && f.view === 'side')
      if (sideSkip && !sideSkip.cameraMoved && 'contact' in contactPose) {
        const sp = await detectKickerPose(sideSkip.frameDataUrl, { ball: sideContact.ball })
        if ('contact' in sp) body.pose.skip = sp.contact
        else body.pose.skipError = sp.error
        const skipCap = allCaptures.find(c => c.phase === 'Plant Skip' && c.view === 'side' && !c.skipped)
        if (skipCap) skipCap.pose = sp
      }
    }

    // Two clips can be too big to send (Vercel's 4.5 MB limit): re-encode the frames smaller,
    // from the originals each time, until the request fits. Body points were already found on
    // the full-size frames, so the javelin and plant skip measurements are unaffected.
    if (Array.isArray(body.phasedFrames) && body.phasedFrames.length) {
      const originals: string[] = body.phasedFrames.map((f: any) => f.frameDataUrl)
      for (const [side, quality] of SHRINK_STEPS) {
        if (JSON.stringify(body).length <= BODY_BUDGET_CHARS) break
        const smaller = await Promise.all(originals.map(u => shrinkDataUrl(u, side, quality)))
        body.phasedFrames = body.phasedFrames.map((f: any, i: number) => ({ ...f, frameDataUrl: smaller[i] }))
      }
      console.log('[analyze] request size', JSON.stringify(body).length, 'chars,', body.phasedFrames.length, 'frames')
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const { data: { session } } = await sb.auth.getSession()
    if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 270000)

    let data: any
    let usedAfter: number | null = null
    try {
      const res = await fetch('/api/analyze', { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal })
      clearTimeout(timeoutId)
      if (res.status === 401) {
        clearInterval(interval)
        setNeedsSignIn(true)
        setAnalyzeError('Your sign-in has expired. Please sign in again, then analyze this kick.')
        setStep(phaseCaptures.some(c => c !== null) ? 'review' : 'form')
        return
      }
      if (res.status === 409) {
        clearInterval(interval)
        setAnalyzeError('This kick is already being analyzed. Give it a moment, then check My Kicks before trying again.')
        setStep(phaseCaptures.some(c => c !== null) ? 'review' : 'form')
        return
      }
      if (res.status === 413) {
        clearInterval(interval)
        setAnalyzeError('These clips were too large to send. Trim each clip a little shorter and try again.')
        setStep(phaseCaptures.some(c => c !== null) ? 'review' : 'form')
        return
      }
      if (res.headers.get('X-Free-Video-Used') === '1') setFreeVideo('used')
      const u = Number(res.headers.get('X-Analyses-Used'))
      if (res.headers.has('X-Analyses-Used') && Number.isFinite(u)) usedAfter = u
      // A reply that isn't JSON (e.g. a timeout page) is shown as a clear error, not a crash.
      data = await res.json().catch(() => ({ error: res.status === 504 ? 'The analysis took too long. Please try again.' : 'Analysis failed. Please try again.' }))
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

    // The server counted this analysis; show the new count.
    if (usedAfter !== null) setProfile((p: any) => p ? { ...p, analyses_used: usedAfter } : p)
    const earlier = await earlierPromise
    setCelebration(celebrationFor(data, earlier.best, earlier.topFixKey))
    const capturesWithTips = attachPhaseTips(allCaptures, data.phaseAnalyses, twoViews)
    setResultCaptures(capturesWithTips)
    setResult(data); setSlideshowIndex(0); setStep('result')
    // AI Vision on every frame: body points found in the background, so the result never waits.
    const poses = findAllPoses(capturesWithTips)

    if (userId) {
      // With two clips, the Side clip is the kick's main video (recruiting uses it) and the Back clip is the second.
      const current = videoFile && clipView ? { file: videoFile, view: clipView } : null
      const stashed = firstClip ? { file: firstClip.file, view: firstClip.view } : null
      const [main, second] = stashed && current
        ? (current.view === 'side' && stashed.view !== 'side' ? [current, stashed] : [stashed, current])
        : [stashed ?? current, null]
      const mainVideo = main?.file ?? videoFile
      // The card thumbnail comes from the main clip's frames.
      const thumbCaptures = main ? [...allCaptures.filter(c => c.view === main.view), ...allCaptures.filter(c => c.view !== main.view)] : allCaptures
      // The kick id is made once, so Try again saves this same result instead of adding a duplicate.
      const job: SaveJob = {
        kickId: crypto.randomUUID(),
        row: {
          user_id: userId, kick_type: kickType, score: data.score ?? null, analysis: data,
        },
        analysis: data,
        mainVideo,
        secondVideo: second?.file ?? null,
        mainView: main?.view ?? null,
        secondView: second?.view ?? null,
        captures: thumbCaptures,
        poses,
        // Every marked frame is saved, with or without a tip.
        frames: capturesWithTips,
        twoViews,
      }
      saveJobRef.current = job
      setSaveFailed(false)
      runSave(job).then(ok => setSaveFailed(!ok))
    }
  }

  /** AI Vision: body points for every marked frame that doesn't have them yet, one frame at a time. */
  async function findAllPoses(caps: PhaseCapture[]): Promise<void> {
    const t0 = performance.now()
    let n = 0
    for (const c of caps) {
      if (c.pose || !c.analysisDataUrl) continue
      // The kicker is near the ball from Backswing Top on: look around the ball first (as for Contact).
      const contact = caps.find(o => o.view === c.view && o.phase === 'Contact')
      const ball = c.phase === 'Contact' ? c.ball : NEAR_BALL_PHASES.includes(c.phase) ? contact?.ball : undefined
      c.pose = await detectKickerPose(c.analysisDataUrl, { ball: ball ?? null, timeoutMs: 20000 }).catch(err => ({ error: String(err) }))
      n++
      setResultCaptures(cs => (cs.includes(c) ? [...cs] : cs))
    }
    if (n) console.log(`[aiVision] body points on ${n} frames in ${Math.round(performance.now() - t0)} ms`)
  }

  /** Adds AI Vision's body points to the saved frames once the background search is done (pose column: 2026-12-31_frame_pose.sql). */
  async function saveFramePoses(job: SaveJob, ids: string[]) {
    await job.poses?.catch(() => {})
    await Promise.all(job.frames.map((cap, i) => {
      const found = cap.pose && 'contact' in cap.pose ? cap.pose.contact : null
      if (!found) return null
      return sb.from('kick_frame_analyses').update({ pose: packPose(found, { ball: cap.ball, cameraMoved: cap.cameraMoved }) })
        .eq('id', ids[i]).eq('user_id', userId!)
        .then(({ error }) => { if (error) console.warn('[saveKick] frame pose not saved:', error.message) })
    }))
  }

  /** Saves the kick's marked frames (tries twice). True when saved, or when there are none. */
  async function saveFrames(job: SaveJob): Promise<boolean> {
    if (job.framesSaved || !job.frames.length || !userId) return true
    // Built once, with fixed ids, so a retry never saves the frames twice.
    // Thumbnails keep the frame's true shape, so AI Vision's points line up in My Kicks.
    if (!job.frameRows) job.frameRows = await Promise.all(job.frames.map(async cap => ({
      id: crypto.randomUUID(),
      kick_id: job.kickId, user_id: userId,
      phase_name: tipLabel(cap, job.twoViews), timestamp_sec: cap.timestampSec,
      thumbnail_data_url: cap.analysisDataUrl ? await shrinkDataUrl(cap.analysisDataUrl, 360, 0.6) : cap.thumbnailDataUrl,
      what_looks_correct: cap.analysis?.whatLooksCorrect ?? null,
      what_needs_work: cap.analysis?.whatNeedsWork ?? null,
      actionable_fix: cap.analysis?.actionableFix ?? null,
    })))
    for (let attempt = 1; attempt <= 2; attempt++) {
      const { error } = await sb.from('kick_frame_analyses').insert(job.frameRows)
      // 23505: an earlier try worked but its reply was lost.
      if (!error || error.code === '23505') {
        job.framesSaved = true
        void saveFramePoses(job, job.frameRows.map(f => f.id as string))
        return true
      }
      console.error('[saveKick] frame_analyses INSERT failed:', JSON.stringify({ error, kickId: job.kickId, attempt }))
      if (attempt === 1) await new Promise(res => setTimeout(res, 1500))
    }
    return false
  }

  async function retryFrames() {
    const job = saveJobRef.current
    if (!job || retryingFrames) return
    setRetryingFrames(true)
    const ok = await saveFrames(job)
    setRetryingFrames(false)
    setFramesFailed(!ok)
    if (ok) showToast('Frames saved')
  }

  /** Saves an analysed kick. Safe to call again for the same job: finished steps are skipped. */
  async function runSave(job: SaveJob): Promise<boolean> {
    if (!userId) return false
    try {
      if (!job.inserted) {
        // Upload video and thumbnail under the kick id first, so the kick is saved in one INSERT
        // (no separate UPDATE that RLS may block).
        if (!job.videoUrl && job.mainVideo) job.videoUrl = await uploadVideo(job.mainVideo, job.kickId)
        if (!job.videoUrl2 && job.secondVideo) job.videoUrl2 = await uploadVideo(job.secondVideo, job.kickId, '-2')
        if (!job.thumbnailUrl && job.mainVideo) job.thumbnailUrl = await uploadThumbnail(job.captures, job.kickId)
        const { data: inserted, error: insertError } = await insertKick(sb, {
          id: job.kickId, ...job.row,
          ...(job.videoUrl ? { video_url: job.videoUrl } : {}),
          // Second clip: only for two-clip kicks whose main video saved too (columns from 2026-12-30_kick_second_video.sql).
          ...(job.videoUrl && job.videoUrl2 ? { video_url_2: job.videoUrl2, video_view: job.mainView, video_2_view: job.secondView } : {}),
          ...(job.thumbnailUrl ? { thumbnail_url: job.thumbnailUrl } : {}),
        }, job.analysis)
        // 23505: a retry after an INSERT that worked but whose reply was lost. The kick is already saved.
        if (insertError?.code !== '23505' && (insertError || !inserted?.id)) {
          console.error('[saveKick] INSERT failed:', JSON.stringify({ error: insertError, kickId: job.kickId, videoUrl: !!job.videoUrl }))
          return false
        }
        job.inserted = true
        setSavedKickId(job.kickId)
        setFramesFailed(!(await saveFrames(job)))
        setSaved(true)
        setTimeout(() => checkBadgesAfterSave(), 2000)
      }
      return true
    } catch (err: any) {
      console.error('[saveKick] unexpected error:', err?.message ?? err, { kickId: job.kickId })
      return false
    }
  }

  async function retrySave() {
    const job = saveJobRef.current
    if (!job || retryingSave) return
    setRetryingSave(true)
    const ok = await runSave(job)
    setRetryingSave(false)
    setSaveFailed(!ok)
    if (!ok) showToast("Still couldn't save. Check your connection and try again.")
  }

  async function checkBadgesAfterSave() {
    if (!userId) return
    try {
      // Form, fixer and level badges, from the saved grades (no AI calls). Never for upload counts.
      const fresh = await syncBadges(sb, userId)
      if (fresh.length) { setNewBadges(fresh); setShowGoat(false) }
    } catch {}
  }

  /** Timing problems in the marked moments, for the current clip and a stashed first clip. */
  function reviewTimingIssues(): { clip?: string; phases: string[]; message: string }[] {
    const marks = (caps: (PhaseCapture | null)[]) => caps.filter((c): c is PhaseCapture => c !== null)
    const cur = timingIssues(marks(phaseCaptures))
    const first = firstClip ? timingIssues(marks(firstClip.captures)).map(i => ({ ...i, clip: VIEW_LABEL[firstClip.view] })) : []
    return [...first, ...cur]
  }

  /** "Downloading body tracking 45%" while the pose model loads (once per phone). */
  function poseLoadBar() {
    if (!canVideo || !poseLoad || !clipView) return null
    const box: React.CSSProperties = { fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, padding: '8px 12px', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', textAlign: 'left' }
    if (poseLoad.status === 'downloading') {
      const pct = Math.min(100, Math.round((100 * poseLoad.loaded) / (poseLoad.total || 1)))
      return (
        <div style={box}>
          <div>Downloading body tracking: {pct}% of {Math.round(poseLoad.total / 1e6)} MB. One time only: it&apos;s saved on this device. Wi-Fi recommended.</div>
          <div style={{ height: 4, background: 'var(--surface-2)', borderRadius: 2, marginTop: 6, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: 'var(--primary)', transition: 'width 0.3s ease' }} />
          </div>
        </div>
      )
    }
    if (poseLoad.status === 'starting') return <div style={box}>Starting body tracking…</div>
    if (poseLoad.status === 'error') return <div style={box}>Body tracking couldn&apos;t load, so the Contact check and javelin measurement will be skipped. Your analysis still runs.</div>
    return null
  }

  /** The Contact step: tap the ball, then "Is this the moment your foot hits the ball?" */
  function contactPanel() {
    const box: React.CSSProperties = { padding: '14px', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', gap: 10 }
    const link: React.CSSProperties = { background: 'none', border: 'none', color: 'var(--sage)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)', padding: 0, alignSelf: 'flex-start', textDecoration: 'underline' }
    const nudge: React.CSSProperties = { padding: '10px 4px', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', fontSize: 12, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', fontFamily: 'var(--font-mono)' }
    if (snap.status === 'tap') return (
      <div style={box}>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Tap the ball in the video</div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>Tap the ball while it&apos;s still on the tee (this is your Backswing Top frame). ProForm AI Lab then finds the frame where your foot hits it.</div>
        <button onClick={() => setSnap(sn => ({ ...sn, status: 'manual' }))} style={link}>Find it myself instead</button>
      </div>
    )
    if (snap.status === 'searching') return (
      <div style={{ ...box, flexDirection: 'row', alignItems: 'center' }}>
        <div style={{ width: 16, height: 16, border: '2px solid var(--border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />
        <div style={{ fontSize: 13, color: 'var(--text)' }}>Finding the moment your foot hits the ball…</div>
      </div>
    )
    if (snap.status === 'confirm') return (
      <div style={box}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <img src={clipView === 'back' ? '/reference/contact_back.jpg' : '/reference/contact_side.jpg'} alt="Coach Mike at contact" style={{ width: 96, borderRadius: 8, flexShrink: 0, display: 'block' }} />
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', lineHeight: 1.3, marginBottom: 4 }}>Is this the moment your foot hits the ball?</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{kickType === 'Punt' ? 'Your foot is on the ball, like Coach Mike at contact.' : "Your foot is on the ball and the ball hasn't left the tee, like Coach Mike at contact."} If not, step a frame either way.</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <button onClick={() => stepFrameInSelector(-snap.framePeriod)} style={nudge}>← 1 frame</button>
          <button onClick={() => stepFrameInSelector(snap.framePeriod)} style={nudge}>1 frame →</button>
        </div>
        {poseWarn && (
          <div style={{ padding: '10px 12px', background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.35)', borderRadius: 'var(--r-md)', fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>
            {poseWarn.message}
            <div><button onClick={() => confirmContact(true)} style={{ ...link, marginTop: 6, color: '#FBBF24' }}>Use this frame anyway</button></div>
          </div>
        )}
        <button onClick={() => { setPoseWarn(null); setSnap(sn => ({ ...sn, status: 'manual' })) }} style={link}>No, I&apos;ll find it myself</button>
      </div>
    )
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {snap.message && <div style={{ fontSize: 12, color: '#FBBF24', lineHeight: 1.5 }}>{snap.message}</div>}
        {kickType !== 'Punt' && <button onClick={() => setSnap(sn => ({ ...sn, status: 'tap', message: undefined }))} style={link}>Tap the ball to find it for me</button>}
      </div>
    )
  }

  function reset() {
    setStep('form'); setResult(null); setLoadStep(0); setFileName(''); setVideoFile(null)
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl)
    setVideoObjectUrl(null); setVideoThumbnail(null); setTrimDone(false)
    setVideoDuration(0); setTrimStart(0); setTrimEnd(0)
    setSaved(false); setNewBadges([]); setShowGoat(false)
    saveJobRef.current = null; setSaveFailed(false); setFramesFailed(false)
    setRevealPhase(0)
    setRevealedCount(0); setTechRevealed(0); setCopiedShare(false)
    setSavedKickId(null); setPhaseCaptures(Array(N_PHASES).fill(null)); setActivePhase(0)
    setSlideshowIndex(0); setFrameTimeDisplay(0); setExpandedUpgrade(null); setAnalyzeError(null)
    setClipView(null); setResultCaptures([]); setBall(null)
    if (firstClip) URL.revokeObjectURL(firstClip.objectUrl)
    setFirstClip(null)
    attrAnimStarted.current = false; techAnimStarted.current = false
  }

  const fmtTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
  const fmtTs = (s: number) => `${s.toFixed(2)}s`
  const badgeClass = (r: string) => r === 'Good' ? 'badge-good' : r === 'Fix this' ? 'badge-bad' : 'badge-warn'

  // Video analysis (Pro + video) needs to know where the clip was filmed from.
  const needsAngles = canVideo && !!videoFile
  const canSubmit = !needsAngles || clipView !== null
  const resultV2: BreakdownAnalysis | null = isBreakdownAnalysis(result) ? result : null
  const resultOvr: number | null = typeof (result?.ovr ?? result?.score) === 'number' ? (result.ovr ?? result.score) : null

  const techAreas = kickType === 'Kickoff'
    ? [['Pre-kick alignment', result?.approach], ['Approach', result?.plantFoot], ['Plant foot', result?.hipRotation], ['Contact', result?.contactTiming], ['Follow through', result?.followThrough]]
    : kickType === 'Punt'
    ? [['Stance', result?.approach], ['Ball drop', result?.plantFoot], ['Step pattern', result?.hipRotation], ['Contact', result?.contactTiming], ['Follow through', result?.followThrough]]
    : [['Approach angle', result?.approach], ['Plant foot', result?.plantFoot], ['Body through ball', result?.hipRotation], ['Follow through', result?.followThrough], ['Contact timing', result?.contactTiming]]

  const slideshowFrames = resultCaptures
  // The marked frames, for the picture beside each checkpoint card.
  const resultKickFrames: KickFrame[] = resultCaptures.filter(c => !c.skipped && (c.analysisDataUrl || c.thumbnailDataUrl)).map(c => ({
    src: c.analysisDataUrl || c.thumbnailDataUrl, moment: c.phase, view: c.view,
    pose: c.pose && 'contact' in c.pose ? c.pose.contact : null, tracked: !!c.pose, ball: c.ball ?? null, cameraMoved: c.cameraMoved,
  }))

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
      {PAID_PLANS.includes(profile.plan)
        ? planLabel(profile.plan)
        : (profile.analyses_limit === null || profile.analyses_limit >= 999999)
          ? 'Free · no limit'
          : `Free · ${profile.analyses_used ?? 0}/${profile.analyses_limit}`}
    </div>
  ) : undefined

  return (
    <div className="app">
      {/* Trimming, marking frames, review and the analysis itself are full screen: no bottom nav. */}
      <AppShell plan={profile?.plan || 'free'} hideAnalyzeButton hideNav={step !== 'form' && step !== 'result'} rightElement={usageEl}>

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
          `}</style>

          {/* Header */}
          <div style={{ padding: '20px 20px 6px' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 2 }}>Analyze a kick</div>
            <div style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 4 }}>AI coaching feedback from your film</div>
          </div>

          {/* Second clip: what's already done */}
          {firstClip && (
            <div style={{ margin: '12px 20px 0', padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(74,222,128,0.35)', background: 'rgba(74,222,128,0.06)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <b style={{ color: '#4ADE80' }}>{VIEW_LABEL[firstClip.view]} clip ready</b> ({firstClip.captures.filter(c => c && !c.skipped).length} frames). Now add your {clipView ? VIEW_LABEL[clipView].toLowerCase() : 'second'} clip.
              </div>
              <button type="button" onClick={cancelSecondClip} style={{ background: 'none', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-full)', padding: '6px 10px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Skip</button>
            </div>
          )}

          {/* Filming guide (above the video upload) */}
          <BestResults />

          {/* Free plan: the one video analysis is still available */}
          {profile && !isPro && freeVideo === 'available' && !firstClip && (
            <div style={{ margin: '12px 20px 0', padding: '10px 14px', borderRadius: 12, border: '1px solid var(--primary-border)', background: 'rgba(27,165,168,0.06)', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              <b style={{ color: 'var(--primary)' }}>Free video analysis:</b> try 1 real video analysis (side and/or back clips of one kick). After that, the Free plan gives text-only feedback.
            </div>
          )}

          {/* Video Zone */}
          {!profile || (!isPro && FREE_VIDEO_TRIAL && freeVideo === 'unknown') ? (
            <div className="skeleton" style={{ margin: '12px 20px', height: 180, borderRadius: 16 }} />
          ) : canVideo ? (
            <div style={{ margin: '12px 20px' }}>
              {videoFile && videoThumbnail ? (
                <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000', border: '2px solid rgba(74,222,128,0.5)', boxShadow: '0 0 24px rgba(74,222,128,0.2)' }}>
                  <img src={videoThumbnail} alt="" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block' }} />
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, transparent 50%, rgba(0,0,0,0.75) 100%)' }} />
                  <div style={{ position: 'absolute', bottom: 10, left: 12, right: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {trimDone
                      ? <span style={{ fontSize: 11, fontWeight: 700, color: '#4ADE80', background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.3)', borderRadius: 'var(--r-full)', padding: '3px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Glyph name="check" size={11} strokeWidth={3} />Trimmed</span>
                      : <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', background: 'rgba(27,165,168,0.15)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-full)', padding: '3px 10px' }}>Trim before analysis</span>
                    }
                    <button onClick={() => document.getElementById('vid-upload')?.click()} style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.8)', background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.25)', borderRadius: 'var(--r-full)', padding: '3px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Change</button>
                  </div>
                </div>
              ) : videoFile && !videoThumbnail ? (
                <div style={{ borderRadius: 16, background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--primary-border)', aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                  <div style={{ width: 20, height: 20, border: '2px solid var(--primary-border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--primary)' }}>{fileName}</div>
                </div>
              ) : (
                <div style={{ position: 'relative', borderRadius: 16, background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid rgba(27,165,168,0.2)', overflow: 'hidden', aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {/* Scan line */}
                  <div style={{ position: 'absolute', left: 0, right: 0, height: 2, background: 'linear-gradient(90deg, transparent, #1BA5A8, transparent)', top: 0, animation: 'scanLine 2.4s ease-in-out infinite', pointerEvents: 'none', zIndex: 1 }} />
                  {/* Corner brackets */}
                  {(['top','bottom'] as const).flatMap(v => (['left','right'] as const).map(h => (
                    <div key={`${v}${h}`} style={{ position: 'absolute', [v]: 14, [h]: 14, width: 20, height: 20, borderTop: v === 'top' ? '2px solid rgba(27,165,168,0.55)' : 'none', borderBottom: v === 'bottom' ? '2px solid rgba(27,165,168,0.55)' : 'none', borderLeft: h === 'left' ? '2px solid rgba(27,165,168,0.55)' : 'none', borderRight: h === 'right' ? '2px solid rgba(27,165,168,0.55)' : 'none' }} />
                  )))}
                  {/* Record / Upload */}
                  <div style={{ display: 'flex', gap: 14, zIndex: 2 }}>
                    <button onClick={startCamera} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 22px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 14, cursor: 'pointer', minWidth: 90 }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
                      <span style={{ fontSize: 10, fontWeight: 800, color: '#F87171', letterSpacing: 0.5, fontFamily: 'var(--font-display)' }}>RECORD</span>
                    </button>
                    <button onClick={() => document.getElementById('vid-upload')?.click()} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 22px', background: 'rgba(27,165,168,0.06)', border: '1px solid rgba(27,165,168,0.25)', borderRadius: 14, cursor: 'pointer', minWidth: 90 }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1BA5A8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      <span style={{ fontSize: 10, fontWeight: 800, color: '#1BA5A8', letterSpacing: 0.5, fontFamily: 'var(--font-display)' }}>UPLOAD</span>
                    </button>
                  </div>
                </div>
              )}
              <input id="vid-upload" type="file" accept="video/*" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleVideoSelect(f); (e.target as HTMLInputElement).value = '' }} />
            </div>
          ) : (
            <div style={{ margin: '12px 20px', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 12, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>Text-based analysis</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 1 }}>
                  {freeVideo === 'used'
                    ? "You've used your free video analysis. Upgrade to Pro to keep getting video feedback."
                    : 'Upgrade for real video frame analysis'}
                </div>
              </div>
              <button onClick={() => router.push('/pricing')} style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', background: 'none', border: '1px solid var(--primary-border)', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0 }}>Upgrade</button>
            </div>
          )}

          {/* Kick Type: only shown when more than one kick type is offered */}
          {OFFERED_KICK_TYPES.length > 1 && <div style={{ padding: '16px 20px 4px' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 10 }}>Kick Type</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              {([
                { type: 'Field goal', label: 'FIELD\nGOAL', icon: (c: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round"><line x1="12" y1="22" x2="12" y2="10"/><line x1="6" y1="10" x2="18" y2="10"/><line x1="6" y1="10" x2="6" y2="2"/><line x1="18" y1="10" x2="18" y2="2"/></svg> },
                { type: 'Kickoff',    label: 'KICKOFF',     icon: (c: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> },
                { type: 'Punt',       label: 'PUNT',        icon: (c: string) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20 Q12 3 20 7"/><polyline points="16 4 20 7 17 11"/></svg> },
              ]).filter(o => OFFERED_KICK_TYPES.includes(o.type)).map(({ type, icon, label }) => {
                const isSelected = kickType === type
                const iconColor = isSelected ? '#1BA5A8' : 'var(--text-secondary)'
                return (
                  <button
                    key={type}
                    onClick={() => setKickType(type)}
                    style={{
                      padding: '16px 8px',
                      background: isSelected ? 'rgba(27,165,168,0.1)' : 'var(--surface-1)',
                      border: `2px solid ${isSelected ? '#1BA5A8' : 'var(--border)'}`,
                      borderRadius: 14,
                      cursor: 'pointer',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                      transition: 'border-color 0.15s, background 0.15s',
                      boxShadow: isSelected ? '0 0 18px rgba(27,165,168,0.18)' : 'none',
                    }}
                  >
                    {icon(iconColor)}
                    <span style={{ fontSize: 12, fontWeight: 800, color: iconColor, textTransform: 'uppercase', letterSpacing: 2, fontFamily: 'var(--font-display)', textAlign: 'center', lineHeight: 1.3, whiteSpace: 'pre-line' }}>{label}</span>
                  </button>
                )
              })}
            </div>
          </div>}

          {analyzeError && (
            <div style={{ margin: '0 20px 8px', padding: '12px 16px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--r-md)', fontSize: 13, color: '#F87171' }}>
              {analyzeError}
              {needsSignIn && (
                <button onClick={() => { sb.auth.signOut().finally(() => router.push('/login')) }} className="btn-ghost" style={{ display: 'block', width: 'auto', marginTop: 10, padding: '8px 14px', fontSize: 13 }}>Sign in again</button>
              )}
            </div>
          )}

          {/* Filmed from: one view per clip (required for video analysis) */}
          {needsAngles && (
            <div style={{ padding: '16px 20px 4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5 }}>{firstClip ? 'Second clip filmed from' : 'Filmed from'}</div>
                {clipView === null && <span style={{ fontSize: 10, color: '#F87171', fontWeight: 700, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--r-full)', padding: '2px 8px' }}>Required</span>}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 10, lineHeight: 1.5 }}>
                Side: camera level with you, 90° to your approach, on your plant-foot side. Back: camera directly behind you on your approach line. Each check is graded only from the view Coach Mike assigns it.
              </div>
              <button type="button" onClick={openBestResults} style={{ background: 'none', border: 'none', padding: 0, margin: '-4px 0 10px', fontSize: 13, fontWeight: 700, color: 'var(--gold)', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>📹 Filming tips</button>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                {VIEWS.map(v => {
                  const on = clipView === v
                  const taken = firstClip?.view === v
                  return (
                    <button key={v} type="button" aria-pressed={on} disabled={taken} onClick={() => setClipView(v)}
                      style={{ padding: '12px 4px', borderRadius: 12, border: `2px solid ${on ? '#1BA5A8' : 'var(--border)'}`, background: on ? 'rgba(27,165,168,0.1)' : 'var(--surface-1)', color: on ? '#1BA5A8' : 'var(--text-secondary)', fontSize: 13, fontWeight: 700, cursor: taken ? 'not-allowed' : 'pointer', opacity: taken ? 0.4 : 1, fontFamily: 'var(--font-body)' }}>
                      {VIEW_LABEL[v]}{taken ? ' (clip 1)' : ''}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Tee height (sets the plant foot depth target) */}
          {kickType !== 'Punt' && (
            <div style={{ padding: '16px 20px 4px' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5 }}>Tee height</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '4px 0 10px', lineHeight: 1.5 }}>Your plant foot depth target moves back 1 inch for every inch of tee.</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {TEE_HEIGHTS.map(h => {
                  const on = teeHeight === h
                  return (
                    <button key={h} type="button" aria-pressed={on} onClick={() => setTeeHeight(h)}
                      style={{ padding: '12px 4px', borderRadius: 12, border: `2px solid ${on ? '#1BA5A8' : 'var(--border)'}`, background: on ? 'rgba(27,165,168,0.1)' : 'var(--surface-1)', color: on ? '#1BA5A8' : 'var(--text-secondary)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)' }}>
                      {h === 0 ? 'No tee' : `${teeInches(h)} in`}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Approach: 3-step or 2-step (a 2-step kicker has no First Step to mark or grade) */}
          {kickType !== 'Punt' && (
            <div style={{ padding: '16px 20px 4px' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5 }}>Approach</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '4px 0 10px', lineHeight: 1.5 }}>How many steps you take to the ball, counting the plant step.</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                {([3, 2] as ApproachSteps[]).map(n => {
                  const on = approachSteps === n
                  return (
                    <button key={n} type="button" aria-pressed={on} onClick={() => setApproachSteps(n)}
                      style={{ padding: '12px 6px', borderRadius: 12, border: `2px solid ${on ? '#1BA5A8' : 'var(--border)'}`, background: on ? 'rgba(27,165,168,0.1)' : 'var(--surface-1)', color: on ? '#1BA5A8' : 'var(--text-secondary)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                      <span>{n}-step</span>
                      <span style={{ fontSize: 11, fontWeight: 500, color: on ? '#1BA5A8' : 'var(--text-tertiary)' }}>{n === 3 ? 'First step, touch step, plant' : 'Touch step, plant'}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Leg length + kicking foot live in the profile */}
          {canVideo && bodyInputs && (bodyInputs.leg === null || bodyInputs.foot === null) && (
            <div style={{ margin: '14px 20px 0', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Add your {bodyInputs.leg === null ? 'leg length' : ''}{bodyInputs.leg === null && bodyInputs.foot === null ? ' and ' : ''}{bodyInputs.foot === null ? 'kicking foot' : ''} in your{' '}
              <button type="button" onClick={() => router.push('/profile')} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', fontSize: 12, fontFamily: 'var(--font-body)' }}>profile</button>
              {' '}for your exact lateral plant foot target.
            </div>
          )}

          {/* Submit */}
          <div style={{ padding: '12px 20px 36px' }}>
            <button
              onClick={handleAnalyzeClick}
              disabled={!canSubmit}
              style={{
                position: 'relative',
                overflow: 'hidden',
                width: '100%',
                minHeight: 64,
                padding: '18px',
                background: canSubmit
                  ? 'linear-gradient(135deg, rgba(27,165,168,0.18) 0%, rgba(27,165,168,0.06) 50%, rgba(27,165,168,0.16) 100%)'
                  : 'var(--surface-1)',
                border: `2px solid ${canSubmit ? '#1BA5A8' : 'var(--border)'}`,
                borderRadius: 18,
                cursor: canSubmit ? 'pointer' : 'not-allowed',
                fontFamily: 'var(--font-display)',
                fontSize: 18,
                fontWeight: 800,
                color: canSubmit ? '#1BA5A8' : 'var(--text-tertiary)',
                letterSpacing: 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                boxShadow: canSubmit ? '0 0 28px rgba(27,165,168,0.18), inset 0 1px 0 rgba(255,255,255,0.08)' : 'none',
                transition: 'border-color 0.25s, color 0.25s, background 0.25s, box-shadow 0.25s',
              }}
            >
              {canSubmit && (
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', borderRadius: 16, pointerEvents: 'none' }}>
                  <div style={{ position: 'absolute', top: 0, bottom: 0, width: '35%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)', animation: 'shimmerSlide 2.4s ease-in-out infinite' }} />
                </div>
              )}
              <span style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                {canVideo && videoFile && !trimDone ? (
                  <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>Trim Clip First</>
                ) : canVideo && videoFile && trimDone ? (
                  <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>Select Frames</>
                ) : (
                  <><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>Analyze Kick</>
                )}
              </span>
            </button>
            {needsAngles && clipView === null ? (
              <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>Choose where the clip was filmed from to continue</div>
            ) : null}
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
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 4 }}>Trim your clip</div>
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
                  setPhaseCaptures(freshCaptures(clipView))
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
          <div style={{ background: '#000', flexShrink: 0, position: 'relative' }}>
            <video
              ref={frameVideoRef}
              src={videoObjectUrl}
              muted playsInline preload="auto"
              style={{ width: '100%', maxHeight: '42vw', objectFit: 'contain', display: 'block' }}
              onLoadedMetadata={() => {
                const vid = frameVideoRef.current
                // Open at the last moment marked before this one (Contact: the Backswing Top frame).
                const prev = phaseCaptures.slice(0, activePhase).reverse().find(c => c && !c.skipped)
                const t0 = prev ? prev.timestampSec : trimStartRef.current
                if (vid) { vid.currentTime = t0; setFrameTimeDisplay(t0); vid.play().then(() => vid.pause()).catch(() => {}) }
              }}
              onTimeUpdate={() => { if (frameVideoRef.current) setFrameTimeDisplay(frameVideoRef.current.currentTime) }}
            />
            {activePhase === CONTACT_IDX && snap.status === 'tap' && (
              <div onClick={handleBallTap} style={{ position: 'absolute', inset: 0, cursor: 'crosshair' }}>
                <div style={{ position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)', background: 'rgba(0,0,0,0.75)', color: '#fff', fontSize: 12, fontWeight: 700, padding: '6px 12px', borderRadius: 'var(--r-full)', whiteSpace: 'nowrap', pointerEvents: 'none' }}>Tap the ball on the tee</div>
              </div>
            )}
            {activePhase === CONTACT_IDX && (() => {
              const m = ballMarker()
              return m ? <div style={{ position: 'absolute', left: m.left - 14, top: m.top - 14, width: 28, height: 28, borderRadius: '50%', border: '2px solid var(--primary)', boxShadow: '0 0 0 2px rgba(0,0,0,0.5)', pointerEvents: 'none' }} /> : null
            })()}
          </div>
          <div style={{ flex: 1, padding: '20px', display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 3 }}>{(() => { const order = PHASES.map((_, i) => i).filter(i => !phaseCaptures[i]?.notInApproach); return `Step ${order.indexOf(activePhase) + 1} of ${order.length}` })()}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05 }}>{PHASES[activePhase]}{clipView ? <span style={{ fontSize: 13, color: 'var(--sage)', fontWeight: 600, marginLeft: 8 }}>{VIEW_LABEL[clipView]} clip</span> : null}</div>
              </div>
              {phaseCaptures.some(c => c !== null) && (
                <button onClick={() => setStep('review')} style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-full)', padding: '6px 14px', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0, marginTop: 2 }}>Review →</button>
              )}
            </div>
            <div style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{PHASE_DESCRIPTIONS[PHASES[activePhase]]}</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {PHASES.map((_, i) => {
                const cap = phaseCaptures[i]
                if (cap?.notInApproach) return null
                const isDone = cap !== null; const isActive = i === activePhase
                return (
                  <div key={i} style={{ height: 6, width: isActive ? 24 : 6, borderRadius: 3, background: isDone ? (cap.skipped ? 'var(--border)' : 'var(--primary)') : isActive ? 'var(--primary)' : 'var(--surface-2)', border: `1px solid ${isActive ? 'var(--primary)' : isDone ? 'transparent' : 'var(--border)'}`, transition: 'all 0.25s ease' }} />
                )
              })}
            </div>
            {poseLoadBar()}
            {activePhase === CONTACT_IDX && contactPanel()}
            {(activePhase !== CONTACT_IDX || snap.status === 'manual') && (<>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>{fmtTs(frameTimeDisplay)}</span>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>clip: {fmtTs(trimStart)} → {fmtTs(trimEnd > trimStart ? trimEnd : videoDuration || 0)}</span>
              </div>
              <input type="range" min={trimStart} max={trimEnd > trimStart ? trimEnd : (videoDuration || 10)} step={0.033} value={frameTimeDisplay}
                onChange={e => { const t = Number(e.target.value); if (frameVideoRef.current) frameVideoRef.current.currentTime = t; setFrameTimeDisplay(t) }}
                style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer', height: 24 }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6 }}>
              {[{ label: '← 0.1s', delta: -0.1 }, { label: '← 1f', delta: -0.033 }, { label: '1f →', delta: 0.033 }, { label: '0.1s →', delta: 0.1 }].map(({ label, delta }) => (
                <button key={label} onClick={() => stepFrameInSelector(delta)} style={{ padding: '10px 4px', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', fontSize: 11, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', fontFamily: 'var(--font-mono)' }}>{label}</button>
              ))}
            </div>
            </>)}
            {/* Right under the frame-step buttons, so it stays on screen when the kicker zooms in. */}
            <div style={{ marginTop: 2, display: 'flex', gap: 8 }}>
              {activePhase > 0 && (
                <button onClick={redoPhase} style={{ padding: '12px 14px', background: 'none', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0 }}>← Back</button>
              )}
              <button onClick={skipPhase} style={{ padding: '12px 14px', background: 'none', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-body)', flexShrink: 0 }}>Skip</button>
              {activePhase === CONTACT_IDX && snap.status === 'confirm' ? (
                <button onClick={() => confirmContact(false)} disabled={checkingPose} style={{ flex: 1, padding: '12px 14px', background: 'linear-gradient(180deg, #137F82 0%, #0F7174 100%)', border: '1px solid rgba(46,196,198,0.55)', borderRadius: 'var(--r-lg)', boxShadow: '0 3px 0 #0B5153', fontSize: 16, fontWeight: 700, color: '#FFFFFF', cursor: checkingPose ? 'wait' : 'pointer', fontFamily: 'var(--font-body)', opacity: checkingPose ? 0.6 : 1 }}>{checkingPose ? 'Checking your position…' : "Yes, that's contact →"}</button>
              ) : activePhase === CONTACT_IDX && snap.status !== 'manual' ? null : (
                <button onClick={capturePhaseFrame} style={{ flex: 1, padding: '12px 14px', background: 'linear-gradient(180deg, #137F82 0%, #0F7174 100%)', border: '1px solid rgba(46,196,198,0.55)', borderRadius: 'var(--r-lg)', boxShadow: '0 3px 0 #0B5153', fontSize: 16, fontWeight: 700, color: '#FFFFFF', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Confirm this frame →</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── REVIEW ── */}
      {step === 'review' && (
        <div className="scroll-body" style={{ padding: '24px 20px 100px' }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 6 }}>Review Your Frames</div>
            <div style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.5 }}>Tap any frame to redo it. When you're satisfied, get your AI analysis.</div>
          </div>
          {firstClip && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 8 }}>{VIEW_LABEL[firstClip.view]} clip</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                {firstClip.captures.map((c, i) => (
                  <div key={i} title={PHASES[i]} style={{ aspectRatio: '1', borderRadius: 6, overflow: 'hidden', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)' }}>
                    {c && !c.skipped && <img src={c.thumbnailDataUrl} alt={PHASES[i]} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                  </div>
                ))}
              </div>
            </div>
          )}
          {clipView && <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 8 }}>{VIEW_LABEL[clipView]} clip</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
            {PHASES.map((phase, i) => {
              const cap = phaseCaptures[i]
              if (!cap) return (
                <div key={i} style={{ aspectRatio: '16/9', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px dashed var(--border)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 8 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 2, fontWeight: 700, textAlign: 'center' }}>{phase}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>not set</div>
                </div>
              )
              if (cap.notInApproach) return (
                <div key={i} style={{ aspectRatio: '16/9', background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 8, opacity: 0.7 }}>
                  <div style={{ fontSize: 13, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 2, fontWeight: 700, textAlign: 'center' }}>{phase}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>not in a 2-step approach</div>
                </div>
              )
              if (cap.skipped) return (
                <button key={i} onClick={() => redoPhaseAt(i)} style={{ aspectRatio: '16/9', background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 8, cursor: 'pointer' }}>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 2, fontWeight: 700, textAlign: 'center' }}>{phase}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>skipped · redo</div>
                </button>
              )
              return (
                <button key={i} onClick={() => redoPhaseAt(i)} style={{ position: 'relative', aspectRatio: '16/9', border: '2px solid var(--primary-border)', borderRadius: 'var(--r-md)', overflow: 'hidden', cursor: 'pointer', background: '#000', padding: 0, display: 'block' }}>
                  <img src={cap.thumbnailDataUrl} alt={phase} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(0,0,0,0.9))', padding: '14px 5px 4px' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#fff', textTransform: 'uppercase', letterSpacing: 2 }}>{phase}</div>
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
            const issues = reviewTimingIssues()
            if (!issues.length) return null
            return (
              <div style={{ padding: '12px 14px', background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.35)', borderRadius: 'var(--r-md)', marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#FBBF24', marginBottom: 6 }}>Check these frames</div>
                {issues.map((iss, k) => (
                  <div key={k} style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 8 }}>
                    {iss.clip ? <b>{iss.clip} clip: </b> : null}{iss.message}
                    {!iss.clip && (
                      <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                        {iss.phases.map(ph => (
                          <button key={ph} onClick={() => redoPhaseAt(PHASES.indexOf(ph as typeof PHASES[number]))} style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-full)', padding: '4px 10px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Redo {ph}</button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          })()}
          {(() => {
            const confirmed = phaseCaptures.filter(c => c && !c.skipped).length
            const skipped = phaseCaptures.filter(c => c && c.skipped).length
            return <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 24 }}>{confirmed} frame{confirmed !== 1 ? 's' : ''} ready{skipped > 0 ? ` · ${skipped} skipped` : ''}</div>
          })()}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {analyzeError && (
              <div style={{ padding: '12px 16px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--r-md)', fontSize: 13, color: '#F87171', lineHeight: 1.5 }}>{analyzeError}
              {needsSignIn && (
                <button onClick={() => { sb.auth.signOut().finally(() => router.push('/login')) }} className="btn-ghost" style={{ display: 'block', width: 'auto', marginTop: 10, padding: '8px 14px', fontSize: 13 }}>Sign in again</button>
              )}
</div>
            )}
            <button
              className="btn-primary"
              onClick={analyze}
              disabled={submitting || phaseCaptures.filter(c => c && !c.skipped).length === 0}
              style={{ fontFamily: 'var(--font-display)', fontSize: 16, letterSpacing: 0.3, opacity: submitting || phaseCaptures.filter(c => c && !c.skipped).length === 0 ? 0.4 : 1 }}
            >
              {reviewTimingIssues().length ? 'Analyze anyway →' : 'Get My Analysis →'}
            </button>
            {!firstClip && clipView && (
              <button
                onClick={addSecondClip}
                style={{ background: 'var(--surface-1)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-md)', color: 'var(--primary)', fontSize: 13, fontWeight: 700, padding: '12px', cursor: 'pointer', fontFamily: 'var(--font-body)' }}
              >
                + Add a {clipView === 'side' ? 'back' : 'side'} clip (optional)
              </button>
            )}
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
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 6 }}>Analyzing your kick</div>
            {poseLoadBar()}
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
                <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', background: isDone ? 'rgba(27,165,168,0.04)' : 'var(--surface-1)', border: `1px solid ${isDone ? 'rgba(27,165,168,0.2)' : isActive ? 'var(--primary-border)' : 'var(--border)'}`, borderRadius: 'var(--r-lg)', opacity: i > loadStep + 1 ? 0.3 : 1, transform: isActive ? 'scale(1.01)' : 'scale(1)', transition: 'all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: isDone ? 'rgba(27,165,168,0.15)' : isActive ? 'rgba(27,165,168,0.08)' : 'var(--surface-2)', border: `1px solid ${isDone || isActive ? 'var(--primary-border)' : 'var(--border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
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

          {saveFailed && (
            <div role="alert" style={{ margin: '12px 20px 0', display: 'flex', alignItems: 'center', gap: 12, background: 'var(--danger-subtle)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 'var(--r-md)', padding: '12px 14px' }}>
              <div style={{ flex: 1, fontSize: 14, fontWeight: 700, color: '#F87171' }}>Couldn&apos;t save this kick</div>
              <button onClick={retrySave} disabled={retryingSave} className="btn-ghost" style={{ width: 'auto', padding: '8px 14px', fontSize: 13 }}>
                {retryingSave ? 'Saving…' : 'Try again'}
              </button>
            </div>
          )}
          {savedKickId && (
            <FavoriteStar favorited={isFavorite} onToggle={toggleResultFavorite} style={{ position: 'absolute', top: 10, right: 16, zIndex: 2 }} />
          )}

          {/* Phase 1: Tier badge */}
          <div style={{ padding: savedKickId ? '52px 20px 0' : '28px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: revealPhase >= 1 ? 1 : 0, transform: revealPhase >= 1 ? 'none' : 'translateY(-8px)', transition: 'opacity 0.4s ease, transform 0.4s ease', animation: revealPhase === 1 ? 'badgeIn 0.6s cubic-bezier(0.34,1.56,0.64,1) forwards' : 'none' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 4 }}>{kickType}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, opacity: resultOvr === null || scoreRevealed ? 1 : 0, transition: 'opacity 0.4s ease' }}>{resultOvr === null ? 'Unscored' : getTier(resultOvr)}</div>
              </div>
            </div>
            {resultOvr !== null && <div style={{ opacity: scoreRevealed ? 1 : 0, transition: 'opacity 0.4s ease' }}><ScoreInfo info={KID.formScore} style={{ flexDirection: 'column', gap: 6 }}><GoalpostOVR ovr={resultOvr} tier={getTier(resultOvr)} size="lg" /></ScoreInfo></div>}
          </div>

          {/* Phase 2: Score */}
          <div style={{ padding: '16px 20px 0', opacity: revealPhase >= 2 ? 1 : 0, transition: 'opacity 0.3s ease' }}>
            {resultOvr !== null && revealPhase >= 2 ? (
              <ScoreReveal score={resultOvr} color={formScoreColor(resultOvr)} celebration={celebration} onDone={() => setScoreRevealed(true)} />
            ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              <div
                style={{
                  fontFamily: 'var(--font-mono)', fontSize: 72, fontWeight: 900, lineHeight: 1,
                  color: formScoreColor(resultOvr),
                  letterSpacing: -2,
                }}
              >
                {resultOvr === null ? '—' : ''}
              </div>
              <div style={{ paddingBottom: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5 }}>Form score</div>
              </div>
            </div>
            )}
            {resultV2?.noVideo && (
              <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                No video, so nothing could be graded and this kick doesn&apos;t count toward your OVR. Upload a video to get Coach Mike&apos;s 10 checkpoints graded.
              </div>
            )}
          </div>

          {/* Phase 3: Attribute chips */}
          {resultV2 ? (
            <div style={{ margin: '16px 20px 0', display: 'flex', flexDirection: 'column', gap: 10 }}><AttributeChips analysis={resultV2} revealed={revealedCount} /><UnlockTips analysis={resultV2} onSeeTips={() => setTipsSheet(true)} />{tipsSheet && <BestResultsSheet onClose={() => setTipsSheet(false)} />}</div>
          ) : (
          <div style={{ display: 'flex', gap: 6, margin: '16px 20px 0', overflow: 'hidden' }}>
            {[
              { label: 'TEC', value: result.techniqueScore },
              { label: 'APP', value: result.approachAttr },
              { label: 'PLT', value: result.plantAttr },
              { label: 'FWD', value: result.hipAttr },
              { label: 'FLW', value: result.followAttr },
              { label: 'CON', value: result.contactAttr },
            ].map(({ label, value }, i) => (
              <div key={label} style={{ flex: 1, background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 10, padding: '10px 2px', textAlign: 'center', opacity: i < revealedCount ? 1 : 0, transform: i < revealedCount ? 'none' : 'translateY(8px)', transition: 'opacity 0.3s ease, transform 0.3s ease' }}>
                <div style={{ fontFamily: 'var(--font-num)', fontSize: 24, fontWeight: 800, color: formScoreColor(value), lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value ?? '—'}</div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 3 }}>{label}</div>
              </div>
            ))}
          </div>
          )}

          {/* Phase 4: Technique breakdown */}
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, padding: '20px 20px 12px', opacity: revealPhase >= 4 ? 1 : 0, transition: 'opacity 0.3s ease' }}>Technique Breakdown</div>
          {resultV2 ? (
            <div style={{ padding: '0 20px' }}>
              <AttributeCards analysis={resultV2} revealed={techRevealed}
                picture={a => <CheckpointThumbs checkKey={a.key} checkName={a.name} frames={resultKickFrames} inputs={(result as any)?.inputs ?? {}} aiVision={aiVision} onToggleVision={toggleAiVision} />}
                action={(a, i) => (a.tone === 'bad' || a.tone === 'warn') ? (
                <>
                  <button
                    onClick={() => { if (isPro) { router.push('/coach-chat') } else { setExpandedUpgrade(expandedUpgrade === i ? null : i) } }}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 20px', borderTop: '1px solid var(--border)', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)' }}
                  >
                    <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: a.tone === 'bad' ? '#F87171' : '#FBBF24' }}>Work on this with your AI coach →</span>
                  </button>
                  {!isPro && expandedUpgrade === i && (
                    <div style={{ padding: '14px 20px 16px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                      <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600, marginBottom: 8 }}>Get drills for this from your AI coach</div>
                      <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ fontSize: 13, padding: '10px 16px', width: 'auto' }}>Upgrade to Pro →</button>
                    </div>
                  )}
                </>
              ) : null} />
            </div>
          ) : (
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
                    {area?.feedback && <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{area.feedback}</p>}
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
                          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.5 }}>Your AI Coach can give you specific drills and technique corrections for this area.</div>
                          <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ fontSize: 13, padding: '10px 16px', width: 'auto' }}>Upgrade to Pro →</button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>
          )}

          {/* Phase 5: AI Feedback + Frame slideshow */}
          <div style={{ opacity: revealPhase >= 5 ? 1 : 0, transform: revealPhase >= 5 ? 'none' : 'translateY(16px)', transition: 'opacity 0.4s ease, transform 0.4s ease' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, padding: '20px 20px 12px' }}>AI Feedback</div>
            <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.04)', padding: '20px', marginBottom: 12 }}>
              <div style={{ fontSize: 12, color: '#F87171', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>{result.topFix}{resultV2?.noVideo ? '' : resultV2 && !resultV2.topFixKey ? '' : ' — fix this first'}</div>
              <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{result.topFixDetail}</p>
            </div>
            {result.strength && (
            <div style={{ margin: '0 20px', borderRadius: 'var(--r-lg)', border: '1px solid var(--primary-border)', background: 'var(--primary-subtle)', padding: '20px', marginBottom: 20 }}>
              <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>{result.strength} — your strength</div>
              <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>{result.strengthDetail}</p>
            </div>
            )}

            {/* Frame slideshow */}
            {slideshowFrames.length > 0 && slideshowFrames.some(c => c.analysis) && (
              <div style={{ marginBottom: 4 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, padding: '0 20px 10px' }}>Frame Analysis</div>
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
                  {(() => {
                    const cap = slideshowFrames[slideshowIndex]
                    // AI Vision on every frame, once its body points have been looked for (in the background).
                    const tracked = !!cap?.pose && !!cap.analysisDataUrl
                    const frame = cap?.pose && 'contact' in cap.pose ? cap.pose.contact : null
                    const contactCap = cap ? slideshowFrames.find(c => c.phase === 'Contact' && c.view === cap.view) : undefined
                    const contactFrame = contactCap?.pose && 'contact' in contactCap.pose ? contactCap.pose.contact : null
                    const inputs = (result as any)?.inputs ?? {}
                    const vision = tracked
                    return (
                      <div style={{ position: 'relative', width: '100%', height: '56vw', maxHeight: 300 }}>
                        {/* The full-size frame (true shape), so the body points line up. */}
                        <img key={slideshowIndex} src={cap?.analysisDataUrl || cap?.thumbnailDataUrl} alt={cap?.phase} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                        {tracked && aiVision && (
                          <AIVisionOverlay key={`v${slideshowIndex}`} frame={frame} phase={cap.phase} view={cap.view} contactFrame={contactFrame}
                            kickingFoot={inputs.kickingFoot ?? null} javelin={inputs.javelin} plantSkip={inputs.plantSkip}
                            ball={cap.ball ?? null} cameraMoved={cap.cameraMoved} />
                        )}
                        {vision && <AIVisionToggle on={aiVision} onToggle={toggleAiVision} />}
                      </div>
                    )
                  })()}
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
                  const ratingColor = pa.rating === 'Good' ? '#4ADE80' : pa.rating === 'Fix this' ? '#F87171' : pa.rating === 'Not scored' ? 'var(--text-tertiary)' : '#FBBF24'
                  const ratingBg = pa.rating === 'Good' ? 'rgba(74,222,128,0.12)' : pa.rating === 'Fix this' ? 'rgba(239,68,68,0.12)' : pa.rating === 'Not scored' ? 'var(--surface-1)' : 'rgba(251,191,36,0.12)'
                  const ratingBorder = pa.rating === 'Good' ? 'rgba(74,222,128,0.28)' : pa.rating === 'Fix this' ? 'rgba(239,68,68,0.28)' : pa.rating === 'Not scored' ? 'var(--border)' : 'rgba(251,191,36,0.28)'
                  return (
                    <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', borderTop: '1px solid var(--border)', padding: '16px 20px 22px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                        <div>
                          <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 700, color: 'var(--text)', lineHeight: 1.1 }}>{cap.phase}</div>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--sage)', marginTop: 2 }}>{fmtTs(cap.timestampSec)}</div>
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 700, color: ratingColor, background: ratingBg, border: `1px solid ${ratingBorder}`, borderRadius: 'var(--r-full)', padding: '4px 12px' }}>{pa.rating || 'Good'}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {pa.whatLooksCorrect && (
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#4ADE80', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Looks Correct</div>
                          <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{pa.whatLooksCorrect}</p>
                        </div>
                        )}
                        {pa.whatNeedsWork && (
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#FBBF24', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Needs Work</div>
                          <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>{pa.whatNeedsWork}</p>
                        </div>
                        )}
                        {pa.actionableFix && (
                        <div style={{ background: 'rgba(27,165,168,0.06)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-md)', padding: '12px 14px' }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 5 }}>Fix</div>
                          <p style={{ fontSize: 13, color: '#fff', lineHeight: 1.65, margin: 0 }}>{pa.actionableFix}</p>
                        </div>
                        )}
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
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 10 }}>Your Kick</div>
                {firstClip && (
                  <>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>{VIEW_LABEL[firstClip.view]} clip</div>
                    <video {...kickVideoProps(firstClip.objectUrl)} style={{ width: '100%', borderRadius: 'var(--r-lg)', display: 'block', background: '#000', marginBottom: 12 }} />
                    {clipView && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>{VIEW_LABEL[clipView]} clip</div>}
                  </>
                )}
                <video ref={resultVideoRef} {...kickVideoProps(videoObjectUrl)} style={{ width: '100%', borderRadius: 'var(--r-lg)', display: 'block', background: '#000' }} />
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
            {saved && framesFailed && (
              <button type="button" onClick={retryFrames} disabled={retryingFrames}
                style={{ display: 'block', width: '100%', marginBottom: 14, padding: '10px 12px', borderRadius: 'var(--r-md)', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 700, color: '#FBBF24', background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.4)' }}>
                {retryingFrames ? 'Saving frames…' : "Your frames couldn't be saved. Tap to try again."}
              </button>
            )}
            {/* Optional made/missed and distance, for the recruiting profile only (never scored, never sent to the AI). */}
            {saved && savedKickId && kickType === 'Field goal' && (
              <KickResultCard sb={sb} userId={userId} kickId={savedKickId} result={null} distance={null} style={{ marginBottom: 14 }} />
            )}
            {/* Share button */}
            {saved && (
              <button
                onClick={() => {
                  const scorePart = resultOvr === null ? ' (not scored)' : `: Form ${resultOvr} (${getTier(resultOvr)})`
                  const text = `${kickType}${scorePart} | ProForm AI Lab`
                  navigator.clipboard.writeText(text).then(() => { setCopiedShare(true); setTimeout(() => setCopiedShare(false), 2500) }).catch(() => {})
                }}
                style={{ width: '100%', padding: '14px', background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', fontSize: 14, fontWeight: 700, color: copiedShare ? '#4ADE80' : 'var(--text)', cursor: 'pointer', fontFamily: 'var(--font-display)', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, transition: 'color 0.2s, border-color 0.2s', borderColor: copiedShare ? 'rgba(74,222,128,0.4)' : 'var(--border)' }}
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
