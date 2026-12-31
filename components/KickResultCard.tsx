'use client'
// "Kick result (optional)": made/missed and distance for the recruiting profile.
// Saved only to the kick's result and distance columns. Never sent to the AI and never used in
// any score, badge or Progress number.
import { useEffect, useState } from 'react'
import { showToast } from '@/lib/favorites'
import { kickDistance, kickResult } from '@/lib/recruiting'

type Result = 'made' | 'missed' | null
const MIN_YDS = 1, MAX_YDS = 70

export default function KickResultCard({ sb, userId, kickId, result: savedResult, distance: savedDistance, onSaved, style }: {
  sb: any
  userId: string | null
  kickId: string
  result: unknown
  distance: unknown
  onSaved?: (v: { result: Result; distance: number | null }) => void
  style?: React.CSSProperties
}) {
  const [result, setResult] = useState<Result>(kickResult(savedResult))
  const [distance, setDistance] = useState<number | null>(kickDistance(savedDistance))
  const [text, setText] = useState(distance === null ? '' : String(distance))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // A different kick opened: show its values.
  useEffect(() => {
    const r = kickResult(savedResult), d = kickDistance(savedDistance)
    setResult(r); setDistance(d); setText(d === null ? '' : String(d)); setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kickId])

  async function save(next: { result: Result; distance: number | null }) {
    if (!userId) return
    const before = { result, distance }
    setResult(next.result); setDistance(next.distance); setSaving(true)
    const { data, error: err } = await sb.from('kicks').update({ result: next.result, distance: next.distance }).eq('id', kickId).eq('user_id', userId).select('id')
    setSaving(false)
    if (err || !data?.length) {
      console.error('[kickResult] save failed:', err)
      setResult(before.result); setDistance(before.distance); setText(before.distance === null ? '' : String(before.distance))
      showToast("Couldn't save the result. Try again.")
      return
    }
    onSaved?.(next)
  }

  function commitDistance() {
    const t = text.trim()
    if (!t) { setError(null); if (distance !== null) save({ result, distance: null }); return }
    const n = Number(t)
    if (!Number.isInteger(n) || n < MIN_YDS || n > MAX_YDS) { setError(`Enter a whole number from ${MIN_YDS} to ${MAX_YDS}.`); return }
    setError(null)
    if (n !== distance) save({ result, distance: n })
  }

  const btn = (value: 'made' | 'missed', label: string, color: string) => {
    const on = result === value
    return (
      <button type="button" aria-pressed={on} disabled={saving} onClick={() => save({ result: on ? null : value, distance })}
        style={{ flex: 1, padding: '11px 4px', borderRadius: 12, border: `2px solid ${on ? color : 'var(--border)'}`, background: on ? `${color}1F` : 'var(--surface-1)', color: on ? color : 'var(--text-secondary)', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)' }}>
        {label}
      </button>
    )
  }

  return (
    <div style={{ borderRadius: 'var(--r-lg)', border: '1px solid var(--border-strong)', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', padding: '14px 16px', ...style }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 10 }}>Kick result (optional)</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        {btn('made', '✅ Made', '#4ADE80')}
        {btn('missed', '❌ Missed', '#F87171')}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
        Distance (yards)
        <input type="number" inputMode="numeric" min={MIN_YDS} max={MAX_YDS} step={1} value={text} placeholder="—"
          onChange={e => setText(e.target.value)} onBlur={commitDistance}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
          style={{ width: 90, padding: '9px 10px', borderRadius: 10, border: `1px solid ${error ? '#F87171' : 'var(--border-strong)'}`, background: 'var(--surface-2)', color: 'var(--text)', fontSize: 16, fontFamily: 'inherit', textAlign: 'center' }} />
      </label>
      {error && <div style={{ fontSize: 12, color: '#F87171', marginTop: 6 }}>{error}</div>}
      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 10, lineHeight: 1.5 }}>
        Optional. Shows on your recruiting profile for coaches. It never affects your scores or Coach Mike&apos;s feedback.
      </div>
    </div>
  )
}
