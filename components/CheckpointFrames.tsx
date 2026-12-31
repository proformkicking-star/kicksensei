'use client'
// The frame each checkpoint was graded from, as a small picture next to its card in the
// 1-10 breakdown (results screen and My Kicks), with AI Vision lines when switched on.
// Tapping a picture opens it large. Display only.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import AIVisionOverlay, { AIVisionToggle } from '@/components/AIVisionOverlay'
import { CHECKS, LEGACY_CHECKS, VIEW_LABEL, type KickingFoot, type View } from '@/lib/checks'
import type { JavelinMeasure, PoseFrame, SkipMeasure } from '@/lib/pose'
import type { FramePoint } from '@/lib/momentChecks'

/** One marked frame of a kick, from the results screen or from My Kicks. */
export type KickFrame = {
  src: string
  /** Stance, First Step, Touch Step, Backswing Top, Contact, High Leg, Plant Skip. */
  moment: string
  view: View
  /** Body points: null when none were found. */
  pose: PoseFrame | null
  /** Body points have been looked for (false while still being found). */
  tracked: boolean
  ball?: FramePoint | null
  cameraMoved?: boolean
}

export type VisionInputs = { kickingFoot?: KickingFoot | null; javelin?: JavelinMeasure; plantSkip?: SkipMeasure }

/** The frames a checkpoint is graded from: its moment, in the views it is graded from (side first). */
export function framesForCheck(key: string, frames: KickFrame[]): KickFrame[] {
  const def = [...CHECKS, ...LEGACY_CHECKS].find(c => c.key === key)
  if (!def) return []
  const views = def.views as readonly View[]
  return frames.filter(f => f.moment === def.moment && views.includes(f.view) && f.src)
    .sort((a, b) => Number(a.view !== 'side') - Number(b.view !== 'side'))
}

function Overlay({ f, frames, inputs, compact }: { f: KickFrame; frames: KickFrame[]; inputs: VisionInputs; compact?: boolean }) {
  const contact = frames.find(o => o.moment === 'Contact' && o.view === f.view)
  return (
    <AIVisionOverlay frame={f.pose} phase={f.moment} view={f.view} contactFrame={contact?.pose ?? null}
      kickingFoot={inputs.kickingFoot ?? null} javelin={inputs.javelin} plantSkip={inputs.plantSkip}
      ball={f.ball ?? null} cameraMoved={f.cameraMoved} compact={compact} />
  )
}

/** Small pictures for one checkpoint card. Renders nothing when the kick has no frame for it. */
export function CheckpointThumbs({ checkKey, checkName, frames, inputs, aiVision, onToggleVision }: {
  checkKey: string
  checkName: string
  frames: KickFrame[]
  inputs: VisionInputs
  aiVision: boolean
  onToggleVision: () => void
}) {
  const mine = framesForCheck(checkKey, frames)
  const [open, setOpen] = useState<KickFrame | null>(null)
  if (!mine.length) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {mine.map(f => (
        <button key={f.view} type="button" onClick={() => setOpen(f)} aria-label={`Open the ${f.moment} frame, ${VIEW_LABEL[f.view].toLowerCase()} view`}
          style={{ position: 'relative', width: 78, height: 104, padding: 0, border: '1px solid var(--border-strong)', borderRadius: 10, overflow: 'hidden', background: '#000', cursor: 'zoom-in', display: 'block' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
          {aiVision && f.tracked && <Overlay f={f} frames={frames} inputs={inputs} compact />}
          {mine.length > 1 && (
            <span style={{ position: 'absolute', left: 4, top: 4, fontSize: 9, fontWeight: 800, letterSpacing: 1, color: '#0B1418', background: 'var(--gold)', borderRadius: 4, padding: '1px 4px' }}>
              {VIEW_LABEL[f.view].toUpperCase()}
            </span>
          )}
        </button>
      ))}
      {open && <FrameViewer f={open} frames={frames} inputs={inputs} title={checkName} aiVision={aiVision} onToggleVision={onToggleVision} onClose={() => setOpen(null)} />}
    </div>
  )
}

/** The frame, large, with AI Vision and its switch. */
function FrameViewer({ f, frames, inputs, title, aiVision, onToggleVision, onClose }: {
  f: KickFrame; frames: KickFrame[]; inputs: VisionInputs; title: string; aiVision: boolean; onToggleVision: () => void; onClose: () => void
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${title}: ${f.moment} frame`} onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.9)', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '16px 0' }}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 520, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '0 16px 10px' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>{title}</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>{f.moment} · {VIEW_LABEL[f.view]} view</div>
          </div>
          <button type="button" onClick={onClose} style={{ minWidth: 44, minHeight: 44, borderRadius: 999, border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.08)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)' }}>Close</button>
        </div>
        <div style={{ position: 'relative', width: '100%', height: '70vh', maxHeight: 640, background: '#000' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.src} alt={`${f.moment} frame`} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
          {aiVision && f.tracked && <Overlay f={f} frames={frames} inputs={inputs} />}
          {f.tracked && <AIVisionToggle on={aiVision} onToggle={onToggleVision} />}
        </div>
      </div>
    </div>,
    document.body,
  )
}
