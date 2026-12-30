'use client'
// Home → slim "Invite a teammate" nudge. Reads the same progress as Profile's InviteCard
// (/api/referrals) and shares the same invite (lib/invite). Shows nothing while loading, if the
// request fails or is slow, once both rewards are earned, or for 14 days after the ✕.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { SESSION_PAID_REFERRALS } from '@/lib/referrals'
import { shareInvite } from '@/lib/invite'

const HIDE_KEY = 'pf-invite-nudge-hidden-until'
const HIDE_DAYS = 14
const TIMEOUT_MS = 8000

type Progress = { code: string; counts: { paidCounted: number }; captain: boolean; session: { status: string } | null }

const DEMO: Record<string, Progress> = {
  new: { code: 'DEMO23', counts: { paidCounted: 0 }, captain: false, session: null },
  captain: { code: 'DEMO23', counts: { paidCounted: 1 }, captain: true, session: null },
  done: { code: 'DEMO23', counts: { paidCounted: 3 }, captain: true, session: { status: 'earned' } },
}

function hiddenNow(): boolean {
  try { return Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now() } catch { return false }
}

/**
 * Home: the full nudge (text from the athlete's referral progress).
 * Progress: mini = one line with the given message, shown unless both rewards are earned.
 * Both share the same 14-day ✕ and show nothing if the referral data fails or is slow.
 */
export default function InviteNudge({ sb, mini }: { sb: any; mini?: string }) {
  const [p, setP] = useState<Progress | null>(null)
  const [hidden, setHidden] = useState(true)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    // Preview addresses only (*.vercel.app, never proformailab.app): ?invite=new|captain|done shows
    // that version with sample numbers, so each one can be checked. Nothing is saved.
    const demo = window.location.hostname.endsWith('.vercel.app') ? new URLSearchParams(window.location.search).get('invite') : null
    if (demo && DEMO[demo]) { setHidden(false); setP(DEMO[demo]); return }
    if (hiddenNow()) return
    setHidden(false)
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), TIMEOUT_MS)
    ;(async () => {
      try {
        const token = (await sb.auth.getSession()).data.session?.access_token
        if (!token) return
        const r = await fetch('/api/referrals', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: ctl.signal })
        if (r.ok) setP(await r.json())
      } catch { /* failed or slow: show nothing */ } finally { clearTimeout(t) }
    })()
    return () => { clearTimeout(t); ctl.abort() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (hidden || !p?.code) return null
  const paid = Math.min(p.counts?.paidCounted ?? 0, SESSION_PAID_REFERRALS)
  const bothEarned = p.captain && (!!p.session || paid >= SESSION_PAID_REFERRALS)
  let text: string
  if (mini) { if (bothEarned) return null; text = mini }
  else if (!p.captain) text = '🤝 Kick with a teammate. Invite a friend and earn the Captain card frame.'
  else if (!p.session && paid < SESSION_PAID_REFERRALS) text = `🤝 Captain frame unlocked! ${paid} of ${SESSION_PAID_REFERRALS} paid referrals: ${SESSION_PAID_REFERRALS - paid} more for a free 60-minute session with Coach Mike.`
  else return null // both rewards earned (or the session is about to be awarded)

  const dismiss = () => {
    try { localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 86400000)) } catch {}
    setHidden(true)
  }
  const invite = async () => {
    if (await shareInvite(p.code) === 'copied') { setMsg('Invite copied!'); setTimeout(() => setMsg(''), 2200) }
  }

  if (mini) return (
    <div className="pf-invite-nudge pf-invite-mini" style={{ position: 'relative', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '8px 36px 8px 12px', display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
      <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--text)', lineHeight: 1.4 }}>
        {text}{msg && <span role="status" style={{ marginLeft: 6, fontWeight: 700, color: 'var(--primary)' }}>{msg}</span>}
      </div>
      <button onClick={invite} className="btn-primary" style={{ width: 'auto', minHeight: 34, padding: '6px 14px', fontSize: 13, flexShrink: 0 }}>Invite</button>
      <button onClick={dismiss} aria-label="Hide for 14 days"
        style={{ position: 'absolute', top: '50%', right: 2, transform: 'translateY(-50%)', width: 32, height: 32, background: 'none', border: 'none', color: 'var(--text-tertiary)', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
    </div>
  )

  return (
    <div style={{ padding: '24px 20px 0' }}>
      <div className="pf-invite-nudge" style={{ position: 'relative', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '12px 40px 12px 14px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 200px', minWidth: 0 }}>
          <div style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.45 }}>{text}</div>
          <div style={{ marginTop: 4, display: 'flex', gap: 12, alignItems: 'baseline' }}>
            <Link href="/profile#invite" style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-alt)' }}>See progress</Link>
            {msg && <span role="status" style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>{msg}</span>}
          </div>
        </div>
        <button onClick={invite} className="btn-primary" style={{ width: 'auto', minHeight: 40, padding: '8px 20px', fontSize: 14, flexShrink: 0 }}>Invite</button>
        <button onClick={dismiss} aria-label="Hide for 14 days"
          style={{ position: 'absolute', top: 4, right: 4, width: 32, height: 32, background: 'none', border: 'none', color: 'var(--text-tertiary)', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
      </div>
    </div>
  )
}
