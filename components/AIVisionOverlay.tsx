'use client'
// AI Vision: the body points the app found on the athlete's own frame, drawn over it, with
// lines matching Coach Mike's reference photos for that frame's checkpoint.
// Display only. Numbers appear only for the two measured, graded checkpoints (javelin angle
// and plant skip distance), and they are the values saved with the analysis, so they always
// match the graded result. Every other frame shows lines and guides only, never degrees or
// targets. Animations stop with "Reduce motion".
import { useEffect, useState } from 'react'
import {
  JAVELIN_BANDS, OVERLAY_BONES, OVERLAY_JOINTS, javelinOverlay, legIds, overlayPoint, raisedLegSide, skipOverlay,
  type JavelinMeasure, type OverlayPt, type PoseFrame, type SkipMeasure,
} from '@/lib/pose'
import type { KickingFoot, View } from '@/lib/checks'
import type { FramePoint } from '@/lib/momentChecks'

const TEAL = '#2DD4D7'
const GOLD = '#F2B33D'
const GUIDE = '#E8FFFF'
export const UNCLEAR_NOTE = 'AI Vision: body points unclear in this frame'

const JAVELIN_NOT_MEASURED: Record<string, string> = {
  low_confidence: 'Javelin not measured: body points unclear in this frame',
  not_side_on: "Javelin not measured: camera wasn't square to the side",
  no_person: 'Javelin not measured: no kicker found in this frame',
  not_measured: "Javelin couldn't be measured on this frame",
}

const hud = (color: string): React.CSSProperties => ({
  alignSelf: 'flex-start', fontSize: 11, fontWeight: 800, letterSpacing: 1, color, background: 'rgba(6,14,18,0.8)',
  border: `1px solid ${color}`, borderRadius: 999, padding: '3px 9px', fontFamily: 'var(--font-body)', boxShadow: `0 0 12px ${color}55`,
})

const mid = (a: OverlayPt | null, b: OverlayPt | null): OverlayPt | null =>
  a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null

/** "Contact (Side)" -> Contact. */
export const baseMoment = (phase: string) => phase.replace(/\s*\((Side|Back)\)\s*$/i, '').trim()

