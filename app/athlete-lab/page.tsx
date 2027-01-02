'use client'
// Athlete Lab: conditioning, strength, mental, recovery and nutrition (content approved by
// Coach Mike in docs/athlete-lab-content.md). No AI and no scoring. Who can open it is set by
// ATHLETE_LAB_PLANS in lib/plans.ts.
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import { Card, Glyph } from '@/components/ui'
import { hasAthleteLab } from '@/lib/plans'
import {
  SECTIONS, ASK_COACH_LABEL, PAGE_INTRO, SAFETY_NOTE, CONDITIONING_INTRO, SPRINTS, CONDITIONING,
  STRENGTH_APPROACH, STRENGTH_NOTE, STRENGTH, MENTAL_RESULT, MENTAL_STAGES, FLEXIBILITY, PROFORM_STRETCHES, SPLITS,
  OTHER_RECOVERY, NUTRITION_INTRO, NUTRITION, NUTRITION_SOURCES, PRODUCT_LINK_DISCLOSURE, type Exercise, type SectionId,
} from '@/lib/athleteLab'
import {
  KICKER_STRETCHES, DUPLICATES_OF_PROFORM_STRETCHES, STRETCH_ROUTINE_SUBTITLE, RECOVERY_PROTOCOL,
  RECOVERY_NUTRITION_ITEM, getConsecutiveKickDays, restAdvice,
} from '@/lib/recovery'

const LABEL: React.CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 3 }
const BODY: React.CSSProperties = { fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0 }
const TITLE: React.CSSProperties = { fontSize: 17, fontWeight: 800, color: 'var(--text)', lineHeight: 1.3 }
const DISCLOSURE: React.CSSProperties = { fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.45, marginTop: 2 }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function Intro({ children }: { children: ReactNode }) {
  return <p style={{ ...BODY, padding: '0 2px' }}>{children}</p>
}

function ExerciseCard({ ex, onSee }: { ex: Exercise; onSee?: (s: SectionId) => void }) {
  return (
    <Card style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={TITLE}>{ex.name}</div>
      {ex.how && <div><div style={LABEL}>How</div><p style={BODY}>{cap(ex.how)}</p></div>}
      {ex.why && <div><div style={{ ...LABEL, color: 'var(--primary-alt)' }}>Why it helps your kick</div><p style={BODY}>{cap(ex.why)}</p></div>}
      {ex.seeSection && (
        <button type="button" onClick={() => onSee?.(ex.seeSection!)} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, color: 'var(--primary-alt)', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)' }}>
          {ex.seeText} →
        </button>
      )}
    </Card>
  )
}

