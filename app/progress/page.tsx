'use client'
import { useEffect, useMemo, useState } from 'react'
import { MaybeCountUp } from '@/components/ui/CountUp'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { kickerStats, getTier, scoredKicks } from '@/lib/kicker'
import ShareCardSheet, { ShareButton } from '@/components/ShareCardSheet'
import type { ShareContent } from '@/lib/shareCard'
import { Card, SectionHeading } from '@/components/ui'
import CheckpointInfoButton from '@/components/CheckpointInfo'
import { CHECKPOINT_INFO } from '@/lib/checkpointInfo'
import type { CurrentCheckKey } from '@/lib/checks'
import { loadKnowledgeAnswers } from '@/lib/attributeScores'
import type { KnowledgeAnswer } from '@/lib/knowledgeQuestions'
import { attributeChanges, ovrByDay, reportCard, pastFixes, thenVsNow, type ContactFrame, type ReportRow, type FixResult, type AttributeKey } from '@/lib/progress'
import AppShell from '@/components/AppShell'
import { PAID_PLANS } from '@/lib/plans'

function LineChart({ data, color = 'var(--primary)', labels }: { data: number[]; color?: string; labels?: string[] }) {
  if (data.length === 0) return null
  const W = 280, H = 72, PAD = 8
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min

  const x = (i: number) => data.length === 1 ? W / 2 : PAD + (i / (data.length - 1)) * (W - PAD * 2)
  // A flat line (no change yet) sits in the middle, not on the floor.
  const y = (v: number) => range ? PAD + (1 - (v - min) / range) * (H - PAD * 2) : H / 2

  const pts = data.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const fill = data.map((v, i) => `${x(i)},${y(v)}`).join(' ') + ` ${x(data.length - 1)},${H} ${x(0)},${H}`

  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} style={{ width: '100%', overflow: 'visible' }}>
      <defs>
        <linearGradient id={`fill-${color.replace(/[^a-z]/gi, '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points={fill} fill={`url(#fill-${color.replace(/[^a-z]/gi, '')})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((v, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(v)} r="3.5" fill={color} />
          <text x={x(i)} y={y(v) - 7} textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--text-secondary)">{v}</text>
          {labels && <text x={x(i)} y={H + 14} textAnchor="middle" fontSize="8" fill="var(--text-tertiary)">{labels[i]}</text>}
        </g>
      ))}
    </svg>
  )
}

interface GoalConfig {
  key: string
  label: string
  unit: string
  placeholder: string
  currentValue: number | null
}

