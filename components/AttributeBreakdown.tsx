'use client'
// Per-item breakdown of an analysis: Coach Mike's ProForm checkpoints (version 3: 10,
// or 9 on kicks from before 2026-12-25) or the 10 ProForm attributes (version 2, older kicks).
// Used by the results screen (app/analyze) and kick history (app/kicks).
import type { ReactNode } from 'react'
import ScoreInfo from '@/components/ScoreInfo'
import { KID, kidCheckpointTile } from '@/lib/scoreExplanations'
import { breakdownItems, analysisVersion, type BreakdownAnalysis, type BreakdownItem, type Tone } from '@/lib/breakdown'
import type { CheckStatus } from '@/lib/checks'
import CheckpointInfoButton from '@/components/CheckpointInfo'

const STATUS_COLOR: Record<CheckStatus, string> = {
  'Evaluated': 'var(--text-tertiary)',
  'Limited visibility': '#FBBF24',
  'Additional angle recommended': 'var(--primary-alt)',
  'Unable to evaluate': 'var(--text-tertiary)',
}

const ac = (v: number) => v >= 88 ? '#FBBF24' : v >= 75 ? '#4ADE80' : v >= 60 ? '#60A5FA' : v >= 45 ? '#FB923C' : '#F87171'
const badgeClass = (t: Tone) => t === 'good' ? 'badge-good' : t === 'bad' ? 'badge-bad' : 'badge-warn'

/** Score chips (9 older checks in 3 columns; 10 checkpoints or attributes in 2 rows of 5). `revealed` drives the reveal animation. */
export function AttributeChips({ analysis, revealed = 99 }: { analysis: BreakdownAnalysis; revealed?: number }) {
  const items = breakdownItems(analysis)
  const cols = analysisVersion(analysis) === 3 && items.length === 9 ? 3 : 5
  return (
    <div>
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
      <ScoreInfo info={KID.checkpoints} style={{ gap: 5, fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 1.5 }}>Checkpoints</ScoreInfo>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6 }}>
      {items.map((it, i) => (
        <ScoreInfo key={it.key} info={kidCheckpointTile({ name: it.name, score: it.gradable ? it.score : null, seen: it.gradable ? it.seen : null, fix: it.gradable ? it.fix : null })} dot={false}
          style={{ display: 'block', width: '100%', textAlign: 'center' }}>
        <div title={it.name} style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 12, padding: '12px 2px', textAlign: 'center', opacity: i < revealed ? 1 : 0, transform: i < revealed ? 'none' : 'translateY(8px)', transition: 'opacity 0.3s ease, transform 0.3s ease' }}>
          <div style={{ fontFamily: 'var(--font-num)', fontSize: 26, fontWeight: 800, color: it.score === null ? 'var(--text-tertiary)' : ac(it.score), lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{it.score ?? '—'}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 4 }}>{it.short}</div>
        </div>
        </ScoreInfo>
      ))}
    </div>
    </div>
  )
}

function Field({ label, children, color }: { label: string; children: ReactNode; color?: string }) {
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: color ?? 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 2 }}>{label}</div>
      <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>{children}</p>
    </div>
  )
}

/**
 * One card per check (or attribute): grade/score, what was seen, fault and fix.
 * `revealed` drives the stagger animation; `action` renders extra UI under a card.
 */
