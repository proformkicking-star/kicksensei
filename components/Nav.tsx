'use client'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'

interface Props {
  activeTab?: string
}

const TABS = [
  { id: 'home',     href: '/home',     label: 'Home' },
  { id: 'kicks',    href: '/kicks',    label: 'My Kicks' },
  { id: 'progress', href: '/progress', label: 'Progress' },
]

export default function Nav({ activeTab }: Props) {
  const router = useRouter()
  const [tapped, setTapped] = useState<string | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    const sb = createClient()
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      try {
        const res = await fetch('/api/notifications/count', {
          headers: { Authorization: `Bearer ${data.session.access_token}` },
        })
        if (res.ok) {
          const d = await res.json()
          setUnreadCount(d.count || 0)
        }
      } catch {}
    })
  }, [])

  function handleTap(tab: typeof TABS[0]) {
    if (tab.id === activeTab) return
    setTapped(tab.id)
    router.push(tab.href)
    setTimeout(() => setTapped(null), 280)
  }

  return (
    <nav className="bottom-nav">
      {TABS.map(tab => {
        const isActive = tab.id === activeTab
        const isTapped = tapped === tab.id
        const showBadge = tab.id === 'kicks' && unreadCount > 0 && !isActive
        return (
          <button
            key={tab.id}
            className={`nav-tab${isActive ? ' active' : ''}`}
            onClick={() => handleTap(tab)}
            style={{
              transform: isTapped ? 'scale(0.82)' : 'scale(1)',
              transition: isTapped
                ? 'transform 0.08s ease'
                : 'transform 0.22s cubic-bezier(0.34,1.56,0.64,1)',
              position: 'relative',
            }}
          >
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <TabIcon id={tab.id} active={isActive} />
              {showBadge && (
                <div style={{ position: 'absolute', top: -2, right: -4, width: 8, height: 8, borderRadius: '50%', background: '#EF4444', border: '1.5px solid var(--bg)' }} />
              )}
            </div>
            <span>{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}

function TabIcon({ id, active }: { id: string; active: boolean }) {
  const color = active ? 'var(--primary)' : 'var(--sage)'
  const sw = active ? '2' : '1.75'
  const size = 22

  if (id === 'home') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  )
  if (id === 'kicks') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="6" x2="21" y2="6"/>
      <line x1="8" y1="12" x2="21" y2="12"/>
      <line x1="8" y1="18" x2="21" y2="18"/>
      <line x1="3" y1="6" x2="3.01" y2="6"/>
      <line x1="3" y1="12" x2="3.01" y2="12"/>
      <line x1="3" y1="18" x2="3.01" y2="18"/>
    </svg>
  )
  if (id === 'progress') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  )
  if (id === 'ranks') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
      <path d="M4 22h16"/>
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/>
    </svg>
  )
  return null
}