function GoalRow({
  goal,
  value,
  onChange,
}: {
  goal: GoalConfig
  value: string
  onChange: (v: string) => void
}) {
  const target = parseInt(value)
  const current = goal.currentValue ?? 0
  const hasTarget = value && !isNaN(target) && target > 0
  const pct = hasTarget ? Math.min((current / target) * 100, 100) : 0
  const reached = hasTarget && current >= target

  // On track = within 80% of goal or already reached
  const onTrack = reached || pct >= 80

  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{goal.label}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input
            type="number"
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={goal.placeholder}
            step="1"
            style={{ width: 72, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--surface-2)', color: 'var(--text)', fontSize: 13, fontWeight: 700, textAlign: 'center', fontFamily: 'inherit' }}
          />
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', minWidth: 24 }}>{goal.unit}</span>
        </div>
      </div>
      {hasTarget && (
        <div>
          <div style={{ height: 6, background: 'var(--surface-3)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: reached ? '#25C48F' : 'var(--grad-progress)', borderRadius: 3, transition: 'width 0.5s ease' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }}>
            <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
              Current: {current > 0 ? `${current} ${goal.unit}` : '—'}
            </span>
            <span style={{ fontSize: 10, fontWeight: 700, color: reached ? '#25C48F' : onTrack ? 'var(--primary)' : '#FB923C' }}>
              {reached ? 'Goal reached!' : onTrack ? `On track · ${Math.round(pct)}%` : `Needs work · ${Math.round(pct)}%`}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

const fmtDate = (iso: string) => iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''
const GREEN = '#4ADE80', AMBER = '#FBBF24', RED = '#F87171'

/** Section heading plus its one-line explanation. */
function Section({ title, line, children }: { title: string; line: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 28 }}>
      <SectionHeading style={{ marginBottom: 2 }}>{title}</SectionHeading>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.45 }}>{line}</p>
      {children}
    </section>
  )
}

function ChangeLine({ change, fresh }: { change: number | null; fresh: boolean }) {
  if (change === null) return <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{fresh ? 'New this month' : ' '}</div>
  if (change === 0) return <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>No change this month</div>
  const up = change > 0
  return <div style={{ fontSize: 12, fontWeight: 700, color: up ? GREEN : RED }}>{up ? '▲ +' : '▼ '}{change} this month</div>
}

const STATUS: Record<ReportRow['status'], { label: string; color: string; bg: string }> = {
  good: { label: 'Good', color: GREEN, bg: 'rgba(74,222,128,0.12)' },
  needs: { label: 'Needs work', color: AMBER, bg: 'rgba(251,191,36,0.12)' },
  notVisible: { label: 'Not visible', color: 'var(--text-secondary)', bg: 'var(--surface-2)' },
}
const TREND: Record<NonNullable<ReportRow['trend']>, { label: string; color: string }> = {
  improving: { label: '▲ Improving', color: GREEN },
  steady: { label: '→ Steady', color: 'var(--text-secondary)' },
  slipping: { label: '▼ Slipping', color: RED },
}
const FIX: Record<FixResult, { label: string; color: string }> = {
  fixed: { label: 'Fixed ✓', color: GREEN },
  improving: { label: 'Improving', color: AMBER },
  now: { label: 'Working on it now', color: 'var(--primary-alt)' },
  notYet: { label: 'Not filmed again yet', color: 'var(--text-tertiary)' },
  stillWork: { label: 'Still needs work', color: 'var(--text-secondary)' },
}

function Chip({ children, color, bg }: { children: React.ReactNode; color: string; bg?: string }) {
  return <span style={{ fontSize: 12, fontWeight: 700, color, background: bg ?? 'transparent', border: bg ? 'none' : undefined, borderRadius: 'var(--r-full)', padding: bg ? '3px 10px' : 0, whiteSpace: 'nowrap' }}>{children}</span>
}

function ReportCardRow({ row, open, onToggle }: { row: ReportRow; open: boolean; onToggle: () => void }) {
  const st = STATUS[row.status]
  const photos = CHECKPOINT_INFO[row.key as CurrentCheckKey]?.photos ?? []
  return (
    <div style={{ borderTop: '1px solid var(--border)' }}>
      <button type="button" onClick={onToggle} aria-expanded={open}
        style={{ width: '100%', background: 'none', border: 'none', padding: '12px 0', textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', lineHeight: 1.3 }}>{row.name}</span>
          <Chip color={st.color} bg={st.bg}>{st.label}</Chip>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
          <span style={{ fontSize: 12 }}>
            {row.trend ? <Chip color={TREND[row.trend].color}>{TREND[row.trend].label}</Chip>
              : <span style={{ color: 'var(--text-tertiary)' }}>{row.history.length ? 'Trend after a few more graded kicks' : 'Not graded yet'}</span>}
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{open ? 'Hide' : 'History'} {open ? '▴' : '▾'}</span>
        </div>
        {row.filmTip && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.4 }}>Filming tip: {row.filmTip}</div>}
      </button>
      {open && (
        <div style={{ paddingBottom: 14 }}>
          {row.history.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {row.history.slice(0, 8).map((h, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{fmtDate(h.at)}</span>
                  <span style={{ fontWeight: 700, color: h.grade === 'Correct' ? GREEN : AMBER }}>
                    {h.grade === 'Correct' ? 'Good' : 'Needs work'}{h.score !== null ? ` · ${h.score}` : ''}
                  </span>
                </div>
              ))}
              {row.history.length > 8 && <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Showing your latest 8 graded kicks.</div>}
            </div>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>Not graded in any of your videos yet.</div>
          )}
          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>Kicks where this checkpoint wasn&apos;t visible aren&apos;t counted.</div>
          {photos.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>
                Coach Mike&apos;s reference <CheckpointInfoButton checkKey={row.key} size={16} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(photos.length, 2)}, 1fr)`, gap: 8 }}>
                {photos.map(p => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p} src={`/reference/${p}.jpg`} alt={`${row.name}: Coach Mike's reference`} loading="lazy"
                    style={{ width: '100%', borderRadius: 10, border: '1px solid var(--border)' }} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function Progress() {
  const router = useRouter()
  const [kicks, setKicks] = useState<any[]>([])
  const [answers, setAnswers] = useState<KnowledgeAnswer[]>([])
  const [contact, setContact] = useState<{ first: ContactFrame[]; latest: ContactFrame[] }>({ first: [], latest: [] })
  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState<string>('free')
  const [userId, setUserId] = useState<string | null>(null)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const [share, setShare] = useState<ShareContent | null>(null)

  // The one goal: overall OVR, which comes only from form scores. (Old distance and hang time goals stay saved but aren't shown.)
  const [goalOvr, setGoalOvr] = useState('')
  const [savingGoal, setSavingGoal] = useState(false)
  const [goalSaved, setGoalSaved] = useState(false)

  const sb = createClient()
  const isPro = PAID_PLANS.includes(plan)

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)
      const frames = (asc: boolean) => sb.from('kick_frame_analyses').select('kick_id, phase_name, thumbnail_data_url, created_at')
        .eq('user_id', uid).ilike('phase_name', 'contact%').order('created_at', { ascending: asc }).limit(4)
      const [{ data: ks }, { data: prof }, ans, { data: first }, { data: latest }] = await Promise.all([
        sb.from('kicks').select('id, created_at, kick_type, score, analysis').eq('user_id', uid).order('created_at', { ascending: true }),
        sb.from('profiles').select('plan, goal_ovr').eq('id', uid).maybeSingle(),
        loadKnowledgeAnswers(sb, uid),
        frames(true),
        frames(false),
      ])
      setKicks(ks || [])
      setAnswers(ans)
      setContact({ first: (first as ContactFrame[]) || [], latest: (latest as ContactFrame[]) || [] })
      setPlan(prof?.plan || 'free')
      if (prof?.goal_ovr) setGoalOvr(String(prof.goal_ovr))
      setLoading(false)
    })
  }, [])

  const attrs = useMemo(() => attributeChanges(kicks, answers), [kicks, answers])
  const ovrDays = useMemo(() => ovrByDay(kicks), [kicks])
  const rows = useMemo(() => reportCard(kicks), [kicks])
  const fixes = useMemo(() => pastFixes(kicks), [kicks])
  const kickDate = useMemo(() => new Map(kicks.map(k => [k.id, k.created_at as string])), [kicks])
  const pair = useMemo(() => {
    // Only frames of kicks that still exist.
    const live = (fs: ContactFrame[]) => fs.filter(f => kickDate.has(f.kick_id))
    return thenVsNow(live(contact.first), live(contact.latest))
  }, [contact, kickDate])

  async function saveGoals() {
    if (!userId) return
    setSavingGoal(true)
    await sb.from('profiles').update({
      // Only goal_ovr: the old distance goals are left as they are.
      goal_ovr: goalOvr ? parseInt(goalOvr) : null,
    }).eq('id', userId)
    setSavingGoal(false)
    setGoalSaved(true)
    setTimeout(() => setGoalSaved(false), 2000)
  }

  if (loading) {
    return (
      <div className="app">
        <AppShell plan={plan} activeTab="progress">
          <div style={{ padding: '24px 20px 0' }}>
            <div className="skeleton" style={{ height: 26, width: 140, borderRadius: 8, marginBottom: 20 }} />
            <div className="skeleton" style={{ height: 120, borderRadius: 16, marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 180, borderRadius: 16, marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 160, borderRadius: 16 }} />
          </div>
        </AppShell>
      </div>
    )
  }

  const currentOvr = kickerStats(kicks).ovr
  const ovrGoal: GoalConfig = { key: 'ovr', label: 'Overall OVR', unit: 'OVR', placeholder: '85', currentValue: currentOvr }
  const hasAnalysis = rows.some(r => r.history.length > 0)
  const hasScores = kicks.some(k => typeof k.score === 'number')
  const kickScore = (id: string) => { const s = kicks.find(k => k.id === id)?.score; return typeof s === 'number' ? s : null }
  const monthYear = (d: string) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''
  const CARDS: { key: AttributeKey; label: string }[] = [
    { key: 'technique', label: 'Technique' }, { key: 'knowledge', label: 'Knowledge' }, { key: 'application', label: 'Application' },
  ]

  return (
    <div className="app">
      <AppShell plan={plan} activeTab="progress">
      <div style={{ padding: '24px 20px 0' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 2 }}>Progress</div>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 20 }}>
          Your form, your ProForm knowledge, and how well you apply your fixes.
        </p>
      </div>

      <div className="scroll-body" style={{ padding: '0 20px 24px' }}>
        {/* 1. How you're doing */}
        <Section title="How you're doing" line={isPro ? 'Your three ProForm scores today, and how they changed over the last 30 days.' : 'Your three ProForm scores today.'}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: isPro ? 12 : 0 }}>
            {CARDS.map(({ key, label }) => {
              const v = attrs.now[key]
              return (
                <Card key={key} style={{ padding: '14px 10px', textAlign: 'center' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 6 }}>{label}</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, color: v === null ? 'var(--text-tertiary)' : 'var(--text)', lineHeight: 1 }}><MaybeCountUp value={v ?? '—'} /></div>
                  <div style={{ marginTop: 6, minHeight: 16 }}>
                    {v === null ? <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Building</div>
                      : isPro ? <ChangeLine change={attrs.change[key]} fresh={attrs.newThisMonth[key]} /> : null}
                  </div>
                </Card>
              )
            })}
          </div>
          {isPro && (
            <Card style={{ padding: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 2 }}>OVR over time</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>Your rating at the end of each day you kicked. It comes only from your form scores.</div>
              {ovrDays.length
                ? <LineChart data={ovrDays.map(d => d.ovr)} color="var(--gold)" labels={ovrDays.map(d => fmtDate(d.date + 'T12:00:00'))} />
                : <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>Analyze a kick with video to start your chart.</div>}
            </Card>
          )}
          {hasScores && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <ShareButton label="Share my progress" onClick={() => setShare({
                type: 'score', rating: currentOvr, level: getTier(currentOvr, scoredKicks(kicks).length > 0),
                // Same numbers as the cards above (changes only where Progress shows them).
                stats: CARDS.map(({ key, label }) => ({ label, value: attrs.now[key], change: isPro && !attrs.newThisMonth[key] ? attrs.change[key] : null })),
                chart: isPro ? ovrDays.map(d => d.ovr) : undefined,
              })} />
            </div>
          )}
        </Section>

        {!isPro ? (
          <Card style={{ padding: '20px', textAlign: 'center', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 8 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>Progress tracking is Pro only</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 14 }}>Your Kick Report Card, the fixes you&apos;ve worked through, Then vs Now and your OVR chart</div>
            <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ fontSize: 13, padding: '10px 24px', maxWidth: 200 }}>
              Upgrade to Pro
            </button>
          </Card>
        ) : (
          <>
            {/* 2. Kick Report Card */}
            <Section title="Your Kick Report Card" line="Every ProForm checkpoint in order: how it looked on your latest kick and which way it's heading. Tap one for its history.">
              {hasAnalysis ? (
                <Card style={{ padding: '4px 16px' }}>
                  <div style={{ marginTop: -1 }}>
                    {rows.map(r => <ReportCardRow key={r.key} row={r} open={openRow === r.key} onToggle={() => setOpenRow(openRow === r.key ? null : r.key)} />)}
                  </div>
                </Card>
              ) : (
                <Card style={{ padding: 20, fontSize: 14, color: 'var(--text-secondary)' }}>Analyze a kick with video to fill in your report card.</Card>
              )}
            </Section>

            {/* 3. Fixes you've worked through */}
            <Section title="Fixes you've worked through" line="Your past Top Fixes, newest first. A fix is marked Fixed only after a later kick graded that checkpoint Good.">
              {fixes.length ? (
                <Card style={{ padding: '4px 16px' }}>
                  {fixes.slice(0, 12).map((f, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '12px 0', borderTop: i ? '1px solid var(--border)' : 'none' }}>
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', lineHeight: 1.3 }}>{f.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                          {f.kicks > 1 && fmtDate(f.from) !== fmtDate(f.to) ? `${fmtDate(f.from)} – ${fmtDate(f.to)}` : fmtDate(f.to)}{f.kicks > 1 ? ` · ${f.kicks} kicks` : ''}
                        </div>
                      </div>
                      <Chip color={FIX[f.result].color}>{FIX[f.result].label}</Chip>
                    </div>
                  ))}
                </Card>
              ) : (
                <Card style={{ padding: 20, fontSize: 14, color: 'var(--text-secondary)' }}>Your Top Fixes will show here after your first video analysis.</Card>
              )}
            </Section>

            {/* 4. Then vs Now (only when both frames exist) */}
            {pair && (
              <Section title="Then vs Now" line="Your first and latest contact frames, side by side.">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {([['Then', pair.then], ['Now', pair.now]] as const).map(([label, f]) => (
                    <Card key={label} style={{ padding: 8 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.thumbnail_data_url!} alt={`${label}: contact frame`} style={{ width: '100%', borderRadius: 8, display: 'block' }} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12 }}>
                        <span style={{ fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 1.5 }}>{label}</span>
                        <span style={{ color: 'var(--text-tertiary)' }}>{fmtDate(kickDate.get(f.kick_id) ?? f.created_at ?? '')}</span>
                      </div>
                    </Card>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                  <ShareButton label="Share Then vs Now" onClick={() => setShare({
                    type: 'thenNow',
                    then: { src: pair.then.thumbnail_data_url!, date: monthYear(kickDate.get(pair.then.kick_id) ?? pair.then.created_at ?? ''), score: kickScore(pair.then.kick_id) },
                    now: { src: pair.now.thumbnail_data_url!, date: monthYear(kickDate.get(pair.now.kick_id) ?? pair.now.created_at ?? ''), score: kickScore(pair.now.kick_id) },
                  })} />
                </div>
              </Section>
            )}

            {/* 5. Personal goal: OVR comes only from form scores */}
            <Section title="Personal goal" line="Set the OVR you're working toward. OVR comes only from your form scores.">
              <Card style={{ padding: '18px 18px 0' }}>
                <GoalRow goal={ovrGoal} value={goalOvr} onChange={setGoalOvr} />
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, paddingBottom: 16 }}>
                  <button
                    onClick={saveGoals}
                    disabled={savingGoal}
                    className="btn-primary" style={goalSaved ? { background: '#1F9E6A' } : undefined}
                  >
                    {goalSaved ? 'Saved!' : savingGoal ? 'Saving...' : 'Save Goal'}
                  </button>
                </div>
              </Card>
            </Section>
          </>
        )}
      </div>
      {share && <ShareCardSheet content={share} onClose={() => setShare(null)} />}
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
