'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'

function Check({ gold = false }: { gold?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold ? 'var(--gold)' : 'var(--primary)'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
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
  'Weekly Highlight Reel builder',
]

const AA_FEATURES = [
  'Everything in Pro',
  'Real video frame analysis with timestamps',
  'Priority AI processing',
  'Exclusive visual effects',
]

const COACH_FEATURES = [
  'Everything in All-American',
  'Multi-athlete dashboard',
  'Unlimited athlete invites',
  'Per-athlete kick history',
  'Weekly AI summaries per athlete',
  'Team analytics & rankings',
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
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, billing, userId }),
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

  const AA_MONTHLY   = 49.99
  const AA_YEARLY    = 521.88
  const AA_YEARLY_MO = 43.49

  const COACH_MONTHLY   = 299
  const COACH_YEARLY    = 3121.56
  const COACH_YEARLY_MO = 260.13

  const isPro = ['pro', 'all-american', 'unlimited', 'coach'].includes(currentPlan)
  const isAA  = ['all-american', 'unlimited', 'coach'].includes(currentPlan)
  const isCoach = currentPlan === 'coach'

  function PlanButton({ planId, label, isPrimary = false }: { planId: string; label: string; isPrimary?: boolean }) {
    const isCurrent = (
      (planId === 'pro' && currentPlan === 'pro') ||
      (planId === 'all-american' && ['all-american', 'unlimited'].includes(currentPlan)) ||
      (planId === 'coach' && currentPlan === 'coach')
    )
    const isIncluded = (
      (planId === 'pro' && isAA) ||
      (planId === 'all-american' && isCoach)
    )
    if (isCurrent) {
      return (
        <div style={{ background: isPrimary ? 'var(--primary)' : 'var(--surface-2)', borderRadius: 'var(--r-md)', padding: '13px', textAlign: 'center', fontSize: 14, fontWeight: 700, color: isPrimary ? 'white' : 'var(--sage)' }}>
          Current plan
        </div>
      )
    }
    if (isIncluded) {
      return (
        <div style={{ background: 'var(--surface-2)', borderRadius: 'var(--r-md)', padding: '13px', textAlign: 'center', fontSize: 13, fontWeight: 600, color: 'var(--sage)' }}>
          Included in your plan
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
      <AppShell plan={currentPlan}>
        <div className="scroll-body" style={{ paddingBottom: 40 }}>

          {/* Hero */}
          <div style={{ padding: '28px 20px 20px', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 700, color: 'var(--text)', letterSpacing: 0.5, lineHeight: 1.15, marginBottom: 10 }}>
              Train like a<br />Division I kicker
            </div>
            <p style={{ fontSize: 14, color: 'var(--sage)', lineHeight: 1.6, maxWidth: 300, margin: '0 auto 20px' }}>
              AI-powered analysis, personalized plans, and national rankings.
            </p>

            {/* Billing toggle */}
            <div style={{ display: 'inline-flex', background: 'var(--surface-1)', borderRadius: 'var(--r-md)', padding: 4, border: '1px solid var(--border)', marginBottom: 4 }}>
              {(['monthly', 'yearly'] as const).map(b => (
                <button
                  key={b}
                  onClick={() => setBilling(b)}
                  style={{ padding: '8px 18px', borderRadius: 8, border: 'none', cursor: 'pointer', background: billing === b ? 'var(--surface-2)' : 'transparent', color: billing === b ? 'var(--text)' : 'var(--sage)', fontWeight: 700, fontSize: 13, fontFamily: 'var(--font-body)', display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.15s' }}
                >
                  {b.charAt(0).toUpperCase() + b.slice(1)}
                  {b === 'yearly' && (
                    <span style={{ background: 'var(--primary)', color: 'white', fontSize: 9, padding: '2px 6px', borderRadius: 10, fontWeight: 700 }}>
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
            <div style={{ background: 'var(--surface-1)', border: '2px solid var(--primary)', borderRadius: 'var(--r-lg)', overflow: 'hidden' }}>
              <div style={{ background: 'var(--primary)', padding: '6px 0', textAlign: 'center' }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: 'white', letterSpacing: 1.2, textTransform: 'uppercase' }}>Most Popular</span>
              </div>
              <div style={{ padding: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: 'var(--text)' }}>Pro</div>
                    <div style={{ fontSize: 12, color: 'var(--sage)', marginTop: 2 }}>For serious kickers</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 34, fontWeight: 700, color: 'var(--primary)', lineHeight: 1 }}>
                        ${billing === 'yearly' ? PRO_YEARLY_MO : PRO_MONTHLY}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--sage)' }}>/mo</span>
                    </div>
                    {billing === 'yearly' && (
                      <div style={{ fontSize: 11, color: 'var(--sage)', marginTop: 2 }}>
                        ${PRO_YEARLY.toFixed(2)}/yr
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                  {PRO_FEATURES.map(f => (
                    <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 20, height: 20, borderRadius: 6, background: 'rgba(196,69,44,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Check />
                      </div>
                      <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>{f}</span>
                    </div>
                  ))}
                </div>
                <PlanButton planId="pro" label="Get Pro" isPrimary />
              </div>
            </div>

            {/* All-American */}
            <div style={{ background: 'var(--surface-1)', border: '1px solid rgba(212,175,55,0.3)', borderRadius: 'var(--r-lg)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(90deg, rgba(212,175,55,0.15), rgba(212,175,55,0.05))', borderBottom: '1px solid rgba(212,175,55,0.2)', padding: '8px 20px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--gold)', letterSpacing: 1.2, textTransform: 'uppercase' }}>All-American</span>
              </div>
              <div style={{ padding: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: 'var(--text)' }}>All-American</div>
                    <div style={{ fontSize: 12, color: 'var(--sage)', marginTop: 2 }}>For elite performers</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 34, fontWeight: 700, color: 'var(--gold)', lineHeight: 1 }}>
                        ${billing === 'yearly' ? AA_YEARLY_MO : AA_MONTHLY}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--sage)' }}>/mo</span>
                    </div>
                    {billing === 'yearly' && (
                      <div style={{ fontSize: 11, color: 'var(--sage)', marginTop: 2 }}>
                        ${AA_YEARLY.toFixed(2)}/yr
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                  {AA_FEATURES.map(f => (
                    <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 20, height: 20, borderRadius: 6, background: 'rgba(212,175,55,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Check gold />
                      </div>
                      <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>{f}</span>
                    </div>
                  ))}
                </div>
                <PlanButton planId="all-american" label="Get All-American" />
              </div>
            </div>

            {/* Coach */}
            <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', overflow: 'hidden' }}>
              <div style={{ padding: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: 'var(--text)' }}>Coach</div>
                    <div style={{ fontSize: 12, color: 'var(--sage)', marginTop: 2 }}>For coaches & trainers</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 30, fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>
                        ${billing === 'yearly' ? COACH_YEARLY_MO : COACH_MONTHLY}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--sage)' }}>/mo</span>
                    </div>
                    {billing === 'yearly' && (
                      <div style={{ fontSize: 11, color: 'var(--sage)', marginTop: 2 }}>
                        ${COACH_YEARLY.toFixed(2)}/yr
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                  {COACH_FEATURES.map(f => (
                    <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 20, height: 20, borderRadius: 6, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Check />
                      </div>
                      <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>{f}</span>
                    </div>
                  ))}
                </div>
                <PlanButton planId="coach" label="Get Coach" />
              </div>
            </div>

            {/* Free tier */}
            <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '16px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Free</div>
                  <div style={{ fontSize: 12, color: 'var(--sage)', marginTop: 1 }}>Always free</div>
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, color: 'var(--sage)' }}>$0</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {FREE_FEATURES.map(f => (
                  <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <span style={{ fontSize: 12, color: 'var(--sage)' }}>{f}</span>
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
                <div key={item.label} style={{ flex: 1, background: 'var(--surface-1)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '10px 8px', textAlign: 'center' }}>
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
