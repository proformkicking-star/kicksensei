'use client'
// The (i) icon beside a checkpoint name. Tapping it opens Coach Mike's explanation:
// what it is, why it matters, what to look for, common faults and his reference photos.
// Text comes only from lib/checkpointInfo.ts; missing (placeholder) parts are not shown.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CHECKPOINT_INFO } from '@/lib/checkpointInfo'
import { checkName, type CurrentCheckKey } from '@/lib/checks'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{children}</div>
    </div>
  )
}

export default function CheckpointInfoButton({ checkKey, size = 18 }: { checkKey: string; size?: number }) {
  const [open, setOpen] = useState(false)
  const info = CHECKPOINT_INFO[checkKey as CurrentCheckKey]

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!info) return null
  const name = checkName(checkKey)
  return (
    <>
      <button
        type="button"
        aria-label={`About ${name}`}
        onClick={e => { e.stopPropagation(); setOpen(true) }}
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size + 10, height: size + 10, margin: '-5px 0', padding: 0, background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', verticalAlign: 'middle', flexShrink: 0 }}
      >
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="11" x2="12" y2="16" /><circle cx="12" cy="7.5" r="0.6" fill="currentColor" />
        </svg>
      </button>
      {/* Rendered on document.body: a parent card's transform would otherwise trap a fixed panel inside it. */}
      {open && typeof document !== 'undefined' && createPortal(
        <div role="dialog" aria-modal="true" aria-label={name} onClick={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 520, maxHeight: '88vh', overflowY: 'auto', background: 'var(--bg)', border: '1px solid var(--border-strong)', borderRadius: '20px 20px 0 0', padding: '20px 20px 32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 900, color: 'var(--text)', lineHeight: 1.15 }}>{name}</div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 8, width: 32, height: 32, fontSize: 18, color: 'var(--text-secondary)', cursor: 'pointer', flexShrink: 0 }}>×</button>
            </div>
            <Section title="What it is">{info.what}</Section>
            {info.why && <Section title="Why it matters">{info.why}</Section>}
            <Section title="What to look for">{info.lookFor}</Section>
            {info.faults.length > 0 && (
              <Section title="Common faults">
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {info.faults.map(f => <li key={f} style={{ marginBottom: 4 }}>{f}</li>)}
                </ul>
              </Section>
            )}
            {info.photos.length > 0 && (
              <Section title="Coach Mike's reference">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {info.photos.map(p => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={p} src={`/reference/${p}.jpg`} alt={`${name}: Coach Mike's reference`} loading="lazy"
                      style={{ width: '100%', borderRadius: 12, border: '1px solid var(--border)' }} />
                  ))}
                </div>
              </Section>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
