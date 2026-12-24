import type { CSSProperties } from 'react'
import { kickResultTag } from '@/lib/kicker'

/** The optional result the kicker entered (e.g. "55 yd · Made"), as a small secondary tag. Nothing when blank. */
export default function KickTag({ kick, style }: { kick: any; style?: CSSProperties }) {
  const tag = kickResultTag(kick)
  if (!tag) return null
  return (
    <span style={{
      display: 'inline-block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)',
      background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-full)',
      padding: '2px 9px', lineHeight: 1.4, whiteSpace: 'nowrap', ...style,
    }}>{tag}</span>
  )
}

/** Colour for a form score: green 80+, amber 65+, red below, grey when not scored. */
export function formScoreColor(score: number | null | undefined) {
  return score == null ? 'var(--text-tertiary)' : score >= 80 ? 'var(--success)' : score >= 65 ? 'var(--warning)' : 'var(--danger)'
}
