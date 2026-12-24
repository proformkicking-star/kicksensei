'use client'
import Glyph from '@/components/ui/Glyph'
import { useEffect, useState } from 'react'
import { Logo, ScoreRing, Badge, HeroBackground } from '@/components/ui'
import { useParams } from 'next/navigation'

function StatCard({ label, value, sub }: { label: string; value: string | number | null; sub?: string }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, padding: '14px 12px', textAlign: 'center' }}>
      <div style={{ fontFamily: 'var(--font-num)', fontSize: 34, fontWeight: 800, color: value !== null ? 'var(--text)' : 'rgba(255,255,255,0.2)', lineHeight: 1 }}>
        {value !== null && value !== undefined ? value : '—'}
      </div>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 2, marginTop: 4 }}>{label}</div>
      {sub && <div style={{ fontSize: 13, color: 'var(--gold)', marginTop: 2, fontWeight: 600 }}>{sub}</div>}
    </div>
  )
}

function TrendIndicator({ trend }: { trend: string | null }) {
  if (!trend) return null
  const config = {
    improving: { color: '#4ADE80', label: '↑ Improving', bg: 'rgba(74,222,128,0.1)' },
    declining: { color: '#F87171', label: '↓ Declining', bg: 'rgba(248,113,113,0.1)' },
    consistent: { color: '#60A5FA', label: '→ Consistent', bg: 'rgba(96,165,250,0.1)' },
  }[trend] || { color: 'var(--text-secondary)', label: trend, bg: 'rgba(138,138,153,0.1)' }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999, background: config.bg, fontSize: 11, fontWeight: 700, color: config.color, letterSpacing: 0.3 }}>
      {config.label}
    </span>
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

  useEffect(() => {
    if (!id) return
    // "Copy Reel Link" adds ?reel=1: the API then also returns the latest finalized reel's clips.
    const wantReel = new URLSearchParams(window.location.search).get('reel') === '1'
    fetch(`/api/recruiting/public/${id}${wantReel ? '?reel=1' : ''}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) setError(d.error)
        else setData(d)
        setLoading(false)
      })
      .catch(() => { setError('Failed to load profile'); setLoading(false) })
  }, [id])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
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

  const { profile, stats, reel } = data
  const clips: any[] = reel?.clips ?? []
  const clip = clips[clipIdx]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', fontFamily: 'var(--font-body)', color: 'var(--text)', position: 'relative', isolation: 'isolate', maxWidth: 480, margin: '0 auto', padding: '0 0 48px' }}>
      <HeroBackground />
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      {/* ProForm AI Lab header */}
      <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a href="/" style={{ textDecoration: 'none' }}>
          <Logo href={null} size={22} />
        </a>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2, background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)', borderRadius: 999, padding: '3px 10px' }}>
          Recruiting Profile
        </span>
      </div>

      <div style={{ padding: '32px 24px 0', animation: 'fadeIn 0.4s ease' }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 36, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 6 }}>
            {profile.name || 'Kicker'}
          </div>
          <div style={{ fontSize: 15, color: 'var(--text-secondary)', marginBottom: 10 }}>
            {stats.position}{profile.age ? ` · Age ${profile.age}` : ''}{profile.state ? ` · ${profile.state}` : ''}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)', borderRadius: 12, padding: '10px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <ScoreRing value={stats.ovr} size={92} />
              <Badge style={{ marginTop: 8, fontSize: 13 }}>{stats.tier}</Badge>
            </div>
            <TrendIndicator trend={stats.trend} />
          </div>
        </div>

        {/* Highlight reel (reel links only): plays the clips one after another */}
        {clip && (
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 12 }}>Highlight Reel</div>
            <video key={clip.id} src={clip.video_url} controls playsInline autoPlay={clipIdx > 0} preload="metadata"
              onEnded={() => setClipIdx(i => (i + 1 < clips.length ? i + 1 : i))}
              style={{ width: '100%', borderRadius: 14, background: '#000', display: 'block', maxHeight: 420 }} />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {clips.map((c, i) => (
                <button key={c.id} onClick={() => setClipIdx(i)} style={{
                  padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-body)',
                  border: `1px solid ${i === clipIdx ? 'var(--primary-border)' : 'rgba(255,255,255,0.12)'}`,
                  background: i === clipIdx ? 'var(--primary-subtle)' : 'transparent',
                  color: i === clipIdx ? 'var(--primary-alt)' : 'var(--text-secondary)',
                }}>
                  {i + 1}. {c.kick_type}{typeof c.score === 'number' ? ` · ${c.score}` : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Measurables */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 12 }}>Measurables</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {stats.bestFG !== null && <StatCard label="Best Field Goal" value={`${stats.bestFG} yd`} />}
            {stats.bestKO !== null && (
              <StatCard
                label="Best Kickoff"
                value={`${stats.bestKO} yd`}
                sub={stats.avgKOHang ? `${stats.avgKOHang}s hang avg` : undefined}
              />
            )}
            {stats.bestPunt !== null && (
              <StatCard
                label="Best Punt"
                value={`${stats.bestPunt} yd`}
                sub={stats.avgPuntHang ? `${stats.avgPuntHang}s hang avg` : undefined}
              />
            )}
            <StatCard label="Technique Avg" value={`${stats.avgTech}/100`} />
            <StatCard label="Kicks Logged" value={stats.kickCount} />
          </div>
        </div>

        {/* Trend detail */}
        {stats.firstAvg && stats.recentAvg && (
          <div style={{ marginBottom: 28, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 10 }}>Progress Trend</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-num)', fontSize: 24, color: 'var(--text-secondary)' }}>{stats.firstAvg}</span>
              <svg width="24" height="10" viewBox="0 0 24 10" fill="none" style={{ opacity: 0.3 }}>
                <line x1="0" y1="5" x2="18" y2="5" stroke="white" strokeWidth="1.5"/>
                <polyline points="14,1 18,5 14,9" stroke="white" strokeWidth="1.5" fill="none"/>
              </svg>
              <span style={{ fontFamily: 'var(--font-num)', fontSize: 32, fontWeight: 800, color: stats.recentAvg > stats.firstAvg ? '#4ADE80' : stats.recentAvg < stats.firstAvg ? '#F87171' : '#1BA5A8' }}>
                {stats.recentAvg}
              </span>
              <span style={{ fontSize: 13, color: 'var(--gold)', marginLeft: 4 }}>avg score</span>
            </div>
          </div>
        )}

        {/* Share */}
        <button
          onClick={copyLink}
          style={{
            width: '100%', padding: '14px', borderRadius: 14, border: '1px solid rgba(27,165,168,0.3)',
            background: 'rgba(27,165,168,0.06)', color: '#1BA5A8', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            fontFamily: 'var(--font-body)', marginBottom: 24,
          }}
        >
          <Glyph name={copied ? 'check' : 'copy'} size={15} />{copied ? 'Link copied!' : 'Copy this recruiting link'}
        </button>

        {/* ProForm AI Lab CTA */}
        <div style={{ textAlign: 'center', padding: '20px 0 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>Powered by AI kicking analytics</div>
          <a href="/" style={{ fontSize: 13, fontWeight: 700, color: '#1BA5A8', textDecoration: 'none' }}>
            ProForm AI Lab — Build your profile →
          </a>
        </div>
      </div>
    </div>
  )
}

export const dynamic = 'force-dynamic'