function SprintCard() {
  const th: React.CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--text-tertiary)', padding: '6px 4px', textAlign: 'center' }
  const td: React.CSSProperties = { fontFamily: 'var(--font-num)', fontSize: 17, fontWeight: 800, color: 'var(--text)', padding: '7px 4px', textAlign: 'center', borderTop: '1px solid var(--border)' }
  return (
    <Card style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={TITLE}>{SPRINTS.name}</div>
      <div><div style={LABEL}>How</div><p style={BODY}>{SPRINTS.how}</p></div>
      <div>
        <div style={LABEL}>Weekly plan</div>
        <p style={BODY}>{SPRINTS.plan}</p>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10 }}>
          <thead><tr>{['Week', '100s', '60s', '40s', 'Total'].map(h => <th key={h} scope="col" style={{ ...th, textAlign: h === 'Week' ? 'left' : 'center' }}>{h}</th>)}</tr></thead>
          <tbody>
            {SPRINTS.weeks.map(([w, a, b, c]) => (
              <tr key={w}>
                <th scope="row" style={{ ...td, fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', textAlign: 'left' }}>{w}</th>
                <td style={td}>{a}</td><td style={td}>{b}</td><td style={td}>{c}</td>
                <td style={{ ...td, color: 'var(--gold-bright)' }}>{a + b + c}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ ...BODY, fontSize: 14, marginTop: 8 }}>{SPRINTS.continueText}</p>
      </div>
      <div><div style={{ ...LABEL, color: 'var(--primary-alt)' }}>Why it helps your kick</div><p style={BODY}>{cap(SPRINTS.why!)}</p></div>
    </Card>
  )
}

function ListCard({ title, label, children }: { title: string; label?: string; children: ReactNode }) {
  return (
    <Card style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {label && <div style={{ ...LABEL, marginBottom: -6 }}>{label}</div>}
      <div style={TITLE}>{title}</div>
      {children}
    </Card>
  )
}

const ul: React.CSSProperties = { margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }

export default function AthleteLab() {
  const router = useRouter()
  const sb = createClient()
  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState('free')
  const [kickDays, setKickDays] = useState(0)
  const [section, setSection] = useState<SectionId>('conditioning')

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get('section') as SectionId | null
    if (s && SECTIONS.some(x => x.id === s)) setSection(s)
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      const [{ data: prof }, { data: kicks }] = await Promise.all([
        sb.from('profiles').select('plan').eq('id', uid).maybeSingle(),
        sb.from('kicks').select('created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(60),
      ])
      setPlan(prof?.plan || 'free')
      setKickDays(getConsecutiveKickDays((kicks || []) as { created_at: string }[]))
      setLoading(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function pick(id: SectionId) {
    setSection(id)
    const url = new URL(window.location.href)
    url.searchParams.set('section', id)
    window.history.replaceState(null, '', url.toString())
    window.scrollTo({ top: 0 })
  }

  if (loading) {
    return (
      <div className="app">
        <AppShell plan={plan}>
          <div style={{ padding: '24px 20px 0' }}>
            <div className="skeleton" style={{ height: 30, width: 170, borderRadius: 8, marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 110, borderRadius: 16, marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 220, borderRadius: 16 }} />
          </div>
        </AppShell>
      </div>
    )
  }

  if (!hasAthleteLab(plan)) {
    return (
      <div className="app">
        <AppShell plan={plan}>
          <div style={{ padding: '48px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center' }}>
            <div className="pf-icon-tile" style={{ width: 56, height: 56 }}><Glyph name="bolt" size={26} /></div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05 }}>Athlete Lab</div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--gold)' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              Part of Elite
            </div>
            <p style={BODY}>Conditioning, strength, mental, recovery and nutrition for ProForm kickers.</p>
            <button className="btn-primary" onClick={() => router.push('/pricing')} style={{ maxWidth: 320 }}>See membership</button>
          </div>
        </AppShell>
      </div>
    )
  }

  const advice = restAdvice(kickDays)
  const routine = KICKER_STRETCHES.filter(s => !DUPLICATES_OF_PROFORM_STRETCHES.includes(s.name))
  const ask = SECTIONS.find(s => s.id === section)!.ask

  return (
    <div className="app">
      <AppShell plan={plan}>
        <div style={{ padding: '24px 20px 0' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 2 }}>Athlete Lab</div>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 16, lineHeight: 1.5 }}>{PAGE_INTRO}</p>

          {/* Safety note: always visible at the top */}
          <div role="note" aria-label="Safety" style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: 'var(--r-lg)', padding: '12px 14px', display: 'flex', gap: 10 }}>
            <span style={{ color: '#FBBF24', marginTop: 1 }}><Glyph name="alert" size={18} /></span>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase', color: '#FBBF24', marginBottom: 4 }}>Train safe</div>
              <ul style={{ ...ul, gap: 3, paddingLeft: 16 }}>
                {SAFETY_NOTE.map(t => <li key={t} style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>{t}</li>)}
              </ul>
            </div>
          </div>
        </div>

        {/* Section pills */}
        <div role="tablist" aria-label="Athlete Lab sections" className="pf-lab-tabs"
          style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '16px 20px 4px', scrollbarWidth: 'none' }}>
          {SECTIONS.map(s => {
            const on = s.id === section
            return (
              <button key={s.id} role="tab" aria-selected={on} onClick={() => pick(s.id)} style={{
                flexShrink: 0, padding: '9px 16px', borderRadius: 999,
                border: on ? '1.5px solid var(--primary)' : '1px solid var(--border-strong)',
                background: on ? 'var(--primary-subtle)' : 'var(--surface-1)',
                color: on ? 'var(--primary-alt)' : 'var(--text-secondary)',
                fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)',
              }}>{s.label}</button>
            )
          })}
        </div>

        <div role="tabpanel" style={{ padding: '12px 20px 28px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {section === 'conditioning' && <>
            <Intro>{CONDITIONING_INTRO}</Intro>
            <SprintCard />
            {CONDITIONING.map(ex => <ExerciseCard key={ex.name} ex={ex} />)}
          </>}

          {section === 'strength' && <>
            <ListCard title={STRENGTH_APPROACH.title}>
              <p style={BODY}>{STRENGTH_APPROACH.intro}</p>
              <ol style={ul}>{STRENGTH_APPROACH.stages.map(t => <li key={t} style={BODY}>{t}</li>)}</ol>
              <p style={BODY}>{STRENGTH_APPROACH.example}</p>
            </ListCard>
            <Intro><strong style={{ color: 'var(--text)' }}>Note:</strong> {STRENGTH_NOTE}</Intro>
            {STRENGTH.map(ex => <ExerciseCard key={ex.name} ex={ex} onSee={pick} />)}
          </>}

          {section === 'mental' && <>
            <ListCard title={MENTAL_RESULT.title}>
              <p style={BODY}>{MENTAL_RESULT.intro}</p>
              <ul style={ul}>{MENTAL_RESULT.points.map(t => <li key={t} style={BODY}>{t}</li>)}</ul>
            </ListCard>
            <ListCard title={MENTAL_STAGES.title}>
              <ol style={ul}>{MENTAL_STAGES.stages.map(t => <li key={t} style={BODY}>{t}</li>)}</ol>
            </ListCard>
            <Card style={{ padding: '16px 18px', textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 900, fontSize: 22, color: 'var(--gold-bright)' }}>{MENTAL_STAGES.closing}</div>
            </Card>
          </>}

          {section === 'recovery' && <>
            {/* Rest Advisor (moved from Coach Chat) */}
            <div style={{ background: advice.bg, border: `1px solid ${advice.border}`, borderRadius: 'var(--r-lg)', padding: '16px 18px' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: advice.color, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 6 }}>Rest Advisor</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{advice.headline}</div>
              <p style={BODY}>{advice.detail}</p>
            </div>

            <ListCard title={FLEXIBILITY.title}>
              <p style={BODY}>{FLEXIBILITY.text}</p>
              <p style={BODY}>{FLEXIBILITY.when}</p>
            </ListCard>

            <div style={{ ...LABEL, margin: '8px 2px -4px' }}>ProForm stretches</div>
            {PROFORM_STRETCHES.map(s => (
              <Card key={s.name} style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={TITLE}>{s.name}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary-alt)' }}>{s.dose}</div>
                <div><div style={LABEL}>How</div><p style={BODY}>{s.how}</p></div>
              </Card>
            ))}

            <ListCard title={SPLITS.title}>
              <p style={BODY}>{SPLITS.intro}</p>
              <ol style={ul}>{SPLITS.splits.map(t => <li key={t} style={BODY}>{t}</li>)}</ol>
              <p style={BODY}>{SPLITS.goal}</p>
              <blockquote style={{ margin: 0, padding: '10px 14px', borderLeft: '3px solid var(--gold)', background: 'rgba(212,160,23,0.06)', borderRadius: '0 10px 10px 0' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontWeight: 900, fontSize: 20, color: 'var(--gold-bright)', lineHeight: 1.2 }}>&ldquo;{SPLITS.quote}&rdquo;</div>
                <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>Coach Mike</div>
              </blockquote>
              <p style={BODY}>{SPLITS.story}</p>
              <div><div style={LABEL}>How</div><p style={BODY}>{cap(SPLITS.how)}</p></div>
            </ListCard>

            <ListCard title="Other recovery options">
              <ul style={ul}>{OTHER_RECOVERY.map(t => <li key={t} style={BODY}>{t}</li>)}</ul>
            </ListCard>

            {/* Kicker Stretch Routine (moved; stretches that repeat a ProForm stretch are left out) */}
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ ...LABEL, letterSpacing: 2.5 }}>Injury Prevention</div>
                <div style={TITLE}>Kicker Stretch Routine</div>
                <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 2 }}>{STRETCH_ROUTINE_SUBTITLE}</div>
              </div>
              {routine.map((s, i) => (
                <div key={s.name} style={{ padding: '14px 18px', borderBottom: i < routine.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>{i + 1}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 2 }}>{s.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--primary-alt)', fontWeight: 600, marginBottom: 3 }}>{s.duration} · {s.area}</div>
                    <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{s.instruction}</div>
                  </div>
                </div>
              ))}
            </Card>

            {/* Recovery Protocol (moved; its Nutrition item is now in Nutrition) */}
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ ...LABEL, letterSpacing: 2.5 }}>Post-Session</div>
                <div style={TITLE}>Recovery Protocol</div>
              </div>
              {RECOVERY_PROTOCOL.map((r, i) => (
                <div key={r.title} style={{ padding: '14px 18px', borderBottom: i < RECOVERY_PROTOCOL.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: 'var(--primary-alt)' }}><Glyph name={r.icon} size={17} /></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 3 }}>{r.title}</div>
                    <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{r.detail}</div>
                  </div>
                </div>
              ))}
            </Card>
          </>}

          {section === 'nutrition' && <>
            <Intro>{NUTRITION_INTRO}</Intro>
            {NUTRITION.map(n => (
              <Card key={n.title} style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={TITLE}>{n.title}</div>
                <p style={BODY}>{cap(n.text)}</p>
                {n.examples && <div style={{ fontSize: 13, color: 'var(--primary-alt)', lineHeight: 1.45 }}>{n.examples}</div>}
                {n.link && <a href={n.link.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary-alt)', lineHeight: 1.4, marginTop: 2 }}>{n.link.label} ↗</a>}
                {n.link && <div style={DISCLOSURE}>{PRODUCT_LINK_DISCLOSURE}</div>}
              </Card>
            ))}
            <Card style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={TITLE}>Protein after kicking</div>
              <p style={BODY}>{RECOVERY_NUTRITION_ITEM.detail}</p>
              <a href={RECOVERY_NUTRITION_ITEM.link.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary-alt)', lineHeight: 1.4, marginTop: 2 }}>{RECOVERY_NUTRITION_ITEM.link.label} ↗</a>
              <div style={DISCLOSURE}>{PRODUCT_LINK_DISCLOSURE}</div>
            </Card>
            <div style={{ padding: '6px 2px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>Sources</div>
              {NUTRITION_SOURCES.map(s => (
                <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: 'var(--primary-alt)', lineHeight: 1.4 }}>{s.label}</a>
              ))}
            </div>
          </>}

          {/* Ask Coach: opens Coach Chat with a matching question typed in (not sent) */}
          <button type="button" className="btn-primary" style={{ marginTop: 12 }}
            onClick={() => router.push(`/coach-chat?q=${encodeURIComponent(ask)}`)}>
            {ASK_COACH_LABEL}
          </button>
        </div>
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
