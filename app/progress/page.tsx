'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { calcOVR, kickerStats, getMilestones, avgScore as avgKickScore, scoredKicks, bestScore, bestDistance } from '@/lib/kicker'
import { isV2Analysis } from '@/lib/attributes'
import { isV3Analysis } from '@/lib/checks'
import { breakdownDefs, breakdownScores } from '@/lib/breakdown'
import AppShell from '@/components/AppShell'
import { PAID_PLANS } from '@/lib/plans'

function LineChart({ data, color = 'var(--primary)', labels }: { data: number[]; color?: string; labels?: string[] }) {
  if (data.length === 0) return null
  const W = 280, H = 72, PAD = 8
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1

  const x = (i: number) => data.length === 1 ? W / 2 : PAD + (i / (data.length - 1)) * (W - PAD * 2)
  const y = (v: number) => PAD + (1 - (v - min) / range) * (H - PAD * 2)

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

// Average of each Pro Form attribute over the last 5 kicks that scored it,
// with the change from the 5 before. Uses the 9 checks (v3) once there are any, else the 10 attributes (v2).
function AttributeTrendsCard({ kicks }: { kicks: any[] }) {
  // Coach Mike's 9 checks once the kicker has any; before that, the older 10 attributes.
  const v3 = kicks.filter(k => isV3Analysis(k.analysis) && !k.analysis.noVideo)
  const v2 = kicks.filter(k => isV2Analysis(k.analysis) && !k.analysis.noVideo)
  const version: 2 | 3 = v3.length ? 3 : 2
  const scored = version === 3 ? v3 : v2
  if (!scored.length) return null
  const rows = breakdownDefs(version).map(({ key, name }) => {
    const scores = scored
      .map(k => breakdownScores(k.analysis)[key])
      .filter((x): x is number => typeof x === 'number')
    const recent = scores.slice(-5), prev = scores.slice(-10, -5)
    const avg = (xs: number[]) => xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null
    return { key, name, cur: avg(recent), prev: avg(prev), n: recent.length }
  })
  const color = (v: number) => v >= 80 ? '#4ADE80' : v >= 60 ? '#FBBF24' : '#F87171'
  return (
    <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '16px', marginBottom: 16 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 2 }}>{version === 3 ? 'Technique Check Trends' : 'Attribute Trends'}</div>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>Average of your last 5 graded reps per {version === 3 ? 'check' : 'attribute'}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {rows.map(r => (
          <div key={r.key} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 34px 36px', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={r.name}>{r.name}</div>
            <div style={{ height: 6, borderRadius: 3, background: 'var(--surface-3)', overflow: 'hidden' }}>
              {r.cur !== null && <div style={{ width: `${r.cur}%`, height: '100%', background: color(r.cur), borderRadius: 3 }} />}
            </div>
            <div style={{ fontSize: 12, fontWeight: 800, color: r.cur === null ? 'var(--text-tertiary)' : color(r.cur), textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.cur ?? '—'}</div>
            <div style={{ fontSize: 10, fontWeight: 700, textAlign: 'right', color: r.cur !== null && r.prev !== null ? (r.cur >= r.prev ? '#4ADE80' : '#F87171') : 'var(--text-tertiary)' }}>
              {r.cur !== null && r.prev !== null ? `${r.cur >= r.prev ? '+' : ''}${r.cur - r.prev}` : ''}
            </div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 10 }}>&mdash; = not graded yet in your videos. Film from the side and from behind to cover all {version === 3 ? 9 : 10}.</div>
    </div>
  )
}

function WeeklySummaryCard({ kicks }: { kicks: any[] }) {
  const now = new Date()
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const thisWeek = kicks.filter(k => new Date(k.created_at) >= weekAgo)
  const prevWeek = kicks.filter(k => {
    const d = new Date(k.created_at)
    return d >= new Date(weekAgo.getTime() - 7 * 24 * 60 * 60 * 1000) && d < weekAgo
  })

  const avgScore = avgKickScore(thisWeek, 0)
  const prevScore = avgKickScore(prevWeek, 0)
  const bestForm = bestScore(thisWeek) ?? 0
  const prevBest = bestScore(prevWeek) ?? 0

  function Delta({ cur, prev }: { cur: number; prev: number }) {
    if (!prev) return null
    const diff = cur - prev
    const up = diff >= 0
    return (
      <span style={{ fontSize: 10, fontWeight: 700, color: up ? '#1D9E75' : '#EF4444', background: up ? '#1D9E7522' : '#EF444422', padding: '2px 5px', borderRadius: 4, marginLeft: 5 }}>
        {up ? '+' : ''}{diff}
      </span>
    )
  }

  return (
    <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '18px 20px', marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 2 }}>This Week</div>
          <div style={{ fontFamily: 'var(--font-num)', fontSize: 28, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{thisWeek.length} kicks</div>
        </div>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
          </svg>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div style={{ background: 'var(--surface-2)', borderRadius: 10, padding: '10px 12px' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>Avg Form Score</div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-num)', fontSize: 30, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{avgScore || '—'}</span>
            {avgScore > 0 && <Delta cur={avgScore} prev={prevScore} />}
          </div>
        </div>
        <div style={{ background: 'var(--surface-2)', borderRadius: 10, padding: '10px 12px' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>Best Form Score</div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-num)', fontSize: 30, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{bestForm || '—'}</span>
            {bestForm > 0 && <Delta cur={bestForm} prev={prevBest} />}
          </div>
        </div>
      </div>
    </div>
  )
}

interface GoalConfig {
  key: string
  label: string
  unit: string
  placeholder: string
  currentValue: number | null
  isDecimal?: boolean
  trendLabel?: string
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
  const target = goal.isDecimal ? parseFloat(value) : parseInt(value)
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
            step={goal.isDecimal ? '0.1' : '1'}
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

export default function Progress() {
  const router = useRouter()
  const [kicks, setKicks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState<string>('free')
  const [userId, setUserId] = useState<string | null>(null)

  // Goals
  const [goalFG, setGoalFG] = useState('')
  const [goalKO, setGoalKO] = useState('')
  const [goalPunt, setGoalPunt] = useState('')
  const [goalPuntHang, setGoalPuntHang] = useState('')
  const [goalKOHang, setGoalKOHang] = useState('')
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
      const [{ data: ks }, { data: prof }] = await Promise.all([
        sb.from('kicks').select('*').eq('user_id', uid).order('created_at', { ascending: true }),
        sb.from('profiles').select('plan, goal_fg, goal_ko, goal_punt, goal_punt_hang, goal_ko_hang, goal_ovr').eq('id', uid).maybeSingle(),
      ])
      setKicks(ks || [])
      setPlan(prof?.plan || 'free')
      if (prof?.goal_fg) setGoalFG(String(prof.goal_fg))
      if (prof?.goal_ko) setGoalKO(String(prof.goal_ko))
      if (prof?.goal_punt) setGoalPunt(String(prof.goal_punt))
      if (prof?.goal_punt_hang) setGoalPuntHang(String(prof.goal_punt_hang))
      if (prof?.goal_ko_hang) setGoalKOHang(String(prof.goal_ko_hang))
      if (prof?.goal_ovr) setGoalOvr(String(prof.goal_ovr))
      setLoading(false)
    })
  }, [])

  async function saveGoals() {
    if (!userId) return
    setSavingGoal(true)
    await sb.from('profiles').update({
      goal_fg: goalFG ? parseInt(goalFG) : null,
      goal_ko: goalKO ? parseInt(goalKO) : null,
      goal_punt: goalPunt ? parseInt(goalPunt) : null,
      goal_punt_hang: goalPuntHang ? parseFloat(goalPuntHang) : null,
      goal_ko_hang: goalKOHang ? parseFloat(goalKOHang) : null,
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

  const scoredList = scoredKicks(kicks)
  const lastScored = scoredList.slice(-8)
  const ovrs = scoredList.map((_, i) => calcOVR(scoredList.slice(0, i + 1))).slice(-8)

  const milestones = getMilestones(kicks)
  const unlockedCount = milestones.filter(m => m.done).length

  const currentOvr = kickerStats(kicks).ovr
  const fgKicks = kicks.filter(k => k.kick_type === 'Field goal')
  const koKicks = kicks.filter(k => k.kick_type === 'Kickoff')
  const puntKicks = kicks.filter(k => k.kick_type === 'Punt')
  // Personal bests use only distances the kicker entered (optional).
  const bestFG = bestDistance(fgKicks)
  const bestKO = bestDistance(koKicks)
  const bestPunt = bestDistance(puntKicks)
  const koWithHang = koKicks.filter(k => k.hang_time)
  const puntWithHang = puntKicks.filter(k => k.hang_time)
  const bestKOHang = koWithHang.length ? Math.max(...koWithHang.map(k => parseFloat(k.hang_time))) : null
  const bestPuntHang = puntWithHang.length ? Math.max(...puntWithHang.map(k => parseFloat(k.hang_time))) : null

  const goalConfigs: GoalConfig[] = [
    { key: 'fg', label: 'Field Goal Distance', unit: 'yds', placeholder: '55', currentValue: bestFG },
    { key: 'ko', label: 'Kickoff Distance', unit: 'yds', placeholder: '65', currentValue: bestKO },
    { key: 'punt', label: 'Punt Distance', unit: 'yds', placeholder: '50', currentValue: bestPunt },
    { key: 'ko_hang', label: 'Kickoff Hang Time', unit: 'sec', placeholder: '4.0', currentValue: bestKOHang, isDecimal: true },
    { key: 'punt_hang', label: 'Punt Hang Time', unit: 'sec', placeholder: '4.5', currentValue: bestPuntHang, isDecimal: true },
    { key: 'ovr', label: 'Overall OVR', unit: 'OVR', placeholder: '85', currentValue: currentOvr },
  ]
  const goalValues: Record<string, string> = {
    fg: goalFG, ko: goalKO, punt: goalPunt,
    ko_hang: goalKOHang, punt_hang: goalPuntHang, ovr: goalOvr,
  }
  const goalSetters: Record<string, (v: string) => void> = {
    fg: setGoalFG, ko: setGoalKO, punt: setGoalPunt,
    ko_hang: setGoalKOHang, punt_hang: setGoalPuntHang, ovr: setGoalOvr,
  }

  return (
    <div className="app">
      <AppShell plan={plan} activeTab="progress">
      <div style={{ padding: '24px 20px 0' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 2 }}>Progress</div>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 20 }}>
          {kicks.length} kicks logged · OVR {currentOvr}
        </p>
      </div>

      <div className="scroll-body" style={{ padding: '0 20px 100px' }}>
        <WeeklySummaryCard kicks={kicks} />

        {/* All-time summary */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 16 }}>
          {[
            { label: 'Best FG', value: bestFG ? `${bestFG}` : '—', unit: bestFG ? 'yds' : '' },
            { label: 'Best KO', value: bestKO ? `${bestKO}` : '—', unit: bestKO ? 'yds' : '' },
            { label: 'Milestones', value: `${unlockedCount}`, unit: `/${milestones.length}` },
          ].map(stat => (
            <div key={stat.label} className="stat-card">
              <div className="stat-label">{stat.label}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                <span style={{ fontFamily: 'var(--font-num)', fontSize: 28, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{stat.value}</span>
                {stat.unit && <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{stat.unit}</span>}
              </div>
            </div>
          ))}
        </div>

        {/* Charts */}
        {!isPro ? (
          <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 16, overflow: 'hidden', marginBottom: 16 }}>
            <div style={{ filter: 'blur(4px)', pointerEvents: 'none', padding: '16px 16px 0' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 12 }}>Form Score Chart</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', height: 60 }}>
                {[45, 50, 38, 55, 52, 58, 61, 65].map((h, i) => (
                  <div key={i} style={{ flex: 1, height: `${(h / 65) * 100}%`, background: 'linear-gradient(to top, var(--primary), var(--primary-alt))', borderRadius: '3px 3px 0 0', opacity: 0.7 }} />
                ))}
              </div>
              <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />
            </div>
            <div style={{ padding: '16px 20px 20px', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 8 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>Charts are Pro only</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 14 }}>Track your form score and OVR over time</div>
              <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ fontSize: 13, padding: '10px 24px', maxWidth: 200 }}>
                Upgrade to Pro
              </button>
            </div>
          </div>
        ) : kicks.length === 0 ? (
          <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '40px 20px', textAlign: 'center', marginBottom: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>No kicks yet</div>
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>Analyze kicks to see your progression charts.</div>
          </div>
        ) : (
          <>
            <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '16px', marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 2 }}>Form Score</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>Last {lastScored.length} scored kicks</div>
              {lastScored.length
                ? <LineChart data={lastScored.map(k => k.score as number)} color="var(--primary)" labels={lastScored.map((_, i) => `K${scoredList.length - lastScored.length + i + 1}`)} />
                : <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>Analyze a kick with video to see your form score here.</div>}
            </div>
            <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '16px', marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 2 }}>OVR History</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>Rating over time</div>
              <LineChart data={ovrs} color="var(--gold)" labels={ovrs.map((_, i) => `K${scoredList.length - ovrs.length + i + 1}`)} />
            </div>
            <AttributeTrendsCard kicks={kicks} />
          </>
        )}

        {/* Goals */}
        {isPro && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 12 }}>Personal Goals</div>
            <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '20px 18px 4px' }}>
              {goalConfigs.map(goal => (
                <GoalRow
                  key={goal.key}
                  goal={goal}
                  value={goalValues[goal.key]}
                  onChange={goalSetters[goal.key]}
                />
              ))}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, paddingBottom: 16 }}>
                <button
                  onClick={saveGoals}
                  disabled={savingGoal}
                  className="btn-primary" style={goalSaved ? { background: '#1F9E6A' } : undefined}
                >
                  {goalSaved ? 'Saved!' : savingGoal ? 'Saving...' : 'Save Goals'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Milestones */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3 }}>Milestones</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{unlockedCount}/{milestones.length}</div>
          </div>

          {!isPro ? (
            <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '20px', textAlign: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Milestones are Pro only</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 16, lineHeight: 1.5 }}>
                Unlock achievements and track your journey as a kicker.
              </div>
              <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ fontSize: 13, padding: '10px 24px', maxWidth: 200 }}>
                Upgrade to Pro
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {milestones.map(m => (
                <div key={m.title} style={{ background: m.done ? 'var(--primary-subtle)' : 'var(--surface-1)', border: `1px solid ${m.done ? 'var(--primary-border)' : 'var(--border)'}`, borderRadius: 12, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: m.done ? 'var(--primary-strong)' : 'var(--surface-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {m.done
                      ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    }
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: m.done ? 'var(--text)' : 'var(--text-secondary)', marginBottom: 2 }}>{m.title}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{m.desc}</div>
                  </div>
                  {m.done && (
                    <span className="pf-badge" style={{ marginTop: 0, fontSize: 12, padding: '2px 10px', flexShrink: 0 }}>
                      Done
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