export default function AIVisionOverlay({ frame, phase, view, contactFrame, kickingFoot, javelin, plantSkip, ball, cameraMoved, compact }: {
  /** Body points on this frame; null when no kicker was found. */
  frame: PoseFrame | null
  /** The frame's moment: Stance, First Step, Touch Step, Backswing Top, Contact, High Leg, Plant Skip. */
  phase: string
  view: View
  /** Plant Skip only: the Contact frame's points in the same view, for where the plant foot started. */
  contactFrame?: PoseFrame | null
  kickingFoot: KickingFoot | null
  javelin?: JavelinMeasure
  plantSkip?: SkipMeasure
  /** Contact only: where the kicker tapped the ball (0..1 of the frame). */
  ball?: FramePoint | null
  /** Plant Skip only: the camera moved after contact, so no skip arrow. */
  cameraMoved?: boolean
  /** Small picture: lines only, no readouts, labels or notes. */
  compact?: boolean
}) {
  const moment = baseMoment(phase)
  if (!frame) return compact ? null : <Note text={UNCLEAR_NOTE} />

  const W = frame.width, H = frame.height
  // 1% of the long side, so sizes scale with the picture (doubled on small pictures so lines stay visible).
  const u = (Math.max(W, H) / 100) * (compact ? 2 : 1)
  const pt = (i: number) => overlayPoint(frame, i)
  const pts = new Map<number, OverlayPt>()
  for (const i of OVERLAY_JOINTS) { const p = pt(i); if (p) pts.set(i, p) }

  const sideContact = view === 'side' && moment === 'Contact'
  const sideSkip = view === 'side' && moment === 'Plant Skip'

  // Measured checkpoints (side view): unchanged from the original AI Vision.
  const jav = sideContact && javelin?.ok ? javelinOverlay(frame, kickingFoot) : null
  const javIn = javelin?.ok ? javelin.leanDeg >= JAVELIN_BANDS.correctMin && javelin.leanDeg <= JAVELIN_BANDS.correctMax : false
  const foot = sideContact ? javelinOverlay(frame, kickingFoot) : null
  const skip = moment === 'Plant Skip' && !cameraMoved && contactFrame && contactFrame.width === W && contactFrame.height === H
    ? skipOverlay(contactFrame, frame, kickingFoot) : null
  const javNote = sideContact && javelin && !javelin.ok ? JAVELIN_NOT_MEASURED[javelin.reason] : null

  // ── Drawing pieces ──
  const line = (p: OverlayPt[], key: string, color = TEAL) => (
    <polyline key={key} className="pfv-javelin" pathLength={1} points={p.map(q => `${q.x},${q.y}`).join(' ')}
      fill="none" stroke={color} strokeWidth={1.1 * u} strokeLinecap="round" strokeLinejoin="round" filter="url(#pfv-glow)" />
  )
  const guide = (a: OverlayPt, b: OverlayPt, key: string) => (
    <line key={key} className="pfv-ring" x1={a.x} y1={a.y} x2={b.x} y2={b.y}
      stroke={GUIDE} strokeOpacity={0.7} strokeWidth={0.35 * u} strokeDasharray={`${1.4 * u} ${1.1 * u}`} strokeLinecap="round" />
  )
  const arrow = (a: OverlayPt, b: OverlayPt, key: string) => (
    <line key={key} className="pfv-bone" pathLength={1} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
      stroke={GOLD} strokeWidth={0.8 * u} strokeLinecap="round" markerEnd="url(#pfv-arrow)" filter="url(#pfv-glow)" />
  )
  const ring = (p: OverlayPt, key: string, faint = false) => faint
    ? <ellipse key={key} cx={p.x} cy={p.y} rx={4.2 * u} ry={1.8 * u} fill="none" stroke={GOLD} strokeOpacity={0.45} strokeWidth={0.5 * u} strokeDasharray={`${u} ${u}`} />
    : <ellipse key={key} className="pfv-ring" cx={p.x} cy={p.y} rx={4.2 * u} ry={1.8 * u} fill="none" stroke={GOLD} strokeWidth={0.6 * u} filter="url(#pfv-glow)" />

  // Head (between the ears, else the nose), shoulders and hips.
  const head = mid(pt(7), pt(8)) ?? pt(7) ?? pt(8) ?? pt(0)
  const ls = pt(11), rs = pt(12), lh = pt(23), rh = pt(24)
  const shoulders = mid(ls, rs), hips = mid(lh, rh)
  /** Thin vertical guide through a point, from above the head to below the hips. */
  const vertical = (at: OverlayPt, top: number, bottom: number, key: string) =>
    guide({ x: at.x, y: top - 6 * u }, { x: at.x, y: bottom + 6 * u }, key)
  /** Thin level guide at shoulder height, a little wider than the shoulders. */
  const level = (a: OverlayPt, b: OverlayPt, key: string) => {
    const y = (a.y + b.y) / 2, x0 = Math.min(a.x, b.x) - 8 * u, x1 = Math.max(a.x, b.x) + 8 * u
    return guide({ x: x0, y }, { x: x1, y }, key)
  }

  // ── Lines for this frame's checkpoint. null = the points needed aren't clear. ──
  let lines: JSX.Element[] | null = []
  let labels: JSX.Element[] = []
  if (moment === 'Stance' || moment === 'First Step' || moment === 'Touch Step') {
    if (view === 'side') {
      // Tall body: head over hips, against a vertical guide.
      const hip = hips ?? lh ?? rh
      lines = head && hip ? [vertical(hip, head.y, hip.y, 'v'), line([head, hip], 'torso')] : null
    } else if (moment === 'Stance') {
      // From behind: spine and shoulders level.
      lines = shoulders && hips && ls && rs ? [level(ls, rs, 'lvl'), line([shoulders, hips], 'spine'), line([ls, rs], 'sh')] : null
    } else {
      // From behind: both sides of the torso and shoulders level.
      lines = ls && rs && lh && rh ? [level(ls, rs, 'lvl'), line([ls, lh], 'tl'), line([rs, rh], 'tr'), line([ls, rs], 'sh')] : null
    }
  } else if (moment === 'Backswing Top') {
    if (view === 'side') {
      const k = legIds(raisedLegSide(frame, kickingFoot))
      const knee = pt(k.knee), ankle = pt(k.ankle)
      lines = knee && ankle ? [guide({ x: knee.x - 14 * u, y: knee.y }, { x: knee.x + 14 * u, y: knee.y }, 'h'), line([knee, ankle], 'shin')] : null
    }
  } else if (moment === 'Contact' && view === 'back') {
    // Lateral plant foot location: inside of the plant foot to the ball.
    const plant = legIds(raisedLegSide(frame, kickingFoot) === 'left' ? 'right' : 'left')
    const footPts = [pt(plant.heel), pt(plant.toe), pt(plant.ankle)].filter((p): p is OverlayPt => !!p)
    if (!footPts.length) lines = null
    else {
      const centre = { x: footPts.reduce((s, p) => s + p.x, 0) / footPts.length, y: Math.max(...footPts.map(p => p.y)) }
      const b = ball ? { x: ball.x * W, y: ball.y * H } : null
      lines = [ring(centre, 'pf')]
      labels = [label(centre.x, centre.y + 6 * u, 'PLANT FOOT', GOLD, 'pfl')]
      if (b) {
        const inside = footPts.reduce((best, p) => (Math.abs(p.x - b.x) < Math.abs(best.x - b.x) ? p : best))
        lines.push(line([{ x: inside.x, y: centre.y }, b], 'lat'))
        lines.push(<circle key="ball" className="pfv-ring" cx={b.x} cy={b.y} r={2.2 * u} fill="none" stroke={TEAL} strokeWidth={0.6 * u} filter="url(#pfv-glow)" />)
      }
    }
  } else if (moment === 'High Leg') {
    const k = legIds(raisedLegSide(frame, kickingFoot))
    const hip = pt(k.hip), knee = pt(k.knee), ankle = pt(k.ankle)
    if (view === 'side') lines = hip && knee && ankle ? [line([hip, knee, ankle], 'leg')] : null
    else lines = hip && ankle ? [arrow(hip, ankle, 'dir')] : null // From behind: the direction the leg is travelling.
  } else if (moment === 'Plant Skip' && view === 'back') {
    // From behind: where the plant foot was at Contact -> where it landed (camera still only).
    if (skip) {
      lines = skip.visible ? [ring(skip.from, 'from', true), ...(Math.hypot(skip.to.x - skip.from.x, skip.to.y - skip.from.y) > 1.5 * u ? [arrow(skip.from, skip.to, 'skip')] : []), ring(skip.to, 'to')] : null
    }
  }
  if (!sideContact && !sideSkip && pts.size < 4) lines = null
  if (lines === null) return compact ? null : <Note text={UNCLEAR_NOTE} />

  // Label: kept inside the picture.
  function label(x: number, y: number, text: string, color: string, key: string) {
    const fs = 3.6 * u, w = text.length * fs * 0.58 + 2.4 * u, h = fs + 1.8 * u
    const lx = Math.min(Math.max(x - w / 2, u), W - w - u), ly = Math.min(Math.max(y - h / 2, u), H - h - u)
    return (
      <g key={key} className="pfv-label">
        <rect x={lx} y={ly} width={w} height={h} rx={h / 2} fill="rgba(6,14,18,0.78)" stroke={color} strokeWidth={0.3 * u} />
        <text x={lx + w / 2} y={ly + h / 2} fill={color} fontSize={fs} fontWeight={800} textAnchor="middle" dominantBaseline="central"
          style={{ fontFamily: 'var(--font-body), system-ui, sans-serif', letterSpacing: 0.1 * u }}>{text}</text>
      </g>
    )
  }

  return (
    <>
      <svg className="pf-vision" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
        <defs>
          <filter id="pfv-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={0.9 * u} result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <marker id="pfv-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={GOLD} />
          </marker>
        </defs>

        {/* Skeleton */}
        <g stroke={TEAL} strokeOpacity={0.45} strokeWidth={0.45 * u} strokeLinecap="round">
          {OVERLAY_BONES.map(([a, b]) => {
            const p = pts.get(a), q = pts.get(b)
            return p && q ? <line key={`${a}-${b}`} className="pfv-bone" pathLength={1} x1={p.x} y1={p.y} x2={q.x} y2={q.y} /> : null
          })}
        </g>

        {/* Checkpoint lines and guides (no numbers) */}
        {lines}

        {/* Javelin: shoulder -> hip -> plant knee */}
        {jav && (
          <polyline className="pfv-javelin" pathLength={1} points={`${jav.shoulder.x},${jav.shoulder.y} ${jav.hip.x},${jav.hip.y} ${jav.knee.x},${jav.knee.y}`}
            fill="none" stroke={javIn ? TEAL : GOLD} strokeWidth={1.1 * u} strokeLinecap="round" strokeLinejoin="round" filter="url(#pfv-glow)" />
        )}

        {/* Joint dots */}
        <g filter="url(#pfv-glow)">
          {Array.from(pts.entries()).map(([i, p], n) => (
            <circle key={i} className="pfv-dot" cx={p.x} cy={p.y} r={0.95 * u} fill="#E8FFFF" stroke={TEAL} strokeWidth={0.45 * u}
              style={{ animationDelay: `${n * 25}ms`, transformOrigin: `${p.x}px ${p.y}px` }} />
          ))}
        </g>

        {/* Plant foot marker (side Contact) */}
        {foot?.footVisible && ring(foot.foot, 'pf-side')}

        {/* Side plant skip: where the foot was at contact -> where it landed */}
        {sideSkip && skip?.visible && (
          <>
            {ring(skip.from, 'sk-from', true)}
            {Math.abs(skip.to.x - skip.from.x) > 2 * u && (
              <line className="pfv-bone" pathLength={1} x1={skip.from.x} y1={skip.from.y + 3 * u} x2={skip.to.x} y2={skip.to.y + 3 * u}
                stroke={GOLD} strokeWidth={0.6 * u} markerEnd="url(#pfv-arrow)" />
            )}
            {ring(skip.to, 'sk-to')}
          </>
        )}

        {!compact && foot?.footVisible && label(foot.foot.x, foot.foot.y + 6 * u, 'PLANT FOOT', GOLD, 'pf')}
        {!compact && labels}
      </svg>
      {/* Measured readouts (javelin, plant skip distance only), in the corner so they never cover the athlete */}
      {!compact && ((jav && javelin?.ok) || (sideSkip && skip?.visible && plantSkip?.ok)) ? (
        <div className="pfv-hud" style={{ position: 'absolute', top: 26, left: 10, display: 'flex', flexDirection: 'column', gap: 5, pointerEvents: 'none' }}>
          {jav && javelin?.ok && (
            <span style={hud(javIn ? TEAL : GOLD)}>
              JAVELIN {Math.round(javelin.leanDeg)}°<span style={{ opacity: 0.7, fontWeight: 600 }}> · TARGET {JAVELIN_BANDS.correctMin}–{JAVELIN_BANDS.correctMax}°</span>
            </span>
          )}
          {sideSkip && skip?.visible && plantSkip?.ok && <span style={hud(GOLD)}>PLANT SKIP {Math.round(plantSkip.skipIn)} IN.</span>}
        </div>
      ) : null}
      {!compact && javNote && <Note text={javNote} />}
    </>
  )
}

