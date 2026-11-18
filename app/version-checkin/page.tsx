'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

const CURRENT_APP_VERSION = '2.0'

const WHATS_NEW = [
  { icon: '⚡', title: 'Bottom navigation', desc: 'Switch between Home, My Kicks, Progress, and Ranks from the nav bar.' },
  { icon: '✦', title: 'Electric neon design', desc: 'Dark space background with electric blue accents — focused and sharp.' },
  { icon: '🎯', title: 'AI Coach Chat history', desc: 'Your conversations with Coach are now saved — pick up where you left off.' },
  { icon: '📊', title: 'Season 2 leaderboard', desc: 'Fresh rankings this season. Everyone starts equal — go earn your rank.' },
]

export default function VersionCheckin() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const sb = createClient()

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      setUserId(data.session.user.id)
    })
  }, [])

  async function handleComplete() {
    if (!userId || saving) return
    setSaving(true)
    await sb.from('profiles').update({ app_version_seen: CURRENT_APP_VERSION }).eq('id', userId)
    router.push('/coach-chat')
  }

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column',
      maxWidth: 430, margin: '0 auto', padding: '0 0 40px',
    }}>
      <div style={{ padding: '56px 24px 32px', textAlign: 'center' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)',
          borderRadius: 'var(--r-full)', padding: '4px 14px', marginBottom: 20,
        }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', letterSpacing: 0.6, textTransform: 'uppercase' }}>
            Version {CURRENT_APP_VERSION}
          </span>
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 700, color: 'var(--text)', lineHeight: 1.15, marginBottom: 12 }}>
          KickSensei<br />just got sharper.
        </h1>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          A few things you'll notice right away:
        </p>
      </div>

      <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
        {WHATS_NEW.map((item, i) => (
          <div
            key={i}
            style={{
              background: 'var(--surface-1)', border: '1px solid var(--border)',
              borderRadius: 'var(--r-lg)', padding: '20px',
              display: 'flex', gap: 16, alignItems: 'flex-start',
              animation: `pageIn 0.3s ease ${i * 0.08}s both`,
            }}
          >
            <div style={{
              width: 44, height: 44, borderRadius: 12,
              background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 20, flexShrink: 0,
            }}>
              {item.icon}
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 3 }}>{item.title}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{item.desc}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ padding: '32px 20px 0' }}>
        <button
          className="btn-primary"
          onClick={handleComplete}
          disabled={saving}
          style={{ fontFamily: 'var(--font-display)', fontSize: 16, letterSpacing: 0.5 }}
        >
          {saving ? 'Loading...' : "Take me to the app →"}
        </button>
      </div>
    </div>
  )
}
