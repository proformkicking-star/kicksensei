'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Logo, HeroBackground, BottomCTA, GearIcon, MenuIcon, CloseIcon, ChevronRightIcon } from './ui'
import { createClient } from '@/lib/supabase'
import Nav from './Nav'
import { PAID_PLANS } from '@/lib/plans'

interface Props {
  plan?: string
  children: React.ReactNode
  /** Hide the gold "Analyze a Kick" bar (Pricing, Analyze, Coach Chat). */
  hideAnalyzeButton?: boolean
  /** Hide the bottom nav (full-screen steps and Coach Chat). */
  hideNav?: boolean
  rightElement?: React.ReactNode
  /** Which bottom nav tab is highlighted: home | kicks | progress | profile. */
  activeTab?: string
  /** Show the faint kicker silhouette art behind the page (main pages). */
  heroArt?: boolean
  /** What the header gear does on the Profile page itself. Elsewhere it opens /profile?settings=1. */
  onSettings?: () => void
}

// Cached per tab session so the header doesn't flash the pill on every page.
function useIsAdmin() {
  const [admin, setAdmin] = useState(false)
  useEffect(() => {
    try { if (sessionStorage.getItem('pf-admin') === '1') setAdmin(true) } catch {}
    const sb = createClient()
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      try {
        const res = await fetch('/api/admin/is-admin', { headers: { Authorization: `Bearer ${data.session.access_token}` } })
        const d = await res.json()
        setAdmin(!!d.admin)
        try { sessionStorage.setItem('pf-admin', d.admin ? '1' : '0') } catch {}
      } catch {}
    })
  }, [])
  return admin
}

