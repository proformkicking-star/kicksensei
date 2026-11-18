'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import Nav from './Nav'
import { PAID_PLANS } from '@/lib/plans'

interface Props {
  plan?: string
  children: React.ReactNode
  hideAnalyzeButton?: boolean
  rightElement?: React.ReactNode
  activeTab?: string
}

export default function AppShell({ plan = 'free', children, hideAnalyzeButton, rightElement, activeTab }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const router = useRouter()

  const isPro = PAID_PLANS.includes(plan)

  async function handleSignOut() {
    const sb = createClient()
    await sb.auth.signOut()
    router.push('/login')
  }

  const menuItems = [
    { href: '/profile', label: 'Profile / Settings', icon: <PersonIcon /> },
    { href: '/coach-chat', label: 'AI Coach Chat', icon: <ChatIcon />, locked: !isPro, lockLabel: 'Pro' },
    { href: '/recruiting-profile', label: 'Recruiting Profile', icon: <RecruitIcon />, locked: !isPro, lockLabel: 'Pro' },
    { href: '/pricing', label: 'Pricing / Upgrade', icon: <UpgradeIcon /> },
  ]

  return (
    <>
      {/* Backdrop */}
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
            zIndex: 200, backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)',
          }}
        />
      )}

      {/* Slide-in menu panel */}
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0,
        width: 290, maxWidth: '90vw',
        background: 'var(--surface-1)',
        borderLeft: '1px solid var(--border-strong)',
        zIndex: 210,
        transform: menuOpen ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        display: 'flex', flexDirection: 'column',
        overflowY: 'auto',
      }}>
        <div style={{
          padding: '20px 20px 16px',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: 'var(--text)', letterSpacing: 0.5 }}>
            Kick<span style={{ color: 'var(--primary)' }}>Sensei</span>
          </span>
          <button
            onClick={() => setMenuOpen(false)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--sage)', padding: 4, display: 'flex' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div style={{ flex: 1, paddingTop: 4 }}>
          {menuItems.map(item => (
            <button
              key={item.href}
              onClick={() => { setMenuOpen(false); router.push(item.href) }}
              style={{
                width: '100%', padding: '15px 20px', background: 'none',
                border: 'none', borderBottom: '1px solid var(--border)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14,
                textAlign: 'left',
              }}
            >
              {item.icon}
              <span style={{
                flex: 1, fontSize: 15, fontWeight: 600,
                color: item.locked ? 'var(--sage)' : 'var(--text)',
              }}>
                {item.label}
              </span>
              {item.locked ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <span style={{ fontSize: 9, color: 'var(--sage)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {item.lockLabel}
                  </span>
                </div>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6"/>
                </svg>
              )}
            </button>
          ))}
        </div>

        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
          <button
            onClick={handleSignOut}
            style={{
              width: '100%', padding: '13px 16px',
              background: 'var(--surface-2)', border: '1px solid var(--border)',
              borderRadius: 'var(--r-md)', fontSize: 14, fontWeight: 600,
              color: 'var(--text-secondary)', cursor: 'pointer', textAlign: 'left',
              fontFamily: 'var(--font-body)',
            }}
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Top bar */}
      <div className="top-bar">
        <Link href="/home" style={{ textDecoration: 'none' }}>
          <span className="logo">Kick<span>Sensei</span></span>
        </Link>
        {rightElement && (
          <div style={{ marginLeft: 'auto', marginRight: 10 }}>
            {rightElement}
          </div>
        )}
        <button
          onClick={() => setMenuOpen(true)}
          style={{
            marginLeft: rightElement ? 0 : 'auto',
            background: 'none', border: 'none',
            cursor: 'pointer', color: 'var(--text)',
            padding: 4, display: 'flex', alignItems: 'center',
          }}
          aria-label="Open menu"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="6" x2="21" y2="6"/>
            <line x1="3" y1="12" x2="21" y2="12"/>
            <line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
      </div>

      {/* Page content */}
      {children}

      {/* Floating Analyze Button — only when no bottom nav */}
      {!activeTab && !hideAnalyzeButton && (
        <button className="fab-analyze" onClick={() => router.push('/analyze')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="12" y1="18" x2="12" y2="12"/>
            <line x1="9" y1="15" x2="15" y2="15"/>
          </svg>
          Analyze a Kick
        </button>
      )}

      {/* Bottom nav spacer + nav */}
      {activeTab && <div className="nav-spacer" />}
      {activeTab && <Nav activeTab={activeTab} />}
    </>
  )
}

function PersonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
    </svg>
  )
}

function KicksIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
    </svg>
  )
}

function ProgressIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  )
}

function LeaderboardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <rect x="3" y="12" width="4" height="9" rx="1"/>
      <rect x="10" y="7" width="4" height="14" rx="1"/>
      <rect x="17" y="3" width="4" height="18" rx="1"/>
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  )
}

function UpgradeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
    </svg>
  )
}

function RecruitIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  )
}
