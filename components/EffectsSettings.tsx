'use client'
// Settings → Appearance "Player card color" and Settings → "Effects" (Small Touches).
import { useEffect, useState } from 'react'
import { canVibrate, vibrationOn, soundOn, setVibration, setSound, fxScore } from '@/lib/effects'
import { CARD_ACCENTS, cardAccentAvailable } from '@/lib/cardAccent'

function Toggle({ on }: { on: boolean }) {
  return (
    <div aria-hidden="true" style={{ width: 44, height: 26, borderRadius: 13, background: on ? 'var(--primary)' : 'var(--border)', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
      <div style={{ position: 'absolute', top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)' }} />
    </div>
  )
}

function ToggleRow({ label, hint, on, onToggle }: { label: string; hint: string; on: boolean; onToggle: () => void }) {
  return (
    <div className="settings-row" role="switch" aria-checked={on} aria-label={label} tabIndex={0}
      onClick={onToggle} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() } }}
      style={{ cursor: 'pointer' }}>
      <div style={{ minWidth: 0, paddingRight: 12 }}>
        <span className="settings-label">{label}</span>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.4 }}>{hint}</div>
      </div>
      <Toggle on={on} />
    </div>
  )
}

export default function EffectsSettings() {
  const [ready, setReady] = useState(false)
  const [vib, setVib] = useState(true)
  const [snd, setSnd] = useState(false)
  const [showVib, setShowVib] = useState(false)
  useEffect(() => { setVib(vibrationOn()); setSnd(soundOn()); setShowVib(canVibrate()); setReady(true) }, [])
  if (!ready) return null
  return (
    <>
      <div className="section-head" style={{ marginTop: 8 }}>Effects</div>
      {showVib && (
        <ToggleRow label="Vibration" hint="A short buzz when your score is revealed and when you unlock a badge."
          on={vib} onToggle={() => { const n = !vib; setVib(n); setVibration(n); if (n) try { navigator.vibrate(40) } catch {} }} />
      )}
      <ToggleRow label="Sound effects" hint="A soft chime when your score is revealed and a sparkle for badges. Off unless you turn it on."
        on={snd} onToggle={() => { const n = !snd; setSnd(n); setSound(n); if (n) fxScore() }} />
    </>
  )
}

type Sb = { from: (t: string) => { update: (v: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<{ error: { message: string } | null }> } } }

/** Six colours for the Player Card's strip, stat bars and highlights; saved to the profile. */
export function CardColorPicker({ sb, profile, onChange }: {
  sb: unknown
  profile: Record<string, any> | null
  onChange: (accent: string | null) => void
}) {
  const [msg, setMsg] = useState<string | null>(null)
  if (!cardAccentAvailable(profile)) return null // hidden until the card_accent column exists
  const current: string | null = profile?.card_accent ?? null
  async function pick(id: string | null) {
    if (id === current) return
    const before = current
    onChange(id); setMsg(null)
    const { error } = await (sb as Sb).from('profiles').update({ card_accent: id }).eq('id', profile!.id)
    if (error) { onChange(before); setMsg("Couldn't save your card color. Please try again.") }
  }
  const swatch = (id: string | null, label: string, bg: string) => {
    const sel = current === id
    return (
      <button key={id ?? 'app'} type="button" onClick={() => pick(id)} aria-label={`${label} card color`} aria-pressed={sel} title={label}
        style={{ width: 36, height: 36, borderRadius: '50%', background: bg, padding: 0, cursor: 'pointer',
          border: sel ? '3px solid white' : '3px solid transparent', transform: sel ? 'scale(1.15)' : 'scale(1)', transition: 'transform 0.15s' }} />
    )
  }
  const label = current ? CARD_ACCENTS.find(a => a.id === current)?.label ?? 'Match app' : 'Match app'
  return (
    <div style={{ padding: '14px 20px 16px', borderBottom: '1px solid var(--border)' }}>
      <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 14 }}>Player card color · <span style={{ color: 'var(--text)' }}>{label}</span></div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {CARD_ACCENTS.map(a => swatch(a.id, a.label, `linear-gradient(135deg, ${a.main}, ${a.light})`))}
      </div>
      <div style={{ marginTop: 12 }}>
        <button type="button" onClick={() => pick(null)} aria-pressed={current === null}
          style={{ height: 36, padding: '0 14px', borderRadius: 18, cursor: 'pointer', fontSize: 13, fontWeight: 700, color: 'var(--text)',
            background: 'var(--surface-2, rgba(255,255,255,0.06))', border: current === null ? '2px solid white' : '1px solid var(--border-strong)' }}>
          Match app
        </button>
      </div>
      {msg && <div style={{ fontSize: 13, color: '#FB923C', marginTop: 10 }}>{msg}</div>}
    </div>
  )
}
