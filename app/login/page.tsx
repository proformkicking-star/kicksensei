'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignup, setIsSignup] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [forgotPassword, setForgotPassword] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [isPwa, setIsPwa] = useState(false)
  const sb = createClient()

  useEffect(() => {
    if (countdown <= 0) return
    const t = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [countdown])

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true
    setIsPwa(isStandalone)
  }, [])

  async function handleEmail() {
    if (isSignup && !agreed) { setError('Please agree to the Terms of Service and Privacy Policy'); return }
    setLoading(true); setError('')
    const fn = isSignup
      ? sb.auth.signUp({ email, password, options: { emailRedirectTo: 'https://kicksensei.vercel.app/profile' } })
      : sb.auth.signInWithPassword({ email, password })
    const { error: err } = await fn
    if (err) { setError(err.message); setLoading(false); return }
    if (isSignup) { setEmailSent(true); setCountdown(60); setLoading(false); return }
    router.push('/profile')
  }

  async function handleResend() {
    setLoading(true); setError('')
    const { error: err } = await sb.auth.resend({ type: 'signup', email })
    if (err) setError(err.message)
    else setCountdown(60)
    setLoading(false)
  }

  async function handleForgotPassword() {
    if (!email) { setError('Enter your email above first'); return }
    setLoading(true); setError('')
    const { error: err } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: 'https://kicksensei.vercel.app/profile',
    })
    if (err) setError(err.message)
    else setResetSent(true)
    setLoading(false)
  }

  async function handleGoogle() {
    await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${location.origin}/profile`,
        queryParams: { prompt: 'select_account' },
      },
    })
  }

  if (emailSent) {
    return (
      <div className="auth-wrap">
        <div className="auth-logo">Kick<span>Sensei</span></div>
        <div className="auth-card">
          <div className="auth-title">Check your email</div>
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
            We sent a confirmation link to <strong style={{ color: 'var(--text)' }}>{email}</strong>. Click it to activate your account.
          </p>
          {error && <div className="error-msg">{error}</div>}
          <button className="btn-primary" onClick={handleResend} disabled={countdown > 0 || loading}>
            {countdown > 0 ? `Resend in ${countdown}s` : loading ? 'Sending...' : 'Resend email'}
          </button>
          <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
            Wrong email?{' '}
            <span style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setEmailSent(false); setEmail(''); setPassword('') }}>
              Go back
            </span>
          </div>
        </div>
      </div>
    )
  }

  if (resetSent) {
    return (
      <div className="auth-wrap">
        <div className="auth-logo">Kick<span>Sensei</span></div>
        <div className="auth-card">
          <div className="auth-title">Check your email</div>
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
            We sent a password reset link to <strong style={{ color: 'var(--text)' }}>{email}</strong>.
          </p>
          <span style={{ fontSize: 13, color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setResetSent(false); setForgotPassword(false) }}>
            Back to sign in
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-wrap">
      <div className="auth-logo">Kick<span>Sensei</span></div>
      <div className="auth-card">
        <div className="auth-title">{isSignup ? 'Create your account' : forgotPassword ? 'Reset password' : 'Welcome back'}</div>
        {error && <div className="error-msg">{error}</div>}
        {!forgotPassword && (
          <>
            {isPwa && (
              <div style={{ padding: '10px 14px', background: 'rgba(61,220,255,0.06)', border: '1px solid var(--primary-border)', borderRadius: 10, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--primary)' }}>Tip:</strong> If you already created an account in Safari, sign in there instead of here to avoid creating a duplicate account.
              </div>
            )}
            <button className="btn-outline" onClick={handleGoogle}>Continue with Google</button>
            <p style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'center', margin: '-4px 0 4px', lineHeight: 1.5 }}>
              By continuing, you agree to our{' '}
              <a href="/terms" target="_blank" style={{ color: 'var(--primary)' }}>Terms of Service</a>
              {' '}and{' '}
              <a href="/privacy" target="_blank" style={{ color: 'var(--primary)' }}>Privacy Policy</a>
            </p>
            <div className="divider">or</div>
          </>
        )}
        <input className="input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
        {!forgotPassword && (
          <input className="input" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
        )}
        {isSignup && !forgotPassword && (
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => { setAgreed(e.target.checked); setError('') }}
              style={{ marginTop: 2, accentColor: 'var(--primary)', flexShrink: 0 }}
            />
            <span>
              I agree to the{' '}
              <a href="/terms" target="_blank" style={{ color: 'var(--primary)' }}>Terms of Service</a>
              {' '}and{' '}
              <a href="/privacy" target="_blank" style={{ color: 'var(--primary)' }}>Privacy Policy</a>
            </span>
          </label>
        )}
        {forgotPassword ? (
          <>
            <button className="btn-primary" onClick={handleForgotPassword} disabled={loading}>
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
            <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
              <span style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setForgotPassword(false); setError('') }}>
                Back to sign in
              </span>
            </div>
          </>
        ) : (
          <>
            <button className="btn-primary" onClick={handleEmail} disabled={loading || (isSignup && !agreed)}>
              {loading ? 'Loading...' : isSignup ? 'Create account' : 'Sign in'}
            </button>
            {!isSignup && (
              <div style={{ textAlign: 'center', fontSize: 13 }}>
                <span style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setForgotPassword(true); setError('') }}>
                  Forgot password?
                </span>
              </div>
            )}
            <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
              {isSignup ? 'Already have an account? ' : "Don't have an account? "}
              <span style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setIsSignup(!isSignup); setError(''); setAgreed(false); setForgotPassword(false) }}>
                {isSignup ? 'Sign in' : 'Sign up'}
              </span>
            </div>
          </>
        )}
      </div>
      <a href="/install" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none' }}>
        📱 Add to your home screen
      </a>
    </div>
  )
}
export const dynamic = 'force-dynamic'
