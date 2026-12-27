'use client'
// A teammate's invite link (/join/CODE): remembers the code on this device, then sign-up as usual.
// Onboarding fills it in and links the new account to the teammate.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Logo } from '@/components/ui'
import { createClient } from '@/lib/supabase'
import { cleanCode } from '@/lib/referrals'

export default function Join({ params }: { params: { code: string } }) {
  const router = useRouter()
  const code = cleanCode(decodeURIComponent(params.code))
  const [signedIn, setSignedIn] = useState(false)

  useEffect(() => {
    if (code) try { localStorage.setItem('pf-invite', JSON.stringify({ code, at: Date.now() })) } catch {}
    const sb = createClient()
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      const { data: prof } = await sb.from('profiles').select('onboarding_complete').eq('id', data.session.user.id).maybeSingle()
      if (prof?.onboarding_complete) setSignedIn(true)
      else router.replace('/onboarding')
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="app" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100svh', padding: '28px 28px calc(28px + env(safe-area-inset-bottom))', textAlign: 'center', gap: 16 }}>
      <Logo href={null} size={40} />
      <img src="/art/kicker.webp" alt="" width={709} height={875} style={{ width: 'min(62vw, 260px)', height: 'auto', filter: 'drop-shadow(0 0 28px rgba(27,165,168,0.35))', margin: '4px 0 -8px' }} />
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, margin: '12px 0 0' }}>You&apos;re invited</h1>
      <p style={{ fontSize: 16, color: 'var(--text-secondary)', lineHeight: 1.5, maxWidth: 360, margin: 0 }}>
        A teammate invited you to ProForm AI Lab: AI feedback on your kicking form, checkpoint by checkpoint.
      </p>
      {code ? (
        <div style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>Invite code <strong style={{ color: 'var(--gold)', letterSpacing: 2, fontSize: 18 }}>{code}</strong></div>
      ) : (
        <div style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>This invite link looks incomplete. You can still sign up and type the code during setup.</div>
      )}
      {signedIn ? (
        <>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 340, margin: 0 }}>You already have an account, so this invite can&apos;t be used. Invites are for new accounts.</p>
          <button className="btn-primary" style={{ maxWidth: 340 }} onClick={() => router.push('/home')}>Go to Home</button>
        </>
      ) : (
        <button className="btn-primary" style={{ maxWidth: 340 }} onClick={() => router.push('/login')}>Get started</button>
      )}
    </div>
  )
}