export default function AppShell({ plan = 'free', children, hideAnalyzeButton, hideNav, rightElement, activeTab, heroArt = true, onSettings }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  // Small message at the bottom of the screen (e.g. "Couldn't save, try again"), from showToast().
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onToast = (e: Event) => {
      setToast((e as CustomEvent<string>).detail)
      clearTimeout(timer)
      timer = setTimeout(() => setToast(null), 3000)
    }
    window.addEventListener('pf-toast', onToast)
    return () => { window.removeEventListener('pf-toast', onToast); clearTimeout(timer) }
  }, [])
  const isAdmin = useIsAdmin()
  const router = useRouter()
  const pathname = usePathname()

  const isPro = PAID_PLANS.includes(plan)

  // The query string of the current page, read when the menu opens (e.g. ?tab=favorites),
  // so "My Kicks" and "Favorites" are never highlighted together.
  const [search, setSearch] = useState('')
  useEffect(() => { if (menuOpen) setSearch(window.location.search) }, [menuOpen])
  function isActive(href: string) {
    const [path, query = ''] = href.split('?')
    if (pathname !== path && !pathname?.startsWith(path + '/')) return false
    const tabOf = (q: string) => new URLSearchParams(q).get('tab')
    return tabOf(query) === tabOf(search)
  }

  async function handleSignOut() {
    const sb = createClient()
    await sb.auth.signOut()
    router.push('/login')
  }

  const menuItems = [
    { href: '/home', label: 'Home', icon: <HomeIcon /> },
    { href: '/kicks', label: 'My Kicks', icon: <KicksIcon /> },
    { href: '/kicks?tab=favorites', label: 'Favorites', icon: <StarIcon /> },
    { href: '/progress', label: 'Progress', icon: <ProgressIcon /> },
    { href: '/coach-chat', label: 'AI Coach Chat', icon: <ChatIcon />, locked: !isPro, lockLabel: 'Pro' },
    { href: '/recruiting-profile', label: 'Recruiting Profile', icon: <RecruitIcon />, locked: !isPro, lockLabel: 'Pro' },
    { href: '/profile', label: 'Profile', icon: <PersonIcon /> },
    { href: '/pricing', label: 'Pricing', icon: <UpgradeIcon /> },
  ]

  // The gear always opens Settings: in place on Profile, otherwise via /profile?settings=1.
  function openSettings() {
    if (pathname === '/profile' && onSettings) onSettings()
    else router.push('/profile?settings=1')
  }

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
          <Logo href={null} size={22} />
          <button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu" style={{ color: 'var(--text-secondary)' }}>
            <CloseIcon />
          </button>
        </div>

        <div style={{ flex: 1, paddingTop: 4 }}>
          {menuItems.map(item => {
            const active = isActive(item.href)
            return (
            <button
              key={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={() => { setMenuOpen(false); router.push(item.href) }}
              style={{
                width: '100%', padding: '15px 20px',
                background: active ? 'var(--primary-subtle)' : 'none',
                border: 'none', borderBottom: '1px solid var(--border)',
                boxShadow: active ? 'inset 3px 0 0 var(--primary-alt)' : 'none',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14,
                textAlign: 'left',
              }}
            >
              {item.icon}
              <span style={{
                flex: 1, fontSize: 17, fontWeight: active ? 700 : 600,
                color: active ? 'var(--primary-alt)' : item.locked ? 'var(--text-secondary)' : 'var(--text)',
              }}>
                {item.label}
              </span>
              {item.locked ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  <span className="pf-badge" style={{ marginTop: 0, fontSize: 11, padding: '2px 10px' }}>
                    {item.lockLabel}
                  </span>
                </div>
              ) : (
                <ChevronRightIcon style={{ color: active ? 'var(--primary-alt)' : 'var(--text-tertiary)' }} />
              )}
            </button>
            )
          })}
        </div>

        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
          <button
            onClick={handleSignOut}
            style={{
              width: '100%', padding: '13px 16px',
              background: 'var(--surface-2)', border: '1px solid var(--border-strong)',
              borderRadius: 'var(--r-md)', fontSize: 14, fontWeight: 600,
              color: 'var(--text-secondary)', cursor: 'pointer', textAlign: 'left',
              fontFamily: 'var(--font-body)',
            }}
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Header: logo, Admin pill (admins only), gear, menu; divider below */}
      <div className="top-bar">
        <Logo />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          {rightElement}
          {isAdmin && <Link href="/admin" className="pill-btn">Admin</Link>}
          <button className="icon-btn" onClick={openSettings} aria-label="Settings">
            <GearIcon />
          </button>
          <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <MenuIcon />
          </button>
        </div>
      </div>

      {heroArt && <HeroBackground />}
      {toast && (
        <div role="status" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(140px + env(safe-area-inset-bottom, 0px))', zIndex: 1100, background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 10, padding: '10px 16px', fontSize: 14, fontWeight: 600, color: 'var(--text)', boxShadow: '0 6px 24px rgba(0,0,0,0.45)', whiteSpace: 'nowrap' }}>
          {toast}
        </div>
      )}

      {/* Page content */}
      {children}

      {/* Gold "Analyze a Kick" bar: sticks to the bottom (above the nav) and sits after the
          page content, so at the end of a page it never covers anything. */}
      {!hideAnalyzeButton && <BottomCTA onClick={() => router.push('/analyze')} />}

      {/* Bottom nav spacer + nav */}
      {!hideNav && <div className="nav-spacer" />}
      {!hideNav && <Nav activeTab={activeTab} />}
    </>
  )
}

function HomeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary-alt)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>
    </svg>
  )
}

function StarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <polygon points="12 2.5 15 8.7 21.8 9.6 16.9 14.3 18.1 21 12 17.8 5.9 21 7.1 14.3 2.2 9.6 9 8.7 12 2.5" />
    </svg>
  )
}

function PersonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary-alt)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
    </svg>
  )
}

function KicksIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary-alt)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
    </svg>
  )
}

function ProgressIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary-alt)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary-alt)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  )
}

function UpgradeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary-alt)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
    </svg>
  )
}

function RecruitIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary-alt)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  )
}
