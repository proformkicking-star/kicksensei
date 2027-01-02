'use client'
// Membership: Free, Pro and Elite. What each plan unlocks lives in lib/plans.ts.
// New sign-ups are "Coming soon" while PAYMENTS_ENABLED is false (payments move to Card Connect
// later): Pro and Elite offer "Notify me", saved to membership_waitlist. The Stripe checkout
// below is kept, unused, for when the switch is turned on.
import { useState, useEffect, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import { PAYMENTS_ENABLED } from '@/lib/plans'

type Tier = 'free' | 'pro' | 'elite'
type Billing = 'monthly' | 'yearly'

const PRICES = {
  pro:   { monthly: '$29.99', yearly: '$249' },
  elite: { monthly: '$99',    yearly: '$899' },
}

const FREE_FEATURES = [
  '1 video analysis to try it',
  'Then text-only feedback',
]
const PRO_FEATURES = [
  'AI video analysis, with no monthly limit',
  'Progress and score tracking',
  'Coach Chat',
]
const ELITE_FEATURES = [
  'Everything in Pro',
  'A 30-minute virtual session with Coach Mike every month',
  'Athlete Lab',
  '3 recruiting videos with Side and Back',
  'ProForm Instructional Video Series',
]

/** Which card says "Your plan". Unlimited has full access, so it sits on Elite. */
function cardOf(plan: string): Tier {
  if (plan === 'elite' || plan === 'unlimited') return 'elite'
  if (plan === 'pro') return 'pro'
  return 'free'
}

function Check({ gold = false }: { gold?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold ? 'var(--gold)' : 'var(--primary-alt)'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 3 }} aria-hidden="true">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  )
}

