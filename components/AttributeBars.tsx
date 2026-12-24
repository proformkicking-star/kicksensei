import { ATTRIBUTE_TIPS, type KickerAttributes } from '@/lib/attributeScores'

const ROWS = [
  { key: 'technique', label: 'Technique' },
  { key: 'consistency', label: 'Consistency' },
  { key: 'drive', label: 'Drive' },
] as const

/** The three Kicker Attributes bars (home and profile), each with a short "how to raise this" tip. */
export default function AttributeBars({ attrs, style }: { attrs: KickerAttributes | null; style?: React.CSSProperties }) {
  return (
    <div style={style}>
      {ROWS.map(({ key, label }) => {
        const value = attrs ? attrs[key] : null
        const building = key === 'technique' && attrs !== null && value === null
        return (
          <div key={key} className="pf-progress" style={{ flexWrap: 'wrap', rowGap: 6 }}>
            <span className="pf-progress-name">{label}</span>
            {building ? (
              <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>Building — analyze 3 kicks</span>
            ) : (
              <>
                <div className="pf-progress-track" role="progressbar" aria-label={label} aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={100}>
                  <div className="pf-progress-fill" style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
                </div>
                <span className="pf-progress-val">{value ?? '—'}</span>
              </>
            )}
            <div style={{ flexBasis: '100%', fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
              How to raise this: {ATTRIBUTE_TIPS[key]}
            </div>
          </div>
        )
      })}
    </div>
  )
}
