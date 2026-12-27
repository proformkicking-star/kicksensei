'use client'
// AI Vision: the body points the app found on the athlete's own frame, drawn over it.
// Display only. The javelin angle and skip distance shown are the measured values saved with
// the analysis, so they always match the graded result. Animations stop with "Reduce motion".
import {
  JAVELIN_BANDS, OVERLAY_BONES, OVERLAY_JOINTS, javelinOverlay, overlayPoint, skipOverlay,
  type JavelinMeasure, type PoseFrame, type SkipMeasure,
} from '@/lib/pose'
import type { KickingFoot } from '@/lib/checks'

const TEAL = '#2DD4D7'
const GOLD = '#F2B33D'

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

export default function AIVisionOverlay({ frame, kind, contactFrame, kickingFoot, javelin, plantSkip }: {
  frame: PoseFrame
  kind: 'contact' | 'skip'
  /** Skip frame only: the Contact frame's points, for where the plant foot started. */
  contactFrame?: PoseFrame | null
  kickingFoot: KickingFoot | null
  javelin?: JavelinMeasure
  plantSkip?: SkipMeasure
}) {
  const W = frame.width, H = frame.height
  const u = Math.max(W, H) / 100 // 1% of the long side: sizes scale with the picture
  const pts = new Map<number, { x: number; y: number }>()
  for (const i of OVERLAY_JOINTS) { const p = overlayPoint(frame, i); if (p) pts.set(i, p) }

  const jav = kind === 'contact' && javelin?.ok ? javelinOverlay(frame, kickingFoot) : null
  const javIn = javelin?.ok ? javelin.leanDeg >= JAVELIN_BANDS.correctMin && javelin.leanDeg <= JAVELIN_BANDS.correctMax : false
  const foot = kind === 'contact' ? javelinOverlay(frame, kickingFoot) : null
  const skip = kind === 'skip' && contactFrame && contactFrame.width === W && contactFrame.height === H
    ? skipOverlay(contactFrame, frame, kickingFoot) : null
  const note = kind === 'contact' && javelin && !javelin.ok ? JAVELIN_NOT_MEASURED[javelin.reason] : null

  // Label: kept inside the picture.
  const label = (x: number, y: number, text: string, color: string, key: string) => {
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

        {/* Plant foot marker (Contact) */}
        {foot?.footVisible && (
          <ellipse className="pfv-ring" cx={foot.foot.x} cy={foot.foot.y} rx={4.2 * u} ry={1.8 * u} fill="none" stroke={GOLD} strokeWidth={0.6 * u} filter="url(#pfv-glow)" />
        )}

        {/* Plant skip: where the foot was at contact -> where it landed */}
        {skip?.visible && (
          <>
            <ellipse cx={skip.from.x} cy={skip.from.y} rx={4.2 * u} ry={1.8 * u} fill="none" stroke={GOLD} strokeOpacity={0.45} strokeWidth={0.5 * u} strokeDasharray={`${u} ${u}`} />
            {Math.abs(skip.to.x - skip.from.x) > 2 * u && (
              <line className="pfv-bone" pathLength={1} x1={skip.from.x} y1={skip.from.y + 3 * u} x2={skip.to.x} y2={skip.to.y + 3 * u}
                stroke={GOLD} strokeWidth={0.6 * u} markerEnd="url(#pfv-arrow)" />
            )}
            <ellipse className="pfv-ring" cx={skip.to.x} cy={skip.to.y} rx={4.2 * u} ry={1.8 * u} fill="none" stroke={GOLD} strokeWidth={0.6 * u} filter="url(#pfv-glow)" />
          </>
        )}

        {foot?.footVisible && label(foot.foot.x, foot.foot.y + 6 * u, 'PLANT FOOT', GOLD, 'pf')}
      </svg>
      {/* Measured readouts, in the corner so they never cover the athlete */}
      {(jav && javelin?.ok) || (skip?.visible && plantSkip?.ok) ? (
        <div className="pfv-hud" style={{ position: 'absolute', top: 26, left: 10, display: 'flex', flexDirection: 'column', gap: 5, pointerEvents: 'none' }}>
          {jav && javelin?.ok && (
            <span style={hud(javIn ? TEAL : GOLD)}>
              JAVELIN {Math.round(javelin.leanDeg)}°<span style={{ opacity: 0.7, fontWeight: 600 }}> · TARGET {JAVELIN_BANDS.correctMin}–{JAVELIN_BANDS.correctMax}°</span>
            </span>
          )}
          {skip?.visible && plantSkip?.ok && <span style={hud(GOLD)}>PLANT SKIP {Math.round(plantSkip.skipIn)} IN.</span>}
        </div>
      ) : null}
      {note && (
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 50, textAlign: 'center', pointerEvents: 'none' }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: '#fff', background: 'rgba(0,0,0,0.6)', borderRadius: 8, padding: '3px 8px' }}>{note}</span>
        </div>
      )}
    </>
  )
}
