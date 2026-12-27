import Link from 'next/link'
import { MaybeCountUp } from '@/components/ui/CountUp'
import { ATTRIBUTE_TIPS, type KickerAttributes } from '@/lib/attributeScores'

const ROWS = [
  { key: 'technique', label: 'Technique' },
  { key: 'knowledge', label: 'Knowledge' },
  { key: 'application', label: 'Application' },
] as const

const tipLink: React.CSSProperties = { background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'var(--primary-alt)', cursor: 'pointer', textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 3 }

/**
 * The three Kicker Attributes bars, each with a short "how to raise this" tip.
 * On Home pass `home`: the tips then point at what's on that page (the Current focus above and
 * the Knowledge Check below). Elsewhere the Knowledge tip links to the Knowledge Check on Home.
 */
export default function AttributeBars({ attrs, style, home }: {
  attrs: KickerAttributes | null
  style?: React.CSSProperties
  home?: { hasFocus: boolean; onKnowledgeTap: () => void }
}) {
  const tip = (key: 'technique' | 'knowledge' | 'application'): React.ReactNode => {
    if (key === 'knowledge') return home
      ? <button type="button" onClick={home.onKnowledgeTap} style={tipLink}>Answer the Knowledge Check questions below.</button>
      : <Link href="/home#knowledge-check" style={tipLink}>{ATTRIBUTE_TIPS.knowledge}</Link>
    if (!home) return ATTRIBUTE_TIPS[key]
    if (key === 'technique') return home.hasFocus ? 'Work on your Current focus above, then film a new kick.' : 'Analyze a kick to get your first Top Fix.'
    return home.hasFocus ? 'Improve your Current focus on your next kick. This rises when it gets better.' : 'Analyze 2 kicks to start this score.'
  }
  return (
    <div style={style}>
      {ROWS.map(({ key, label }) => {
        const value = attrs ? attrs[key] : null
        const building = attrs === null ? null
          : key === 'technique' && value === null ? 'Building — analyze 3 kicks'
          : key === 'application' && value === null ? (attrs.applicationBuilding === 'filmTopFix' ? 'Building — film your Top Fix again' : 'Building — analyze 2 kicks')
          : null
        return (
          <div key={key} className="pf-progress" style={{ flexWrap: 'wrap', rowGap: 6 }}>
            <span className="pf-progress-name">{label}</span>
            {building ? (
              <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>{building}</span>
            ) : (
              <>
                <div className="pf-progress-track" role="progressbar" aria-label={label} aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={100}>
                  <div className="pf-progress-fill pf-bar-grow" style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
                </div>
                <span className="pf-progress-val"><MaybeCountUp value={value ?? '—'} /></span>
              </>
            )}
            <div style={{ flexBasis: '100%', fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
              How to raise this: {tip(key)}
            </div>
          </div>
        )
      })}
    </div>
  )
}
