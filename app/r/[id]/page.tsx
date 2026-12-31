'use client'
// Public recruiting page for college coaches. Everything shown comes from
// /api/recruiting/public/[id], which only sends what the athlete chose to show.
import Glyph from '@/components/ui/Glyph'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Logo, ScoreRing, Badge, HeroBackground } from '@/components/ui'
import { useParams } from 'next/navigation'
import AngleVideo from '@/components/AngleVideo'
import FadedVideo from '@/components/FadedVideo'
import ScoreInfo, { InfoDot } from '@/components/ScoreInfo'
import { COACH, COACH_ABOUT, coachCheckpointByName } from '@/lib/scoreExplanations'

const GOLD_HEAD: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 4 }
const LINE: React.CSSProperties = { fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.45 }
const BOX: React.CSSProperties = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14 }

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const monthYear = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
/** "since September" (or "since Dec 3" when it's the same month as now). */
function since(iso: string) {
  const d = new Date(iso), now = new Date()
  const same = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  return same ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : d.toLocaleDateString('en-US', d.getFullYear() === now.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' })
}

function Section({ title, line, children }: { title: string; line?: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 30 }}>
      <div style={GOLD_HEAD}>{title}</div>
      {line ? <p style={LINE}>{line}</p> : <div style={{ height: 8 }} />}
      {children}
    </section>
  )
}

const SCORE_LINES = [
  { key: 'technique', label: 'Technique', line: 'Recent form, from AI analysis of the latest 10 video kicks.' },
  { key: 'knowledge', label: 'Knowledge', line: 'How much of the ProForm method the athlete knows, from the Knowledge Check.' },
  { key: 'application', label: 'Application', line: 'How well the athlete fixes their main correction from one kick to the next.' },
] as const

