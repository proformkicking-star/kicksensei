'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

function StatCard({ label, value, sub }: { label: string; value: string | number | null; sub?: string }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, padding: '14px 12px', textAlign: 'center' }}>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 800, color: value !== null ? '#F0F0F5' : 'rgba(255,255,255,0.2)', lineHeight: 1 }}>
        {value !== null && value !== undefined ? value : '—'}
      </div>
      <div style={{ fontSize: 9, fontWeight: 700, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 4 }}>{label}</div>
      {sub && <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', marginTop: 2 }}>{sub}</div>}
    </div>
  )
}

function TrendIndicator({ trend }: { trend: string | null }) {
  if (!trend) return null
  const config = {
    improving: { color: '#4ADE80', label: '↑ Improving', bg: 'rgba(74,222,128,0.1)' },
    declining: { color: '#F87171', label: '↓ Declining', bg: 'rgba(248,113,113,0.1)' },
    consistent: { color: '#60A5FA', label: '→ Consistent', bg: 'rgba(96,165,250,0.1)' },
  }[trend] || { color: '#8A8A99', label: trend, bg: 'rgba(138,138,153,0.1)' }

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

  useEffect(() => {
    if (!id) return
    fetch(`/api/recruiting/public/${id}`)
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
      <div style={{ minHeight: '100vh', background: '#0A0A0F', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, border: '3px solid rgba(61,220,255,0.2)', borderTopColor: '#3DDCFF', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div style={{ minHeight: '100vh', background: '#0A0A0F', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#8A8A99', gap: 12, padding: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 16 }}>Recruiting profile not found</div>
        <div style={{ fontSize: 13, opacity: 0.6 }}>This profile may not exist or may not be public.</div>
        <a href="/" style={{ marginTop: 8, color: '#3DDCFF', fontSize: 13, textDecoration: 'none', fontWeight: 600 }}>← KickSensei</a>
      </div>
    )
  }

  const { profile, stats } = data

  return (
    <div style={{ minHeight: '100vh', background: '#0A0A0F', fontFamily: "'Inter', -apple-system, sans-serif", color: '#F0F0F5', maxWidth: 480, margin: '0 auto', padding: '0 0 48px' }}>
      <style>{`
        :root { --font-mono: 'Space Mono', 'Roboto Mono', monospace; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      {/* KickSensei header */}
      <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a href="/" style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 16, fontWeight: 700, color: '#F0F0F5', textDecoration: 'none' }}>
          Kick<span style={{ color: '#3DDCFF' }}>Sensei</span>
        </a>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#D4AF37', textTransform: 'uppercase', letterSpacing: 1, background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', borderRadius: 999, padding: '3px 10px' }}>
          Recruiting Profile
        </span>
      </div>

      <div style={{ padding: '32px 24px 0', animation: 'fadeIn 0.4s ease' }}>

        {/* Hero */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 32, fontWeight: 800, color: '#F0F0F5', letterSpacing: 0.3, lineHeight: 1.1, marginBottom: 6 }}>
            {profile.name || 'Kicker'}
          </div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.45)', marginBottom: 10 }}>
            {stats.position}{profile.age ? ` · Age ${profile.age}` : ''}{profile.state ? ` · ${profile.state}` : ''}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', borderRadius: 12, padding: '10px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 36, fontWeight: 900, color: '#D4AF37', lineHeight: 1 }}>{stats.ovr}</span>
              <span style={{ fontSize: 9, fontWeight: 700, color: '#D4AF37', textTransform: 'uppercase', letterSpacing: 1, marginTop: 2 }}>OVR · {stats.tier}</span>
            </div>
            <TrendIndicator trend={stats.trend} />
          </div>
        </div>

        {/* Measurables */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Measurables</div>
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
            <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Progress Trend</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 18, color: 'rgba(255,255,255,0.4)' }}>{stats.firstAvg}</span>
              <svg width="24" height="10" viewBox="0 0 24 10" fill="none" style={{ opacity: 0.3 }}>
                <line x1="0" y1="5" x2="18" y2="5" stroke="white" strokeWidth="1.5"/>
                <polyline points="14,1 18,5 14,9" stroke="white" strokeWidth="1.5" fill="none"/>
              </svg>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 800, color: stats.recentAvg > stats.firstAvg ? '#4ADE80' : stats.recentAvg < stats.firstAvg ? '#F87171' : '#3DDCFF' }}>
                {stats.recentAvg}
              </span>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginLeft: 4 }}>avg score</span>
            </div>
          </div>
        )}

        {/* Share */}
        <button
          onClick={copyLink}
          style={{
            width: '100%', padding: '14px', borderRadius: 14, border: '1px solid rgba(61,220,255,0.3)',
            background: 'rgba(61,220,255,0.06)', color: '#3DDCFF', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            fontFamily: "'Inter', sans-serif", marginBottom: 24,
          }}
        >
          {copied ? '✓ Link copied!' : '⧉ Copy this recruiting link'}
        </button>

        {/* KickSensei CTA */}
        <div style={{ textAlign: 'center', padding: '20px 0 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', marginBottom: 8 }}>Powered by AI kicking analytics</div>
          <a href="/" style={{ fontSize: 13, fontWeight: 700, color: '#3DDCFF', textDecoration: 'none' }}>
            KickSensei — Build your profile →
          </a>
        </div>
      </div>
    </div>
  )
}

export const dynamic = 'force-dynamic'