function Note({ text }: { text: string }) {
  return (
    <div style={{ position: 'absolute', left: 10, right: 10, bottom: 50, textAlign: 'center', pointerEvents: 'none' }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: '#fff', background: 'rgba(0,0,0,0.6)', borderRadius: 8, padding: '3px 8px' }}>{text}</span>
    </div>
  )
}

/** The AI Vision on/off switch, shown on every frame. */
export function AIVisionToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-pressed={on}
      style={{ position: 'absolute', left: 10, bottom: 10, display: 'flex', alignItems: 'center', gap: 6, padding: '6px 11px', borderRadius: 999, cursor: 'pointer',
        fontSize: 11, fontWeight: 800, letterSpacing: 1, textTransform: 'uppercase', fontFamily: 'var(--font-body)',
        color: on ? '#0B1418' : '#fff', background: on ? 'var(--primary)' : 'rgba(0,0,0,0.6)', border: `1px solid ${on ? 'var(--primary)' : 'rgba(255,255,255,0.4)'}` }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
        {!on && <line x1="3" y1="3" x2="21" y2="21" />}
      </svg>
      AI Vision {on ? 'on' : 'off'}
    </button>
  )
}

/** The AI Vision switch's setting, remembered on this device (on by default). */
export function useAIVisionSetting(): [boolean, () => void] {
  const [on, setOn] = useState(true)
  useEffect(() => { try { if (localStorage.getItem('pf-ai-vision') === '0') setOn(false) } catch {} }, [])
  const toggle = () => setOn(v => { try { localStorage.setItem('pf-ai-vision', v ? '0' : '1') } catch {} return !v })
  return [on, toggle]
}