function TechniqueChart({ points }: { points: { at: string; technique: number }[] }) {
  const W = 300, H = 70, PAD = 8
  const vals = points.map(p => p.technique)
  const min = Math.min(...vals), max = Math.max(...vals), range = max - min
  const x = (i: number) => points.length === 1 ? W / 2 : PAD + (i / (points.length - 1)) * (W - PAD * 2)
  const y = (v: number) => range ? PAD + (1 - (v - min) / range) * (H - PAD * 2) : H / 2
  return (
    <svg viewBox={`0 0 ${W} ${H + 14}`} style={{ width: '100%', overflow: 'visible' }} role="img" aria-label="Technique score over time">
      <polyline points={points.map((p, i) => `${x(i)},${y(p.technique)}`).join(' ')} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.technique)} r="3" fill="var(--primary)" />)}
      <text x={x(points.length - 1)} y={y(vals[vals.length - 1]) - 8} fontSize="12" fontWeight="800" fill="var(--text)" textAnchor="end">{vals[vals.length - 1]}</text>
      <text x={x(0)} y={H + 12} fontSize="9" fill="var(--text-tertiary)" textAnchor="start">{new Date(points[0].at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>
      <text x={x(points.length - 1)} y={H + 12} fontSize="9" fill="var(--text-tertiary)" textAnchor="end">{new Date(points[points.length - 1].at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>
    </svg>
  )
}

export default function PublicRecruitingCard() {
  const params = useParams()
  const id = params?.id as string
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [clipIdx, setClipIdx] = useState(0)
  const reloaded = useRef(false)
  // ?preview=1 comes from the athlete's own "See what coaches see" button.
  const [preview, setPreview] = useState(false)
  useEffect(() => { setPreview(new URLSearchParams(window.location.search).get('preview') === '1') }, [])

  const load = useCallback(() => {
    if (!id) return
    fetch(`/api/recruiting/public/${id}`, { cache: 'no-store' })
      .then(r => r.json())
      .then(d => { if (d.error) setError(d.error); else setData(d); setLoading(false) })
      .catch(() => { setError('Failed to load profile'); setLoading(false) })
  }, [id])
  useEffect(load, [load])

  // Video links expire after an hour: if one stops working, get fresh links once.
  const onVideoError = () => { if (!reloaded.current) { reloaded.current = true; load() } }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/r/${id}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, border: '3px solid rgba(27,165,168,0.2)', borderTopColor: '#1BA5A8', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', gap: 12, padding: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 16 }}>Recruiting profile not found</div>
        <div style={{ fontSize: 13, opacity: 0.6 }}>This profile may not exist or may not be public.</div>
        <a href="/" style={{ marginTop: 8, color: '#1BA5A8', fontSize: 13, textDecoration: 'none', fontWeight: 600 }}>← ProForm AI Lab</a>
      </div>
    )
  }

  const { name, position, basics: b, videos, scores, improvement, strongest, focus, fixedCount, activity, resultsSummary } = data
  /** A checkpoint name that opens its explanation. */
  const checkpoint = (n: string) => <ScoreInfo key={n} info={coachCheckpointByName(n)} style={{ gap: 4 }}>{n}</ScoreInfo>
  const clip = videos[clipIdx]
  const subLine = [position, b.gradYear && `Class of ${b.gradYear}`, b.school, b.state].filter(Boolean).join(' · ')
  const facts = [b.height && ['Height', b.height], b.weight && ['Weight', b.weight], b.kickingFoot && ['Kicking foot', b.kickingFoot]].filter(Boolean) as [string, string][]
  const contacts = [
    b.email && { label: b.email, href: `mailto:${b.email}`, icon: 'Email' },
    b.phone && { label: b.phone, href: `tel:${String(b.phone).replace(/[^\d+]/g, '')}`, icon: 'Phone' },
    b.hudl && { label: 'Hudl highlights', href: b.hudl, icon: 'Hudl' },
    b.x && { label: `@${b.x}`, href: `https://x.com/${b.x}`, icon: 'X' },
  ].filter(Boolean) as { label: string; href: string; icon: string }[]
  const gain = improvement ? improvement.latest.technique - improvement.first.technique : 0

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', fontFamily: 'var(--font-body)', color: 'var(--text)', position: 'relative', isolation: 'isolate', maxWidth: 480, margin: '0 auto', padding: '0 0 48px' }}>
      <HeroBackground />
      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }`}</style>

      {preview && (
        <div style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--primary-subtle)', borderBottom: '1px solid var(--primary-border)', padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 13, backdropFilter: 'blur(8px)' }}>
          <span style={{ color: 'var(--text)' }}>This is what coaches see.</span>
          <a href="/recruiting-profile" style={{ color: 'var(--primary-alt)', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}>← Back to edit</a>
        </div>
      )}
      <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a href="/" style={{ textDecoration: 'none' }}><Logo href={null} size={22} /></a>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2, background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)', borderRadius: 999, padding: '3px 10px' }}>
          Recruiting Profile
        </span>
      </div>

      <div style={{ padding: '28px 24px 0', animation: 'fadeIn 0.4s ease' }}>
        {/* About these scores (for coaches) */}
        <ScoreInfo info={COACH_ABOUT} dot={false} block style={{ ...BOX, padding: '10px 14px', marginBottom: 22, justifyContent: 'space-between', fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)' }}>
          <span>About these scores</span><InfoDot size={16} />
        </ScoreInfo>

        {/* 1. Basics */}
        <section style={{ marginBottom: 30 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {b.photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.photo} alt={name} style={{ width: 76, height: 76, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--gold-border)', flexShrink: 0 }} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 900, lineHeight: 1.05 }}>{name}</div>
              <div style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>{subLine}</div>
            </div>
          </div>
          {facts.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${facts.length}, 1fr)`, gap: 8, marginTop: 16 }}>
              {facts.map(([label, value]) => (
                <div key={label} style={{ ...BOX, padding: '10px 8px', textAlign: 'center' }}>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{value}</div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1.5, marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          )}
          {contacts.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
              {contacts.map(c => (
                <a key={c.href} href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer nofollow"
                  style={{ ...BOX, padding: '11px 14px', display: 'flex', justifyContent: 'space-between', gap: 10, textDecoration: 'none', color: 'var(--text)', fontSize: 14 }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>{c.icon}</span>
                  <span style={{ color: 'var(--primary-alt)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.label}</span>
                </a>
              ))}
            </div>
          )}
        </section>

        {/* 2. Highlight videos */}
        {clip && (
          <Section title="Highlight videos" line="Chosen by the athlete. Each shows its ProForm form score.">
            <AngleVideo key={clip.url}
              clips={[{ src: clip.url, view: clip.view ?? null, poster: clip.poster }, clip.url2 ? { src: clip.url2, view: clip.view2 ?? null } : null]}
              renderVideo={(c, switched, attached) => (
                <FadedVideo key={c.src} src={c.src} poster={c.poster} autoPlay={switched || clipIdx > 0} onError={onVideoError} style={attached ? { borderRadius: 0 } : undefined}
                  onEnded={() => setClipIdx(i => (i + 1 < videos.length ? i + 1 : i))} label={`Play ${clip.kickType} video, ${c.view} view`} />
              )} />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>
              <span>{clip.kickType}{typeof clip.score === 'number' && <> · <ScoreInfo info={COACH.formScore} style={{ gap: 4 }}>Form {clip.score}</ScoreInfo></>}</span>
              <span>{[fmtDate(clip.date), clip.angle].filter(Boolean).join(' · ')}</span>
            </div>
            {clip.result && (
              <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 4 }}>
                <ScoreInfo info={COACH.results} style={{ gap: 4 }}>{clip.result} <span style={{ color: 'var(--text-tertiary)' }}>(self-reported by the athlete)</span></ScoreInfo>
              </div>
            )}
            {videos.length > 1 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                {videos.map((v: any, i: number) => (
                  <button key={v.url} onClick={() => setClipIdx(i)} style={{
                    padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)',
                    border: `1px solid ${i === clipIdx ? 'var(--primary-border)' : 'rgba(255,255,255,0.12)'}`,
                    background: i === clipIdx ? 'var(--primary-subtle)' : 'transparent',
                    color: i === clipIdx ? 'var(--primary-alt)' : 'var(--text-secondary)',
                  }}>
                    {v.main ? 'Main' : `Video ${i + 1}`}{typeof v.score === 'number' ? ` · ${v.score}` : ''}
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* Self-reported results (never part of any ProForm score) */}
        {resultsSummary && (
          <Section title="Kick results" line="Self-reported by the athlete.">
            <ScoreInfo info={COACH.results} block style={{ ...BOX, padding: '14px 16px', fontSize: 15, justifyContent: 'space-between' }}>
              <span>{resultsSummary}</span>
            </ScoreInfo>
          </Section>
        )}

        {/* 3. ProForm scores */}
        <Section title="ProForm scores" line="0–100, from AI analysis of the athlete's kicking technique.">
          <div style={{ ...BOX, padding: 16, display: 'flex', alignItems: 'center', gap: 16, marginBottom: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <ScoreInfo info={COACH.ovr} dot={false}><ScoreRing value={scores.ovr} size={84} /></ScoreInfo>
              <ScoreInfo info={COACH.level} style={{ flexDirection: 'column', gap: 0 }} dot={false}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--text-tertiary)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 4 }}>Development level <InfoDot size={11} /></div>
                <Badge style={{ marginTop: 3, fontSize: 12 }}>{scores.tier}</Badge>
              </ScoreInfo>
            </div>
            <div>
              <ScoreInfo info={COACH.ovr}><span style={{ fontSize: 15, fontWeight: 800 }}>OVR</span></ScoreInfo>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>Overall rating built from the athlete&apos;s best ProForm technique scores.</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {SCORE_LINES.map(s => (
              <ScoreInfo key={s.key} info={COACH[s.key]} block style={{ ...BOX, padding: '12px 16px', gap: 14 }}>
                <div style={{ fontFamily: 'var(--font-num)', fontSize: 28, fontWeight: 800, minWidth: 44, textAlign: 'center', color: scores[s.key] === null ? 'var(--text-tertiary)' : 'var(--text)' }}>{scores[s.key] ?? '—'}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>{s.label}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>{scores[s.key] === null ? 'Not enough analyzed kicks yet.' : s.line}</div>
                </div>
              </ScoreInfo>
            ))}
          </div>
        </Section>

        {/* 4. Rate of improvement */}
        {improvement && (
          <Section title="Rate of improvement" line={`Technique from the first evaluation (${fmtDate(improvement.first.at)}) to now.`}>
            <div style={{ ...BOX, padding: 16 }}>
              <ScoreInfo info={COACH.improvement} style={{ fontSize: 15, fontWeight: 800 }}>Technique score over time</ScoreInfo>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '2px 0 10px' }}>0–100, higher is better</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 900, marginBottom: 12, color: gain > 0 ? '#4ADE80' : 'var(--text)' }}>
                Technique {gain > 0 ? `+${gain}` : gain === 0 ? 'steady' : gain} since {since(improvement.first.at)}
              </div>
              <TechniqueChart points={improvement.points} />
            </div>
          </Section>
        )}

        {/* 5. Strongest checkpoints and current focus */}
        {(strongest.length > 0 || focus) && (
          <Section title="Strengths and current focus" line="From the athlete's latest ProForm analysis.">
            <div style={{ ...BOX, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {strongest.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4ADE80', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 4 }}>Strongest checkpoints</div>
                  <div style={{ fontSize: 15, lineHeight: 1.5, display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>{strongest.map(checkpoint)}</div>
                </div>
              )}
              {focus && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 4 }}>Current focus</div>
                  <div style={{ fontSize: 15, lineHeight: 1.5 }}>{checkpoint(focus)}</div>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* 6. Coachability (only once a fix has been shown as fixed) */}
        {fixedCount && (
          <Section title="Coachability" line="Main corrections the athlete went on to fix: a later kick graded that checkpoint correct.">
            <ScoreInfo info={COACH.fixed} block style={{ ...BOX, padding: '14px 16px', fontSize: 15 }}>
              <span><span style={{ fontFamily: 'var(--font-num)', fontSize: 28, fontWeight: 800, marginRight: 8 }}>{fixedCount}</span>
              Top {fixedCount === 1 ? 'Fix' : 'Fixes'} fixed</span>
            </ScoreInfo>
          </Section>
        )}

        {/* 7. Activity */}
        {activity.analyzed > 0 && (
          <Section title="Activity">
            <ScoreInfo info={COACH.activity} block style={{ ...BOX, padding: '14px 16px', fontSize: 15, lineHeight: 1.6 }}>
              <span>{activity.analyzed} {activity.analyzed === 1 ? 'kick' : 'kicks'} analyzed
              {activity.since && <> · Training with ProForm since {monthYear(activity.since)}</>}</span>
            </ScoreInfo>
          </Section>
        )}

        <button onClick={copyLink} style={{
          width: '100%', padding: '14px', borderRadius: 14, border: '1px solid rgba(27,165,168,0.3)', background: 'rgba(27,165,168,0.06)', color: '#1BA5A8',
          fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'var(--font-body)', marginBottom: 24,
        }}>
          <Glyph name={copied ? 'check' : 'copy'} size={15} />{copied ? 'Link copied!' : 'Copy this recruiting link'}
        </button>

        {/* 8. Footer */}
        <div style={{ textAlign: 'center', padding: '20px 0 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10, lineHeight: 1.5 }}>
            ProForm scores are AI technique evaluations based on Coach Mike&apos;s ProForm method.
          </div>
          <a href="/" style={{ fontSize: 13, fontWeight: 700, color: '#1BA5A8', textDecoration: 'none' }}>ProForm AI Lab →</a>
        </div>
      </div>
    </div>
  )
}

export const dynamic = 'force-dynamic'
