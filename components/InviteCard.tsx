'use client'
// Profile → "Invite a teammate": personal link and code, the phone's share sheet, progress
// counts (never friends' names) and the two rewards. No phone numbers or emails are asked for.
import { useEffect, useState } from 'react'
import { Card } from '@/components/ui'
import { SESSION_PAID_REFERRALS, sessionEmail } from '@/lib/referrals'

type State = {
  code: string
  counts: { joined: number; analyzed: number; paidCounted: number; paidPending: number }
  captain: boolean
  session: { status: 'earned' | 'booked' | 'completed'; earned_at: string; book_by: string | null; booked_at: string | null; completed_at: string | null } | null
  needsGuardian: boolean
}
const fmt = (d: string | null) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''
const BTN: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', color: 'var(--text)', fontSize: 14, fontWeight: 700, padding: '12px', cursor: 'pointer', fontFamily: 'inherit', minHeight: 48 }

export default function InviteCard({ sb }: { sb: any }) {
  const [st, setSt] = useState<State | null>(null)
  const [failed, setFailed] = useState(false)
  const [msg, setMsg] = useState('')
  const [guardian, setGuardian] = useState(false)
  const [busy, setBusy] = useState(false)

  const token = async () => (await sb.auth.getSession()).data.session?.access_token ?? ''
  const load = async () => {
    try {
      const r = await fetch('/api/referrals', { headers: { Authorization: `Bearer ${await token()}` }, cache: 'no-store' })
      if (!r.ok) throw new Error(String(r.status))
      setSt(await r.json())
    } catch { setFailed(true) }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return null // program not switched on yet (or offline): no card
  if (!st) return <Card style={{ padding: 16, fontSize: 14, color: 'var(--text-tertiary)' }}>Loading your invite…</Card>

  const link = `${window.location.origin}/join/${st.code}`
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2200) }
  const share = async () => {
    const text = `Join me on ProForm AI Lab and get AI feedback on your kicking form. My invite code: ${st.code}`
    try {
      if (navigator.share) { await navigator.share({ title: 'ProForm AI Lab', text, url: link }); return }
    } catch (e: any) { if (e?.name === 'AbortError') return }
    try { await navigator.clipboard.writeText(`${text}\n${link}`); flash('Invite copied!') } catch {}
  }
  const copy = async () => { try { await navigator.clipboard.writeText(link); flash('Link copied!') } catch {} }
  const book = async () => {
    setBusy(true)
    try {
      const r = await fetch('/api/referrals/book', { method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ guardianConfirmed: guardian }) })
      const j = await r.json()
      if (!j.ok) { flash(j.message || 'Could not book right now.'); return }
      window.location.href = sessionEmail(j.name, j.email, j.guardian)
      await load()
    } finally { setBusy(false) }
  }

  const c = st.counts
  const s = st.session
  const expired = s?.status === 'earned' && !!s.book_by && new Date(s.book_by).getTime() < Date.now()
  const paid = Math.min(c.paidCounted, SESSION_PAID_REFERRALS)

  return (
    <Card style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>Share your link with teammates. You choose who to send it to; we never ask for their phone number or email.</div>
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Your code</span>
          <span style={{ fontFamily: 'var(--font-num)', fontSize: 26, fontWeight: 900, letterSpacing: 3, color: 'var(--gold)' }}>{st.code}</span>
        </div>
      </div>
      <div className="pf-link-btns"><div className="pf-link-btns-row">
        <button onClick={share} className="btn-primary pf-link-btn">Share invite</button>
        <button onClick={copy} className="pf-link-btn" style={BTN}>Copy link</button>
      </div></div>
      {msg && <div role="status" style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700, marginTop: -6 }}>{msg}</div>}

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>
          {c.joined === 0 ? 'No teammates have joined with your link yet.' : `${c.joined} ${c.joined === 1 ? 'teammate has' : 'teammates have'} joined · ${c.analyzed} analyzed a kick`}
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span aria-hidden="true" style={{ fontSize: 16, color: st.captain ? 'var(--gold)' : 'var(--text-tertiary)' }}>{st.captain ? '✓' : '○'}</span>
          <div style={{ fontSize: 14, lineHeight: 1.45 }}>
            <strong style={{ color: st.captain ? 'var(--gold)' : 'var(--text)' }}>Captain card frame{st.captain ? ' unlocked' : ''}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{st.captain ? 'Choose it in Customize Profile → Banners.' : 'Unlocks when a teammate you invite signs up and completes their first analysis.'}</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span aria-hidden="true" style={{ fontSize: 16, color: s ? 'var(--gold)' : 'var(--text-tertiary)' }}>{s ? '✓' : '○'}</span>
          <div style={{ fontSize: 14, lineHeight: 1.45, flex: 1, minWidth: 0 }}>
            <strong>Free 60-minute ProForm virtual training session with Mike Hollis</strong>
            {!s && (
              <>
                <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 2 }}>{paid} of {SESSION_PAID_REFERRALS} paid referrals toward your free session with Mike Hollis</div>
                <div className="pf-card-bar" style={{ display: 'block', height: 6, marginTop: 8 }} aria-hidden="true">
                  <span className="pf-card-bar-fill" style={{ width: `${(paid / SESSION_PAID_REFERRALS) * 100}%` }} />
                </div>
                <div style={{ color: 'var(--text-tertiary)', fontSize: 12, marginTop: 6 }}>
                  A referral counts once your teammate has been a paying Pro member for 30 days (free trials don&apos;t count).{c.paidPending ? ` ${c.paidPending} on the way.` : ''}
                </div>
              </>
            )}
            {s?.status === 'earned' && !expired && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6 }}>
                <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>You earned it! Book by {fmt(s.book_by)}.</div>
                {st.needsGuardian && (
                  <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, color: 'var(--text)', lineHeight: 1.45, cursor: 'pointer' }}>
                    <input type="checkbox" checked={guardian} onChange={e => setGuardian(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, flexShrink: 0 }} />
                    I&apos;m under 18, and my parent or guardian has confirmed I can book this session.
                  </label>
                )}
                <button className="btn-primary" style={{ fontSize: 15, minHeight: 48 }} disabled={busy || (st.needsGuardian && !guardian)} onClick={book}>Book your session</button>
                <div style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>Opens an email to Coach Mike with your name and contact email. Tap Send, and he&apos;ll reply to set a time.</div>
              </div>
            )}
            {expired && <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 2 }}>This session had to be booked by {fmt(s!.book_by)}.</div>}
            {s?.status === 'booked' && (
              <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 2 }}>
                Booking requested {fmt(s.booked_at)}. Coach Mike will reply by email to set a time.{' '}
                <button onClick={book} disabled={busy} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>Email again</button>
              </div>
            )}
            {s?.status === 'completed' && <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 2 }}>Session completed {fmt(s.completed_at)}. Thanks for building the team!</div>}
          </div>
        </div>
      </div>
    </Card>
  )
}
