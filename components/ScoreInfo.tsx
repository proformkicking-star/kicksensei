'use client'
// Wraps any score (number, bar, ring or tile): tapping it opens a small bottom sheet that
// explains the score. A small ⓘ shows it can be tapped. Wording lives in lib/scoreExplanations.ts.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { ScoreExplanation } from '@/lib/scoreExplanations'

export function InfoDot({ size = 14 }: { size?: number }) {
  return (
    <span aria-hidden="true" style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size, height: size, borderRadius: '50%',
      border: '1.5px solid currentColor', fontSize: size * 0.68, fontWeight: 800, fontStyle: 'normal', lineHeight: 1,
      color: 'var(--text-tertiary)', flexShrink: 0, fontFamily: 'Georgia, serif',
    }}>i</span>
  )
}

export function ScoreSheet({ info, onClose }: { info: ScoreExplanation; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // Drawn on the page itself, so a card with effects (transform, blur) can't trap it inside the card.
  if (typeof document === 'undefined') return null
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={info.name} onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: 520, maxHeight: '80vh', overflowY: 'auto', background: 'var(--bg)', border: '1px solid var(--border-strong)', borderBottom: 'none',
        borderRadius: '20px 20px 0 0', padding: '20px 20px calc(20px + env(safe-area-inset-bottom))', textAlign: 'left', color: 'var(--text)', fontFamily: 'var(--font-body)',
      }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 900, marginBottom: 12 }}>{info.name}</div>
        {info.sections.map(s => (
          <div key={s.label} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 3 }}>{s.label}</div>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{s.text}</p>
          </div>
        ))}
        <button type="button" onClick={onClose} className="btn-primary" style={{ width: '100%', marginTop: 6 }}>Close</button>
      </div>
    </div>,
    document.body,
  )
}

/** Tap target around a score. `dot` (default on) adds the small ⓘ after the score. */
export default function ScoreInfo({ info, children, dot = true, style, block, className }: {
  info: ScoreExplanation | null
  children: ReactNode
  dot?: boolean
  style?: CSSProperties
  /** Full-width (for rows and tiles); otherwise it sits inline with the text. */
  block?: boolean
  /** Use an existing card/row class for the layout (e.g. "stat-card"); the button then adds no layout of its own. */
  className?: string
}) {
  const [open, setOpen] = useState(false)
  if (!info) return <>{children}</>
  return (
    <>
      <button type="button" className={className} onClick={e => { e.stopPropagation(); setOpen(true) }} aria-label={`What is ${info.name}?`}
        style={className
          ? { font: 'inherit', color: 'inherit', textAlign: 'inherit', cursor: 'pointer', width: '100%', ...style }
          : {
            background: 'none', border: 'none', padding: 0, margin: 0, font: 'inherit', color: 'inherit', textAlign: 'inherit', cursor: 'pointer',
            display: block ? 'flex' : 'inline-flex', alignItems: 'center', gap: 6, width: block ? '100%' : undefined, ...style,
          }}>
        {children}
        {dot && <InfoDot />}
      </button>
      {open && <ScoreSheet info={info} onClose={() => setOpen(false)} />}
    </>
  )
}
