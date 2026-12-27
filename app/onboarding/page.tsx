'use client'
import { useState, useEffect } from 'react'
import { HeroBackground } from '@/components/ui'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { SCHEMES, DEFAULT_SCHEME, normalizeScheme, applyScheme as showScheme } from '@/lib/colorScheme'

const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut',
  'Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa',
  'Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan',
  'Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire',
  'New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio',
  'Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota',
  'Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia',
  'Wisconsin','Wyoming'
]

const COLOR_OPTIONS = SCHEMES

const IMPROVE_OPTIONS = [
  'Approach and steps',
  'Plant foot',
  'Ball contact',
  'Follow-through',
  'Consistency',
  'Getting recruited',
]

const BLOCKER_OPTIONS = [
  "Don't know my technique flaws",
  'Inconsistent practice',
  'No access to a coach',
  'Nerves under pressure',
  'Not sure how to train properly',
]

const OUTCOME_OPTIONS = [
  'Make varsity',
  'Get recruited to play in college',
  'Raise my form score',
  'Help my team win',
]

function Confetti() {
  const colors = ['#C4452C','#D4AF37','#F5F1E8','#8A9B8E','#FBBF24','#4ADE80']
  const pieces = Array.from({ length: 50 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    delay: Math.random() * 2.5,
    color: colors[i % colors.length],
    size: 4 + Math.random() * 7,
    rotate: Math.random() * 360,
    isRect: Math.random() > 0.5,
  }))
  return (
    <div className="confetti-wrapper">
      {pieces.map(p => (
        <div
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.x}%`,
            animationDelay: `${p.delay}s`,
            background: p.color,
            width: p.size,
            height: p.isRect ? p.size * 1.6 : p.size,
            borderRadius: p.isRect ? 1 : '50%',
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  )
}

export default function Onboarding() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [userId, setUserId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)

  // Profile fields
  const [fullName, setFullName] = useState('')
  const [age, setAge] = useState('')
  const [state, setState] = useState('')
  const [country, setCountry] = useState('United States')
  const [colorScheme, setColorScheme] = useState<string>(DEFAULT_SCHEME)

  // Goal fields
  const [goalImprove, setGoalImprove] = useState('')
  const [goalBlocker, setGoalBlocker] = useState('')
  const [goalOutcome, setGoalOutcome] = useState('')

  const [errors, setErrors] = useState<Record<string, string>>({})
  // Optional invite code (from a teammate's /join link, or typed in).
  const [inviteCode, setInviteCode] = useState('')
  const [checkingCode, setCheckingCode] = useState(false)
  const sb = createClient()

  const TOTAL_STEPS = 6

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)
      const { data: prof } = await sb.from('profiles').select('onboarding_complete, name, age, state, color_scheme').eq('id', uid).maybeSingle()
      if (prof?.onboarding_complete) { router.push('/home'); return }
      if (prof?.name) setFullName(prof.name)
      if (prof?.age) setAge(String(prof.age))
      if (prof?.state) setState(prof.state)
      setColorScheme(normalizeScheme(prof?.color_scheme))
      try { const saved = JSON.parse(localStorage.getItem('pf-invite') || 'null'); if (saved?.code) setInviteCode(saved.code) } catch {}
    })
  }, [])

  function applyScheme(scheme: string) {
    setColorScheme(showScheme(scheme))
  }

  function validateStep2() {
    const e: Record<string, string> = {}
    if (!fullName.trim()) e.name = 'Full name is required'
    const ageNum = parseInt(age)
    if (!age || isNaN(ageNum) || ageNum < 10 || ageNum > 99) e.age = 'Age must be between 10 and 99'
    if (!state) e.state = 'Please select your state'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  /** An invite code, if given, must exist (checked before moving on; linked at the end). */
  async function inviteCodeOk(): Promise<boolean> {
    if (!inviteCode.trim()) return true
    setCheckingCode(true)
    try {
      const token = (await sb.auth.getSession()).data.session?.access_token ?? ''
      const r = await fetch(`/api/referrals/claim?code=${encodeURIComponent(inviteCode)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      if (r.status >= 500) return true // program unavailable: don't hold up sign-up
      const j = await r.json()
      if (!j.ok) { setErrors(p => ({ ...p, invite: j.message })); return false }
      return true
    } catch { return true } finally { setCheckingCode(false) }
  }

  async function claimInvite() {
    if (!inviteCode.trim()) return
    try {
      const token = (await sb.auth.getSession()).data.session?.access_token ?? ''
      await fetch('/api/referrals/claim', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ code: inviteCode }) })
      localStorage.removeItem('pf-invite')
    } catch {}
  }

  async function completeOnboarding() {
    if (!userId) return
    setSaving(true)
    await sb.from('profiles').upsert({
      id: userId,
      name: fullName.trim(),
      age: parseInt(age),
      state,
      country,
      color_scheme: colorScheme,
      onboarding_complete: true,
      // Recruiting link starts off; the athlete turns it on in Profile → Privacy (many are minors).
      is_public: false,
      goal_improve: goalImprove || null,
      goal_blocker: goalBlocker || null,
      goal_outcome: goalOutcome || null,
      app_version_seen: '2.0',
    })
    await claimInvite()
    setSaving(false)
    setShowConfetti(true)
    setStep(7)
  }

  // Auto-redirect to coach-chat after brief confetti
  useEffect(() => {
    if (step !== 7) return
    const t = setTimeout(() => router.push('/coach-chat'), 2000)
    return () => clearTimeout(t)
  }, [step])

  const stepDots = Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1)

  function StepHeader({ currentStep }: { currentStep: number }) {
    return (
      <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          onClick={() => setStep(s => s - 1)}
          style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', gap: 6, padding: 0 }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          Back
        </button>
        <div className="step-dots">
          {stepDots.map(d => (
            <div key={d} className={`step-dot ${d === currentStep ? 'active' : d < currentStep ? 'done' : ''}`} />
          ))}
        </div>
        <div style={{ width: 60 }} />
      </div>
    )
  }

  // Step 7: Coach redirect
  if (step === 7) {
    return (
      <div className="onboarding-wrap">
      <HeroBackground />
        {showConfetti && <Confetti />}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', textAlign: 'center', gap: 24 }}>
          <div style={{
            width: 72, height: 72, borderRadius: 20, background: 'var(--primary-subtle)',
            border: '1px solid var(--primary-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            animation: 'ovrReveal 0.5s cubic-bezier(0.34,1.56,0.64,1) forwards',
          }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', marginBottom: 10, lineHeight: 1.2 }}>
              Your AI Coach is ready
            </h1>
            {goalImprove === 'Getting recruited' ? (
              <p style={{ fontSize: 15, color: 'var(--sage)', lineHeight: 1.65, maxWidth: 280, margin: '0 auto' }}>
                <strong style={{ color: 'var(--primary)' }}>Pro</strong> is built for you — get your shareable recruiting profile, weekly highlight reel, and personalized AI coaching.
              </p>
            ) : (
              <p style={{ fontSize: 15, color: 'var(--sage)', lineHeight: 1.65, maxWidth: 280, margin: '0 auto' }}>
                <strong style={{ color: 'var(--primary)' }}>Pro</strong> is built for you — unlimited real video analysis and a personalized AI coach.
              </p>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
            <div style={{ width: 16, height: 16, border: '2px solid var(--primary-border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            Opening your coach...
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="onboarding-wrap">
      <HeroBackground />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '0 0 40px' }}>

        {step > 1 && step < 7 && <StepHeader currentStep={step} />}

        {/* Step 1: Welcome */}
        {step === 1 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '36px 28px', textAlign: 'center' }}>
            <div style={{
              width: 72, height: 72, borderRadius: 18, background: 'var(--primary-subtle)',
              border: '1px solid var(--primary-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 22,
            }}>
              <svg width="34" height="34" viewBox="0 0 100 80" fill="none">
                <line x1="22" y1="4" x2="22" y2="46" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round"/>
                <line x1="78" y1="4" x2="78" y2="46" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round"/>
                <line x1="22" y1="46" x2="78" y2="46" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round"/>
                <line x1="50" y1="46" x2="50" y2="76" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round"/>
              </svg>
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', letterSpacing: 0.5, marginBottom: 10, lineHeight: 1.1 }}>
              Welcome to<br /><span style={{ color: 'var(--primary)' }}>ProForm AI Lab</span>
            </h1>
            <p style={{ fontSize: 16, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 28, maxWidth: 280 }}>
              AI-powered kicking analysis. Here's how it works:
            </p>

            {/* How it works steps */}
            <div style={{ width: '100%', maxWidth: 300, display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 36, textAlign: 'left' }}>
              {[
                {
                  icon: (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
                    </svg>
                  ),
                  step: '1',
                  title: 'Film your kick',
                  desc: 'Record a short video of your field goal'
                },
                {
                  icon: (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                    </svg>
                  ),
                  step: '2',
                  title: 'AI grades your technique',
                  desc: "Coach Mike's 10 ProForm checkpoints, from stance to plant foot skip, graded from your video"
                },
                {
                  icon: (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                    </svg>
                  ),
                  step: '3',
                  title: 'Get your training plan',
                  desc: 'Personalized drills to fix your specific weak spots'
                },
              ].map(item => (
                <div key={item.step} style={{ display: 'flex', gap: 14, alignItems: 'flex-start', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 12, padding: '12px 14px' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-subtle)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: 'var(--primary)' }}>
                    {item.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 2 }}>{item.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.4 }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <button className="btn-primary" onClick={() => setStep(2)} style={{ maxWidth: 300, fontSize: 16, padding: '16px' }}>
              Build My Profile
            </button>
          </div>
        )}

        {/* Step 2: Personal info */}
        {step === 2 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px 0 0' }}>
            <div style={{ padding: '0 20px 24px' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 6 }}>Your profile</h2>
              <p style={{ fontSize: 14, color: 'var(--sage)' }}>Tell us about yourself</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '0 20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 7 }}>Full name</label>
                <input className="input" placeholder="Your full name" value={fullName} onChange={e => { setFullName(e.target.value); setErrors(p => ({ ...p, name: '' })) }} autoFocus />
                {errors.name && <div style={{ fontSize: 12, color: '#F87171', marginTop: 4 }}>{errors.name}</div>}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 7 }}>Age</label>
                <input className="input" type="number" placeholder="Your age" value={age} onChange={e => { setAge(e.target.value); setErrors(p => ({ ...p, age: '' })) }} min={10} max={99} />
                {errors.age && <div style={{ fontSize: 12, color: '#F87171', marginTop: 4 }}>{errors.age}</div>}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 7 }}>State</label>
                <select className="input" value={state} onChange={e => { setState(e.target.value); setErrors(p => ({ ...p, state: '' })) }}>
                  <option value="">Select your state</option>
                  {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {errors.state && <div style={{ fontSize: 12, color: '#F87171', marginTop: 4 }}>{errors.state}</div>}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 7 }}>Country</label>
                <select className="input" value={country} onChange={e => setCountry(e.target.value)}>
                  <option value="United States">United States</option>
                  <option value="Canada">Canada</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 7 }}>Invite code <span style={{ color: 'var(--text-tertiary)', letterSpacing: 1 }}>(optional)</span></label>
                <input className="input" placeholder="From a teammate, e.g. 7Q4MXR" value={inviteCode} autoCapitalize="characters" autoComplete="off" maxLength={12}
                  onChange={e => { setInviteCode(e.target.value.toUpperCase()); setErrors(p => ({ ...p, invite: '' })) }} />
                {errors.invite && <div style={{ fontSize: 12, color: '#F87171', marginTop: 4 }}>{errors.invite}</div>}
              </div>
            </div>
            <div style={{ padding: '32px 20px 0' }}>
              <button className="btn-primary" disabled={checkingCode} onClick={async () => { if (validateStep2() && await inviteCodeOk()) setStep(3) }}>{checkingCode ? 'Checking…' : 'Continue'}</button>
            </div>
          </div>
        )}

        {/* Step 3: Color scheme */}
        {step === 3 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px 0 0' }}>
            <div style={{ padding: '0 20px 32px' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 6 }}>Choose your vibe</h2>
              <p style={{ fontSize: 14, color: 'var(--sage)' }}>Pick an accent color for your app</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 20, padding: '0 20px 40px' }}>
              {COLOR_OPTIONS.map(opt => (
                <div key={opt.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <button
                    className={`color-option ${colorScheme === opt.id ? 'selected' : ''}`}
                    style={{ background: opt.color }}
                    onClick={() => applyScheme(opt.id)}
                  />
                  <span style={{ fontSize: 10, color: colorScheme === opt.id ? 'var(--primary)' : 'var(--sage)', fontWeight: 700, letterSpacing: 0.5 }}>
                    {opt.label.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ padding: '0 20px' }}>
              <button className="btn-primary" onClick={() => setStep(4)}>Continue</button>
            </div>
          </div>
        )}

        {/* Step 4: Goal Q1 — what to improve */}
        {step === 4 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px 0 0' }}>
            <div style={{ padding: '0 20px 24px' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>
                Build your training plan
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.2, marginBottom: 6 }}>
                What do you want to improve most?
              </h2>
              <p style={{ fontSize: 13, color: 'var(--sage)' }}>Your answer personalizes your AI coach and training plan.</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 20px' }}>
              {IMPROVE_OPTIONS.map(opt => (
                <button
                  key={opt}
                  className={`goal-option ${goalImprove === opt ? 'sel' : ''}`}
                  onClick={() => setGoalImprove(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div style={{ padding: '24px 20px 0' }}>
              <button className="btn-primary" onClick={() => goalImprove && setStep(5)} style={{ opacity: goalImprove ? 1 : 0.4 }}>
                Continue
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Goal Q2 — what's holding you back */}
        {step === 5 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px 0 0' }}>
            <div style={{ padding: '0 20px 24px' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>
                Build your training plan
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.2, marginBottom: 6 }}>
                What's holding you back right now?
              </h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 20px' }}>
              {BLOCKER_OPTIONS.map(opt => (
                <button
                  key={opt}
                  className={`goal-option ${goalBlocker === opt ? 'sel' : ''}`}
                  onClick={() => setGoalBlocker(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div style={{ padding: '24px 20px 0' }}>
              <button className="btn-primary" onClick={() => goalBlocker && setStep(6)} style={{ opacity: goalBlocker ? 1 : 0.4 }}>
                Continue
              </button>
            </div>
          </div>
        )}

        {/* Step 6: Goal Q3 — outcome goal */}
        {step === 6 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px 0 0' }}>
            <div style={{ padding: '0 20px 24px' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>
                Build your training plan
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.2, marginBottom: 6 }}>
                What's your goal?
              </h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 20px' }}>
              {OUTCOME_OPTIONS.map(opt => (
                <button
                  key={opt}
                  className={`goal-option ${goalOutcome === opt ? 'sel' : ''}`}
                  onClick={() => setGoalOutcome(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div style={{ padding: '24px 20px 0' }}>
              <button
                className="btn-primary"
                onClick={() => goalOutcome && completeOnboarding()}
                disabled={saving || !goalOutcome}
                style={{ opacity: goalOutcome ? 1 : 0.4 }}
              >
                {saving ? 'Setting up your plan...' : 'Build my training plan'}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

export const dynamic = 'force-dynamic'
