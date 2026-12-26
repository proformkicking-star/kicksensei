'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import { PAID_PLANS } from '@/lib/plans'

function Check({ gold = false }: { gold?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold ? 'var(--gold)' : 'var(--primary-alt)'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  )
}

const FREE_FEATURES = [
  '5 text-based analyses per month',
  'OVR score visible',
  'Text-based feedback (no video)',
  'Last 5 kicks in history',
]

const PRO_FEATURES = [
  'Real video analysis — frame-by-frame breakdown',
  'Unlimited analyses',
  'Full kick history',
  'Progress tracking & charts',
  'AI Coach chatbot (persistent history)',
  'Personalized training plans',
  'Shareable recruiting profile',
  'Recruiting highlight videos (up to 3)',
]

export default function Pricing() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [currentPlan, setCurrentPlan] = useState<string>('free')
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly')
  const [loading, setLoading] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const sb = createClient()

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      setUserId(data.session.user.id)
      const { data: prof } = await sb.from('profiles').select('plan').eq('id', data.session.user.id).maybeSingle()
      if (prof?.plan) setCurrentPlan(prof.plan)
    })
  }, [])

  async function selectPlan(planId: string) {
    if (!userId) { router.push('/login'); return }
    setSelectedPlan(planId)
    setLoading(true)
    setCheckoutError(null)
    try {
      const { data: { session } } = await sb.auth.getSession()
      if (!session) { router.push('/login'); return }
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ planId, billing }),
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else if (data.alreadySubscribed) {
        setCheckoutError('You already have an active subscription. Go to your profile and tap "Sync Plan" to restore access.')
        setLoading(false)
        setSelectedPlan(null)
      } else {
        setCheckoutError(data.error || 'Something went wrong. Please try again.')
        setLoading(false)
        setSelectedPlan(null)
      }
    } catch {
      setCheckoutError('Something went wrong. Please try again.')
      setLoading(false)
      setSelectedPlan(null)
    }
  }

  const PRO_MONTHLY   = 19.99
  const PRO_YEARLY    = 208.68
  const PRO_YEARLY_MO = 17.39

  const isPro = PAID_PLANS.includes(currentPlan)

  function PlanButton({ planId, label, isPrimary = false }: { planId: string; label: string; isPrimary?: boolean }) {
    const isCurrent = planId === 'pro' && isPro
    if (isCurrent) {
      return (
        <div style={{ background: isPrimary ? 'var(--primary-strong)' : 'var(--surface-2)', borderRadius: 'var(--r-lg)', padding: '13px', textAlign: 'center', fontSize: 14, fontWeight: 700, color: isPrimary ? 'white' : 'var(--sage)' }}>
          Current plan
        </div>
      )
    }
    if (isPrimary) {
      return (
        <button
          className="btn-primary"
          onClick={() => selectPlan(planId)}
          disabled={loading}
          style={{ fontSize: 15, padding: '14px' }}
        >
          {selectedPlan === planId && loading ? 'Redirecting...' : label}
        </button>
      )
    }
    return (
      <button
        onClick={() => selectPlan(planId)}
        disabled={loading}
        style={{ width: '100%', padding: '13px', borderRadius: 'var(--r-md)', border: '1px solid var(--border-strong)', background: 'var(--surface-2)', color: 'var(--text)', fontSize: 14, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1, fontFamily: 'var(--font-body)' }}
      >
        {selectedPlan === planId && loading ? 'Redirecting...' : label}
      </button>
    )
  }

  return (
    <div className="app">
      <AppShell plan={currentPlan} hideAnalyzeButton>
        <div className="scroll-body" style={{ paddingBottom: 40 }}>

          {/* Hero */}
          <div style={{ padding: '28px 20px 20px', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 10 }}>
              Train like a<br />Division I kicker
            </div>
            <p style={{ fontSize: 16, color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 300, margin: '0 auto 20px' }}>
              AI-powered analysis, personalized plans, and recruiting profiles.
            </p>

            {/* Billing toggle */}
            <div style={{ display: 'inline-flex', background: 'var(--surface-1)', borderRadius: 'var(--r-md)', padding: 4, border: '1px solid var(--border-strong)', marginBottom: 4 }}>
              {(['monthly', 'yearly'] as const).map(b => (
                <button
                  key={b}
                  onClick={() => setBilling(b)}
                  style={{ padding: '8px 18px', borderRadius: 8, border: 'none', cursor: 'pointer', background: billing === b ? 'var(--surface-2)' : 'transparent', color: billing === b ? 'var(--text)' : 'var(--sage)', fontWeight: 700, fontSize: 13, fontFamily: 'var(--font-body)', display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.15s' }}
                >
                  {b.charAt(0).toUpperCase() + b.slice(1)}
                  {b === 'yearly' && (
                    <span style={{ background: 'var(--primary-strong)', color: 'white', fontSize: 10, padding: '2px 6px', borderRadius: 10, fontWeight: 700 }}>
                      -13%
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {checkoutError && (
            <div style={{ margin: '0 20px 8px', background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.3)', borderRadius: 12, padding: '12px 16px', fontSize: 13, color: '#FB923C', lineHeight: 1.5 }}>
              {checkoutError}
            </div>
          )}

          <div style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Pro — featured */}
            <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '2px solid var(--gold)', borderRadius: 'var(--r-lg)', overflow: 'hidden', boxShadow: '0 0 24px rgba(212,160,23,0.12)' }}>
              <div style={{ background: 'var(--gold-deep)', padding: '7px 0', textAlign: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#FFFFFF', letterSpacing: 2, textTransform: 'uppercase' }}>Most Popular</span>
              </div>
              <div style={{ padding: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05 }}>Pro</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>For serious kickers</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                      <span style={{ fontFamily: 'var(--font-num)', fontSize: 48, fontWeight: 800, color: '#FFFFFF', lineHeight: 1 }}>
                        ${billing === 'yearly' ? PRO_YEARLY_MO : PRO_MONTHLY}
                      </span>
                      <span style={{ fontSize: 15, color: 'var(--gold)', fontWeight: 600 }}>/mo</span>
                    </div>
                    {billing === 'yearly' && (
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                        ${PRO_YEARLY.toFixed(2)}/yr
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                  {PRO_FEATURES.map(f => (
                    <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 20, height: 20, borderRadius: 6, background: 'var(--primary-tile)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Check />
                      </div>
                      <span style={{ fontSize: 15, color: 'var(--text)', fontWeight: 500 }}>{f}</span>
                    </div>
                  ))}
                </div>
                <PlanButton planId="pro" label="Get Pro" isPrimary />
              </div>
            </div>

            {/* Free tier */}
            <div style={{ background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '16px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Free</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 1 }}>Always free</div>
                </div>
                <span style={{ fontFamily: 'var(--font-num)', fontSize: 24, fontWeight: 800, color: 'var(--sage)' }}>$0</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {FREE_FEATURES.map(f => (
                  <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{f}</span>
                  </div>
                ))}
              </div>
              {currentPlan === 'free' && (
                <div style={{ marginTop: 12, background: 'var(--surface-2)', borderRadius: 'var(--r-sm)', padding: '10px', textAlign: 'center', fontSize: 13, fontWeight: 600, color: 'var(--sage)' }}>
                  Current plan
                </div>
              )}
            </div>

            {/* Trust signals */}
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              {[
                { label: 'Secure via Stripe' },
                { label: 'Cancel anytime' },
                { label: 'Instant access' },
              ].map(item => (
                <div key={item.label} style={{ flex: 1, background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-md)', padding: '10px 8px', textAlign: 'center' }}>
                  <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--sage)', lineHeight: 1.4 }}>{item.label}</div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