export function AttributeCards({ analysis, revealed = 99, action, picture }: {
  analysis: BreakdownAnalysis
  revealed?: number
  action?: (item: BreakdownItem, index: number) => ReactNode
  /** The checkpoint's frame(s), shown beside the card; null for none (no empty box). */
  picture?: (item: BreakdownItem) => ReactNode
}) {
  const topKey = analysis.topFixKey
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {breakdownItems(analysis).map((a, i) => {
        const shown = i < revealed
        const isFix = a.tone === 'bad'
        const isWork = a.tone === 'warn'
        const borderColor = isFix ? 'rgba(239,68,68,0.3)' : isWork ? 'rgba(251,191,36,0.2)' : 'var(--border)'
        const bgColor = isFix ? 'rgba(239,68,68,0.04)' : isWork ? 'rgba(251,191,36,0.03)' : 'var(--surface-1)'
        const pic = picture?.(a)
        return (
          <div key={a.key} style={{ borderRadius: 'var(--r-lg)', border: `1px solid ${borderColor}`, borderLeft: (isFix || isWork) ? `3px solid ${isFix ? '#F87171' : '#FBBF24'}` : `1px solid ${borderColor}`, background: bgColor, overflow: 'hidden', transform: shown ? 'translateY(0)' : 'translateY(20px)', opacity: shown ? 1 : 0, transition: 'opacity 0.35s ease, transform 0.4s cubic-bezier(0.34,1.56,0.64,1)' }}>
            <div style={{ padding: '16px 20px', display: 'flow-root' }}>
              {pic && <div style={{ float: 'right', marginLeft: 12, marginBottom: 6 }}>{pic}</div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: pic ? 'wrap' : undefined }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  <span style={{ color: 'var(--gold)', fontWeight: 600, marginRight: 6 }}>{i + 1}.</span>{a.name}
                  {a.status && !a.legacy && <span style={{ marginLeft: 2 }}><CheckpointInfoButton checkKey={a.key} /></span>}
                  {topKey === a.key && <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 800, color: '#F87171', textTransform: 'uppercase', letterSpacing: 2 }}>Top fix</span>}
                </span>
                {a.gradable
                  ? <span className={`badge ${badgeClass(a.tone)}`} style={{ whiteSpace: 'nowrap' }}>{a.label}</span>
                  : !a.status && <span className="badge" style={{ whiteSpace: 'nowrap', color: 'var(--text-tertiary)', border: '1px solid var(--border-strong)' }}>{a.label}</span>}
              </div>
              {a.status && (
                <div style={{ fontSize: 11, fontWeight: 700, color: STATUS_COLOR[a.status], textTransform: 'uppercase', letterSpacing: 1.5, marginTop: 4 }}>
                  {a.status}{a.legacy ? ' · earlier scoring version' : ''}
                </div>
              )}
              {!a.gradable ? (
                <>
                  <p style={{ fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.6, margin: '8px 0 0', fontStyle: 'italic' }}>{a.seen}{a.note ? ` · ${a.note}` : ''}</p>
                  {a.fix && <Field label={a.fixLabel}>{a.fix}</Field>}
                </>
              ) : (
                <>
                  <Field label="What we saw">{a.seen}</Field>
                  {a.measure && <p style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, lineHeight: 1.5, margin: '6px 0 0' }}>{a.measure}</p>}
                  {a.note && <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: '6px 0 0', fontStyle: 'italic' }}>{a.note}</p>}
                  {a.fault && <Field label="Fault" color={isFix ? '#F87171' : '#FBBF24'}>{a.fault}</Field>}
                  {a.fix && <Field label={a.fixLabel} color="var(--primary-alt)">{a.fix}</Field>}
                </>
              )}
            </div>
            {action?.(a, i)}
          </div>
        )
      })}
    </div>
  )
}

/** "Film from the side to get feedback on Back Swing and Javelin." */
export function UnlockTips({ analysis, onSeeTips }: { analysis: BreakdownAnalysis; onSeeTips?: () => void }) {
  const tips = analysis.unlockTips ?? []
  if (!tips.length) return null
  return (
    <div style={{ borderRadius: 'var(--r-lg)', border: '1px solid var(--border-strong)', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', padding: '14px 18px' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 6 }}>Unlock more feedback</div>
      {tips.map(t => <p key={t} style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6, margin: '4px 0 0' }}>{t}</p>)}
      {onSeeTips && <button type="button" onClick={onSeeTips} style={{ background: 'none', border: 'none', padding: 0, marginTop: 8, fontSize: 14, fontWeight: 700, color: 'var(--gold)', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-body)' }}>📹 See filming tips</button>}
    </div>
  )
}
