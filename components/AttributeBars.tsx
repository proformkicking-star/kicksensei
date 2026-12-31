import Link from 'next/link'
import { MaybeCountUp } from '@/components/ui/CountUp'
import ScoreInfo, { InfoDot } from '@/components/ScoreInfo'
import { ATTRIBUTE_TIPS, type KickerAttributes } from '@/lib/attributeScores'
import { KID } from '@/lib/scoreExplanations'

const ROWS = [
  { key: 'technique', label: 'Technique' },
  { key: 'knowledge', label: 'Knowledge' },
  { key: 'application', label: 'Application' },
] as const

const tipLink: React.CSSProperties = { background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'var(--primary-alt)', cursor: 'pointer', textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 3 }

/**
 * The three Kicker Attributes bars. Tapping a bar opens its explanation (what it is, where it
 * comes from, how to raise it: lib/scoreExplanations.ts). Knowledge keeps a short line linking to
 * the Knowledge Check. On Home pass `home`: that line then scrolls to the Knowledge Check below.
 */
export default function AttributeBars({ attrs, style, home }: {
  attrs: KickerAttributes | null
  style?: React.CSSProperties
  home?: { hasFocus: boolean; onKnowledgeTap: () => void }
}) {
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
            <ScoreInfo info={KID[key]} dot={false} block style={{ gap: 16, flexBasis: '100%' }}>
              <span className="pf-progress-name" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>{label}<InfoDot /></span>
              {building ? (
                <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>{building}</span>
              ) : (
                <>
                  <span className="pf-progress-track" role="progressbar" aria-label={label} aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={100}>
                    <span className="pf-progress-fill pf-bar-grow" style={{ display: 'block', width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
                  </span>
                  <span className="pf-progress-val"><MaybeCountUp value={value ?? '—'} /></span>
                </>
              )}
            </ScoreInfo>
            {key === 'knowledge' && (
              <div style={{ flexBasis: '100%', fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
                {home
                  ? <button type="button" onClick={home.onKnowledgeTap} style={tipLink}>Answer the Knowledge Check questions below.</button>
                  : <Link href="/home#knowledge-check" style={tipLink}>{ATTRIBUTE_TIPS.knowledge}</Link>}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
