'use client'
// Admin (your account only): referral sessions earned / booked / completed, and every referral.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import { Card, SectionHeading } from '@/components/ui'

type Person = { name: string | null; age: number | null; email: string | null }
const fmt = (d: string | null) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
const SMALL: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 8, color: 'var(--text)', fontSize: 13, fontWeight: 700, padding: '8px 12px', cursor: 'pointer', fontFamily: 'inherit' }

export default function Admin() {
  const router = useRouter()
  const sb = createClient()
  const [data, setData] = useState<{ referrals: any[]; sessions: any[]; people: Record<string, Person> } | null>(null)
  const [denied, setDenied] = useState(false)
  const [error, setError] = useState('')

  const token = async () => (await sb.auth.getSession()).data.session?.access_token ?? ''
  const load = async () => {
    const t = await token()
    if (!t) { router.push('/login'); return }
    const r = await fetch('/api/admin/referrals', { headers: { Authorization: `Bearer ${t}` }, cache: 'no-store' })
    if (r.status === 403) { setDenied(true); return }
    const j = await r.json()
    if (!r.ok) { setError(j.error || 'Could not load'); return }
    setData(j)
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const mark = async (id: string, status: string) => {
    await fetch('/api/admin/referrals', { method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) })
    load()
  }

  const who = (id: string) => data?.people[id] ?? { name: null, age: null, email: null }
  const sessions = data?.sessions ?? []
  const groups: [string, string, any[]][] = [
    ['booked', 'Booked (email requested)', sessions.filter(s => s.status === 'booked')],
    ['earned', 'Earned, not booked yet', sessions.filter(s => s.status === 'earned')],
    ['completed', 'Completed', sessions.filter(s => s.status === 'completed')],
  ]
  const byReferrer = Object.entries((data?.referrals ?? []).reduce((m: Record<string, any[]>, r) => { (m[r.referrer_id] ||= []).push(r); return m }, {}))

  return (
    <div className="app">
      <AppShell plan="unlimited">
        <div className="scroll-body" style={{ padding: '24px 20px 40px' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)' }}>Admin</div>
          {denied && <p style={{ color: 'var(--text-secondary)' }}>This page isn&apos;t available.</p>}
          {error && <p style={{ color: '#F87171' }}>{error === 'relation "public.referrals" does not exist' || /referrals/.test(error) ? 'The referral tables are not set up yet (run the referrals SQL in Supabase).' : error}</p>}
          {!data && !denied && !error && <p style={{ color: 'var(--text-tertiary)' }}>Loading…</p>}
          {data && (
            <>
              <SectionHeading style={{ padding: '20px 0 0', marginBottom: 12 }}>Training sessions with Mike Hollis</SectionHeading>
              {groups.map(([key, title, list]) => (
                <div key={key} style={{ marginBottom: 18 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 8 }}>{title} ({list.length})</div>
                  {list.length === 0 && <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>None</div>}
                  {list.map(s => {
                    const p = who(s.user_id)
                    const expired = s.status === 'earned' && s.book_by && new Date(s.book_by).getTime() < Date.now()
                    return (
                      <Card key={s.id} style={{ padding: 14, marginBottom: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{p.name || 'No name'} {p.age !== null && <span style={{ fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 600 }}>· age {p.age}</span>}</div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', wordBreak: 'break-all' }}>{p.email || 'no email'}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                          Earned {fmt(s.earned_at)} · book by {fmt(s.book_by)}{expired ? ' (passed)' : ''}{s.booked_at ? ` · requested ${fmt(s.booked_at)}` : ''}{s.completed_at ? ` · completed ${fmt(s.completed_at)}` : ''}
                          {s.status !== 'earned' && ` · parent/guardian confirmed: ${s.guardian_confirmed ? 'yes' : (p.age !== null && p.age >= 18 ? 'not needed (18+)' : 'no')}`}
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                          {s.status !== 'completed' && <button style={SMALL} onClick={() => mark(s.id, 'completed')}>Mark completed</button>}
                          {s.status === 'earned' && <button style={SMALL} onClick={() => mark(s.id, 'booked')}>Mark booked</button>}
                          {s.status !== 'earned' && <button style={{ ...SMALL, color: 'var(--text-tertiary)' }} onClick={() => mark(s.id, s.status === 'completed' ? 'booked' : 'earned')}>Undo</button>}
                        </div>
                      </Card>
                    )
                  })}
                </div>
              ))}

              <SectionHeading style={{ padding: '12px 0 0', marginBottom: 12 }}>Referrals ({data.referrals.length})</SectionHeading>
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: -4 }}>Check for duplicate accounts before a session: look for friends with the same name or similar emails.</p>
              {byReferrer.length === 0 && <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>No referrals yet.</div>}
              {byReferrer.map(([rid, list]) => {
                const p = who(rid)
                return (
                  <Card key={rid} style={{ padding: 14, marginBottom: 8 }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>{p.name || 'No name'} <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600, wordBreak: 'break-all' }}>{p.email}</span></div>
                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {list.map((r: any) => {
                        const f = who(r.referred_id)
                        return (
                          <div key={r.referred_id} style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                            <strong style={{ color: 'var(--text)' }}>{f.name || 'No name'}</strong> <span style={{ color: 'var(--text-tertiary)', wordBreak: 'break-all' }}>{f.email}</span><br />
                            Joined {fmt(r.created_at)} · {r.first_analysis_at ? `analyzed ${fmt(r.first_analysis_at)}` : 'no analysis yet'} · {r.qualified_paid_at ? `paid referral (counted ${fmt(r.qualified_paid_at)})` : r.paid_since ? `paying since ${fmt(r.paid_since)}` : 'not paying'}
                          </div>
                        )
                      })}
                    </div>
                  </Card>
                )
              })}
            </>
          )}
        </div>
      </AppShell>
    </div>
  )
}
