'use client'
import { useState, useEffect } from 'react'
import { Logo, HeroBackground, Glyph } from '@/components/ui'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { AUTH_METHODS, POST_LOGIN_PATH, oauthRedirectTo } from '@/lib/auth/config'
import EmailPasswordForm from '@/components/auth/EmailPasswordForm'

export default function Login() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [isPwa, setIsPwa] = useState(false)
  const sb = createClient()

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true
    setIsPwa(isStandalone)

    // Error passed back from /auth/callback
    const err = new URLSearchParams(window.location.search).get('error')
    if (err) setError(err)

    // Already signed in? Skip the login screen.
    sb.auth.getSession().then(({ data }) => {
      if (data.session) router.replace(POST_LOGIN_PATH)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleGoogle() {
    setLoading(true); setError('')
    const { error: err } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: oauthRedirectTo(),
        queryParams: { prompt: 'select_account' },
      },
    })
    if (err) { setError(err.message); setLoading(false) }
  }

  return (
    <div className="auth-wrap">
      <HeroBackground />
      <div className="auth-logo"><Logo href={null} size={44} /></div>
      <div className="auth-card">
        <div className="auth-title">Welcome to <span style={{ whiteSpace: 'nowrap' }}>ProForm AI Lab</span></div>
        {error && <div className="error-msg">{error}</div>}
        {isPwa && (
          <div style={{ padding: '10px 14px', background: 'rgba(27,165,168,0.06)', border: '1px solid var(--primary-border)', borderRadius: 10, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--primary)' }}>Tip:</strong> If you already created an account in Safari, sign in there instead of here to avoid creating a duplicate account.
          </div>
        )}
        <button className="btn-primary" onClick={handleGoogle} disabled={loading}>
          {loading ? 'Redirecting...' : 'Continue with Google'}
        </button>
        <p style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center', margin: '0', lineHeight: 1.5 }}>
          Already have an account? Use the Google account with the same email and your kicks and progress will carry over.
        </p>
        <p style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'center', margin: '-4px 0 4px', lineHeight: 1.5 }}>
          By continuing, you agree to our{' '}
          <a href="/terms" target="_blank" style={{ color: 'var(--primary)' }}>Terms of Service</a>
          {' '}and{' '}
          <a href="/privacy" target="_blank" style={{ color: 'var(--primary)' }}>Privacy Policy</a>
        </p>
        {AUTH_METHODS.emailPassword && <EmailPasswordForm />}
      </div>
      <a href="/install" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
        <Glyph name="phone" size={15} /> Add to your home screen
      </a>
    </div>
  )
}
export const dynamic = 'force-dynamic'
