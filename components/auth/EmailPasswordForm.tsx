'use client'
// DISABLED: email/password sign-in, sign-up, resend-confirmation and forgot-password.
// Only rendered when AUTH_METHODS.emailPassword is true (lib/auth/config.ts).
// Kept so email login can be restored once a custom SMTP provider is set up.
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { POST_LOGIN_PATH, oauthRedirectTo } from '@/lib/auth/config'

export default function EmailPasswordForm() {
  const router = useRouter()
  const sb = createClient()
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

  useEffect(() => {
    if (countdown <= 0) return
    const t = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [countdown])

  async function handleEmail() {
    if (isSignup && !agreed) { setError('Please agree to the Terms of Service and Privacy Policy'); return }
    setLoading(true); setError('')
    const fn = isSignup
      ? sb.auth.signUp({ email, password, options: { emailRedirectTo: oauthRedirectTo() } })
      : sb.auth.signInWithPassword({ email, password })
    const { error: err } = await fn
    if (err) { setError(err.message); setLoading(false); return }
    if (isSignup) { setEmailSent(true); setCountdown(60); setLoading(false); return }
    router.push(POST_LOGIN_PATH)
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
    const { error: err } = await sb.auth.resetPasswordForEmail(email, { redirectTo: oauthRedirectTo() })
    if (err) setError(err.message)
    else setResetSent(true)
    setLoading(false)
  }

  if (emailSent) {
    return (
      <>
        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
          We sent a confirmation link to <strong style={{ color: 'var(--text)' }}>{email}</strong>. Click it to activate your account.
        </p>
        {error && <div className="error-msg">{error}</div>}
        <button className="btn-primary" onClick={handleResend} disabled={countdown > 0 || loading}>
          {countdown > 0 ? `Resend in ${countdown}s` : loading ? 'Sending...' : 'Resend email'}
        </button>
        <span style={{ fontSize: 13, color: 'var(--primary)', cursor: 'pointer', textAlign: 'center' }} onClick={() => { setEmailSent(false); setEmail(''); setPassword('') }}>
          Go back
        </span>
      </>
    )
  }

  if (resetSent) {
    return (
      <>
        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
          We sent a password reset link to <strong style={{ color: 'var(--text)' }}>{email}</strong>.
        </p>
        <span style={{ fontSize: 13, color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setResetSent(false); setForgotPassword(false) }}>
          Back to sign in
        </span>
      </>
    )
  }

  return (
    <>
      <div className="divider">or</div>
      {error && <div className="error-msg">{error}</div>}
      <input className="input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
      {!forgotPassword && (
        <input className="input" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
      )}
      {isSignup && !forgotPassword && (
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
          <input type="checkbox" checked={agreed} onChange={e => { setAgreed(e.target.checked); setError('') }}
            style={{ marginTop: 2, accentColor: 'var(--primary)', flexShrink: 0 }} />
          <span>
            I agree to the <a href="/terms" target="_blank" style={{ color: 'var(--primary)' }}>Terms of Service</a> and{' '}
            <a href="/privacy" target="_blank" style={{ color: 'var(--primary)' }}>Privacy Policy</a>
          </span>
        </label>
      )}
      {forgotPassword ? (
        <>
          <button className="btn-primary" onClick={handleForgotPassword} disabled={loading}>
            {loading ? 'Sending...' : 'Send reset link'}
          </button>
          <span style={{ textAlign: 'center', fontSize: 13, color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setForgotPassword(false); setError('') }}>
            Back to sign in
          </span>
        </>
      ) : (
        <>
          <button className="btn-primary" onClick={handleEmail} disabled={loading || (isSignup && !agreed)}>
            {loading ? 'Loading...' : isSignup ? 'Create account' : 'Sign in'}
          </button>
          {!isSignup && (
            <span style={{ textAlign: 'center', fontSize: 13, color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setForgotPassword(true); setError('') }}>
              Forgot password?
            </span>
          )}
          <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
            {isSignup ? 'Already have an account? ' : "Don't have an account? "}
            <span style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => { setIsSignup(!isSignup); setError(''); setAgreed(false); setForgotPassword(false) }}>
              {isSignup ? 'Sign in' : 'Sign up'}
            </span>
          </div>
        </>
      )}
    </>
  )
}

// DISABLED: "Change password" section for /profile. Rendered only when
// AUTH_METHODS.emailPassword is true.
export function ChangePasswordSection() {
  const sb = createClient()
  const [open, setOpen] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [msg, setMsg] = useState('')

  async function handleChangePassword() {
    if (newPassword !== confirmPassword) { setMsg("Passwords don't match"); return }
    if (newPassword.length < 6) { setMsg('Must be at least 6 characters'); return }
    const { error } = await sb.auth.updateUser({ password: newPassword })
    if (error) { setMsg(error.message); return }
    setMsg('Password updated!')
    setNewPassword(''); setConfirmPassword('')
    setTimeout(() => { setMsg(''); setOpen(false) }, 2000)
  }

  return (
    <>
      <button className="btn-outline" onClick={() => { setOpen(!open); setMsg('') }}>Change password</button>
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 0' }}>
          <input className="input" type="password" placeholder="New password" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
          <input className="input" type="password" placeholder="Confirm password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
          {msg && <div style={{ fontSize: 13, color: msg === 'Password updated!' ? 'var(--primary)' : '#F87171' }}>{msg}</div>}
          <button className="btn-primary" onClick={handleChangePassword}>Update password</button>
        </div>
      )}
    </>
  )
}