export default function Pricing() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [currentPlan, setCurrentPlan] = useState<string>('free')
  const [billing, setBilling] = useState<Billing>('monthly')
  const [loading, setLoading] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [notify, setNotify] = useState<Partial<Record<Tier, 'saving' | 'saved' | 'error'>>>({})
  const sb = createClient()

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { setSignedIn(false); return }
      setSignedIn(true)
      setUserId(data.session.user.id)
      setEmail(data.session.user.email ?? null)
      const uid = data.session.user.id
      const [{ data: prof }, { data: waits }] = await Promise.all([
        sb.from('profiles').select('plan').eq('id', uid).maybeSingle(),
        sb.from('membership_waitlist').select('tier').eq('user_id', uid),
      ])
      if (prof?.plan) setCurrentPlan(prof.plan)
      const saved: Partial<Record<Tier, 'saved'>> = {}
      for (const w of (waits ?? []) as { tier: Tier }[]) saved[w.tier] = 'saved'
      setNotify(saved)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** "Notify me": saves the athlete's email and the tier they want. */
  async function notifyMe(tier: Tier) {
    if (!userId) { router.push('/login'); return }
    setNotify(n => ({ ...n, [tier]: 'saving' }))
    const { error } = await sb.from('membership_waitlist').insert({ user_id: userId, email, tier })
    setNotify(n => ({ ...n, [tier]: !error || error.code === '23505' ? 'saved' : 'error' }))
  }

  // Stripe checkout: kept for when PAYMENTS_ENABLED is turned on (Pro only has a Stripe price).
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

  const mine = cardOf(currentPlan)

  const yourPlan = (
    <div style={{ background: 'var(--surface-2)', borderRadius: 'var(--r-md)', padding: '13px', textAlign: 'center', fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
      {currentPlan === 'unlimited' ? 'Your plan (Unlimited)' : mine === 'free' ? 'Current plan' : 'Your plan'}
    </div>
  )

  function PaidButtons({ tier }: { tier: 'pro' | 'elite' }) {
    if (mine === tier) return yourPlan
    if (PAYMENTS_ENABLED) {
      return (
        <button className="btn-primary" onClick={() => selectPlan(tier)} disabled={loading} style={{ fontSize: 15, padding: '14px' }}>
          {selectedPlan === tier && loading ? 'Redirecting...' : tier === 'pro' ? 'Get Pro' : 'Get Elite'}
        </button>
      )
    }
    const state = notify[tier]
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button disabled aria-disabled="true" style={{ width: '100%', padding: '13px', borderRadius: 'var(--r-md)', border: '1px solid var(--border-strong)', background: 'var(--surface-2)', color: 'var(--text-secondary)', fontSize: 14, fontWeight: 700, cursor: 'not-allowed', fontFamily: 'var(--font-body)' }}>
          Coming soon
        </button>
        {state === 'saved' ? (
          <div role="status" style={{ textAlign: 'center', fontSize: 13, fontWeight: 600, color: '#4ADE80', padding: '6px 0' }}>
            You&apos;re on the list for {tier === 'pro' ? 'Pro' : 'Elite'}.
          </div>
        ) : (
          <button
            onClick={() => notifyMe(tier)}
            disabled={state === 'saving'}
            style={{ width: '100%', padding: '11px', borderRadius: 'var(--r-md)', border: `1px solid ${tier === 'elite' ? 'var(--gold)' : 'var(--primary-border)'}`, background: 'none', color: tier === 'elite' ? 'var(--gold)' : 'var(--primary)', fontSize: 14, fontWeight: 700, cursor: state === 'saving' ? 'wait' : 'pointer', fontFamily: 'var(--font-body)' }}
          >
            {state === 'saving' ? 'Saving...' : 'Notify me'}
          </button>
        )}
        {state === 'error' && (
          <div role="alert" style={{ textAlign: 'center', fontSize: 12, color: '#FB923C' }}>Couldn&apos;t save that. Please try again.</div>
        )}
      </div>
    )
  }

  function FreeButton() {
    if (signedIn === false) {
      return <button className="btn-primary" onClick={() => router.push('/login')} style={{ fontSize: 15, padding: '14px' }}>Start free</button>
    }
    if (mine === 'free') return yourPlan
    return null
  }

  function Card({ tier, name, sub, price, per, note, badge, features, highlight, footer }: {
    tier: Tier; name: string; sub: string; price: string; per?: string; note?: ReactNode; badge?: ReactNode
    features: string[]; highlight?: boolean; footer: ReactNode
  }) {
    const gold = highlight
    return (
      <div style={{
        background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)',
        border: gold ? '2px solid var(--gold)' : mine === tier ? '2px solid var(--primary-border)' : '1px solid var(--border-strong)',
        borderRadius: 'var(--r-lg)', overflow: 'hidden', display: 'flex', flexDirection: 'column',
        boxShadow: gold ? '0 0 28px rgba(212,160,23,0.14)' : 'none',
      }}>
        {gold && (
          <div style={{ background: 'var(--gold-deep)', padding: '7px 0', textAlign: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#FFFFFF', letterSpacing: 2, textTransform: 'uppercase' }}>Coach Mike&apos;s top tier</span>
          </div>
        )}
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05 }}>{name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{sub}</div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 2, justifyContent: 'flex-end' }}>
                <span style={{ fontFamily: 'var(--font-num)', fontSize: 40, fontWeight: 800, color: '#FFFFFF', lineHeight: 1 }}>{price}</span>
                {per && <span style={{ fontSize: 15, color: gold ? 'var(--gold)' : 'var(--text-secondary)', fontWeight: 600 }}>{per}</span>}
              </div>
              {note && <div style={{ fontSize: 12, color: gold ? 'var(--gold)' : 'var(--text-secondary)', marginTop: 4, fontWeight: 600 }}>{note}</div>}
            </div>
          </div>
          {badge && <div style={{ marginBottom: 6 }}>{badge}</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '14px 0 20px', flex: 1 }}>
            {features.map(f => (
              <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <Check gold={gold} />
                <span style={{ fontSize: 15, color: 'var(--text)', fontWeight: 500, lineHeight: 1.4 }}>{f}</span>
              </div>
            ))}
          </div>
          {footer}
        </div>
      </div>
    )
  }

  const per = billing === 'monthly' ? '/mo' : '/yr'

  return (
    <div className="app app-wide">
      <AppShell plan={currentPlan} hideAnalyzeButton>
        <div className="scroll-body" style={{ paddingBottom: 40 }}>

          {/* Hero */}
          <div style={{ padding: '28px 20px 18px', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 36, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 10 }}>Membership</div>
            <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.55, maxWidth: 520, margin: '0 auto 18px' }}>
              Built by Coach Mike Hollis: 1997 NFL scoring leader, Pro Bowl and All-Pro kicker, 20 years of coaching.
            </p>

            {/* Billing toggle (Pro and Elite) */}
            <div role="group" aria-label="Billing" style={{ display: 'inline-flex', background: 'var(--surface-1)', borderRadius: 'var(--r-md)', padding: 4, border: '1px solid var(--border-strong)' }}>
              {(['monthly', 'yearly'] as const).map(b => (
                <button
                  key={b}
                  aria-pressed={billing === b}
                  onClick={() => setBilling(b)}
                  style={{ padding: '8px 18px', borderRadius: 8, border: 'none', cursor: 'pointer', background: billing === b ? 'var(--surface-2)' : 'transparent', color: billing === b ? 'var(--text)' : 'var(--sage)', fontWeight: 700, fontSize: 13, fontFamily: 'var(--font-body)', transition: 'all 0.15s' }}
                >
                  {b === 'monthly' ? 'Monthly' : 'Yearly'}
                </button>
              ))}
            </div>
          </div>

          {checkoutError && (
            <div style={{ margin: '0 20px 8px', background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.3)', borderRadius: 12, padding: '12px 16px', fontSize: 13, color: '#FB923C', lineHeight: 1.5 }}>
              {checkoutError}
            </div>
          )}

          <div className="pf-plans" style={{ padding: '0 20px' }}>
            <Card
              tier="free" name="Free" sub="Try it out" price="$0"
              features={FREE_FEATURES}
              footer={<FreeButton />}
            />
            <Card
              tier="pro" name="Pro" sub="For serious kickers"
              price={PRICES.pro[billing]} per={per}
              badge={
                <span style={{ display: 'inline-block', fontSize: 12, fontWeight: 700, color: 'var(--primary)', background: 'rgba(27,165,168,0.1)', border: '1px solid var(--primary-border)', borderRadius: 'var(--r-full)', padding: '4px 10px' }}>
                  Founding member: $19.99/mo for early members
                </span>
              }
              features={PRO_FEATURES}
              footer={<PaidButtons tier="pro" />}
            />
            <Card
              tier="elite" name="Elite" sub="Train with Coach Mike"
              price={PRICES.elite[billing]} per={per}
              note="Limited to 50 athletes."
              features={ELITE_FEATURES}
              highlight
              footer={<PaidButtons tier="elite" />}
            />
          </div>

        </div>
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
