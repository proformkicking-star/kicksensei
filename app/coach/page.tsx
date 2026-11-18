'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { calcOVR, getTier } from '@/lib/kicker'
import Nav from '@/components/Nav'

const sb = createClient()

type Athlete = {
  id: string
  email: string
  status: 'pending' | 'active'
  athlete_id: string | null
  name: string | null
  avatar_url: string | null
  ovr: number | null
  kicksCount: number
  avgTechnique: number | null
  lastKickAt: string | null
}

type KickWithNote = {
  id: string
  kick_type: string
  distance: number
  score: number
  created_at: string
  analysis: any
  coachNote: string | null
}

type AthleteDetail = {
  profile: { name: string | null; avatar_url: string | null; age: number | null } | null
  kicks: KickWithNote[]
}

async function authHeaders() {
  const { data: { session } } = await sb.auth.getSession()
  return { Authorization: `Bearer ${session?.access_token ?? ''}` }
}

export default function CoachDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState<string>('free')
  const [athletes, setAthletes] = useState<Athlete[]>([])
  const [view, setView] = useState<'list' | 'detail'>('list')
  const [selectedAthlete, setSelectedAthlete] = useState<Athlete | null>(null)
  const [detail, setDetail] = useState<AthleteDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviting, setInviting] = useState(false)
  const [inviteMsg, setInviteMsg] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [editingNote, setEditingNote] = useState<string | null>(null)
  const [savingNote, setSavingNote] = useState<string | null>(null)
  const [expandedKick, setExpandedKick] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<'ovr' | 'name' | 'recent'>('ovr')
  const [removingId, setRemovingId] = useState<string | null>(null)

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const { data: prof } = await sb.from('profiles').select('plan').eq('id', data.session.user.id).maybeSingle()
      const p = prof?.plan ?? 'free'
      setPlan(p)
      if (p !== 'coach') { setLoading(false); return }
      await loadAthletes()
      setLoading(false)
    })
  }, [])

  async function loadAthletes() {
    const headers = await authHeaders()
    const res = await fetch('/api/coach/athletes', { headers })
    if (res.ok) {
      const data = await res.json()
      setAthletes(data.athletes)
    }
  }

  async function loadAthleteDetail(athlete: Athlete) {
    setSelectedAthlete(athlete)
    setView('detail')
    setDetailLoading(true)
    setDetail(null)
    const headers = await authHeaders()
    const res = await fetch(`/api/coach/athlete/${athlete.athlete_id}`, { headers })
    if (res.ok) {
      const data = await res.json()
      setDetail(data)
      const noteMap: Record<string, string> = {}
      for (const k of data.kicks) {
        if (k.coachNote) noteMap[k.id] = k.coachNote
      }
      setNotes(noteMap)
    }
    setDetailLoading(false)
  }

  async function invite() {
    if (!inviteEmail.trim()) return
    setInviting(true)
    setInviteMsg('')
    const headers = await authHeaders()
    const res = await fetch('/api/coach/athletes', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inviteEmail.trim() }),
    })
    const data = await res.json()
    if (res.ok) {
      setInviteMsg(data.linked ? 'Athlete added!' : "Invite sent — they'll appear once they sign up.")
      setInviteEmail('')
      await loadAthletes()
    } else {
      setInviteMsg(data.error || 'Failed to invite')
    }
    setInviting(false)
    setTimeout(() => setInviteMsg(''), 4000)
  }

  async function removeAthlete(rowId: string) {
    if (!confirm('Remove this athlete from your roster?')) return
    setRemovingId(rowId)
    const headers = await authHeaders()
    await fetch(`/api/coach/athletes?id=${rowId}`, { method: 'DELETE', headers })
    setAthletes(prev => prev.filter(a => a.id !== rowId))
    setRemovingId(null)
  }

  async function saveNote(kickId: string) {
    setSavingNote(kickId)
    const headers = await authHeaders()
    await fetch('/api/coach/note', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ kickId, note: notes[kickId] ?? '' }),
    })
    setSavingNote(null)
    setEditingNote(null)
  }

  if (loading) return <div className="app"><div className="loading-center"><div className="spinner" /></div></div>

  if (plan !== 'coach') {
    return (
      <div className="app">
        <div className="header"><div className="logo">Kick<span>Sensei</span></div></div>
        <div className="scroll-body">
          <div style={{ padding: '60px 24px', textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>🏈</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Coach Dashboard</div>
            <div style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 24, lineHeight: 1.6 }}>
              The Coach plan gives you a full athlete management dashboard — invite athletes, track their stats, and leave feedback on every kick.
            </div>
            <button className="btn-primary" onClick={() => router.push('/pricing')}>
              Upgrade to Coach
            </button>
          </div>
        </div>
        <Nav />
      </div>
    )
  }

  const badgeClass = (r: string) => r === 'Good' ? 'badge-good' : r === 'Fix this' ? 'badge-bad' : 'badge-warn'
  const overallBadge = (score: number) => score >= 80 ? 'badge-good' : score >= 65 ? 'badge-warn' : 'badge-bad'

  const isInactive = (a: Athlete) => {
    if (!a.lastKickAt) return a.kicksCount > 0
    return Date.now() - new Date(a.lastKickAt).getTime() > 7 * 24 * 60 * 60 * 1000
  }

  const sortedAthletes = [...athletes].sort((a, b) => {
    if (sortBy === 'ovr') return (b.ovr ?? 0) - (a.ovr ?? 0)
    if (sortBy === 'name') return (a.name || a.email).localeCompare(b.name || b.email)
    // recent: most recently active first, pending last
    if (!a.lastKickAt && !b.lastKickAt) return 0
    if (!a.lastKickAt) return 1
    if (!b.lastKickAt) return -1
    return new Date(b.lastKickAt).getTime() - new Date(a.lastKickAt).getTime()
  })

  // ── ATHLETE DETAIL VIEW ──
  if (view === 'detail' && selectedAthlete) {
    const athleteName = selectedAthlete.name || selectedAthlete.email.split('@')[0]
    const kicks = detail?.kicks ?? []
    const ovr = calcOVR(kicks)
    const tier = getTier(ovr)
    const initials = athleteName.slice(0, 2).toUpperCase()

    return (
      <div className="app">
        <div className="header">
          <button
            onClick={() => { setView('list'); setSelectedAthlete(null); setDetail(null); setExpandedKick(null); setEditingNote(null) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', fontSize: 14, display: 'flex', alignItems: 'center', gap: 4, padding: 0 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            Back
          </button>
          <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)', position: 'absolute', left: '50%', transform: 'translateX(-50%)' }}>
            {athleteName}
          </span>
        </div>
        <div className="scroll-body">
          {detailLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
          ) : (
            <>
              {/* Athlete OVR card */}
              <div className="ovr-banner" style={{ margin: '12px 16px', borderRadius: 14, padding: '16px 20px' }}>
                <div className="ovr-circle">
                  <span className="ovr-num">{ovr}</span>
                  <span className="ovr-label">OVR</span>
                </div>
                <div className="ovr-info">
                  <div className="ovr-name">{athleteName}</div>
                  <div className="ovr-pos">
                    {detail?.profile?.age ? `Age ${detail.profile.age} · ` : ''}
                    {kicks.length} kick{kicks.length !== 1 ? 's' : ''}
                  </div>
                  <span className="ovr-tier">{tier}</span>
                </div>
              </div>

              {/* Kicks list */}
              <div className="section-head">Kick history ({kicks.length})</div>
              {kicks.length === 0 && (
                <div style={{ padding: '30px 16px', textAlign: 'center', color: 'var(--muted)', fontSize: 14 }}>
                  This athlete hasn't logged any kicks yet.
                </div>
              )}
              {kicks.map(k => (
                <div className="kick-card" key={k.id}>
                  <div className="kick-card-header">
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{k.kick_type}</span>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>{new Date(k.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="kick-stats-row">
                    <div className="ks"><div className="ks-label">Distance</div><div className="ks-val">{k.distance} yd</div></div>
                    <div className="ks"><div className="ks-label">Technique</div><div className="ks-val">{k.score}/100</div></div>
                  </div>

                  {/* AI feedback */}
                  {expandedKick === k.id && k.analysis && (
                    <div style={{ padding: '0 14px 10px' }}>
                      {[['Approach', k.analysis.approach], ['Plant foot', k.analysis.plantFoot], ['Body through ball', k.analysis.hipRotation], ['Follow through', k.analysis.followThrough], ['Contact timing', k.analysis.contactTiming]].map(([label, data]: any) => (
                        <div key={label} style={{ marginBottom: 8 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                            <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
                            <span className={`badge ${badgeClass(data?.rating)}`}>{data?.rating}</span>
                          </div>
                          <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>{data?.feedback}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Coach note section */}
                  <div style={{ padding: '0 14px 14px' }}>
                    {editingNote === k.id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <textarea
                          value={notes[k.id] ?? ''}
                          onChange={e => setNotes(prev => ({ ...prev, [k.id]: e.target.value }))}
                          placeholder="Add coaching note for this athlete..."
                          rows={3}
                          style={{
                            width: '100%', borderRadius: 8, border: '1px solid var(--border)', padding: '8px 10px',
                            fontSize: 13, color: 'var(--text)', background: 'var(--bg)', resize: 'none',
                            fontFamily: 'inherit', boxSizing: 'border-box',
                          }}
                        />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            className="btn-primary"
                            style={{ flex: 1, padding: '8px 0', fontSize: 13 }}
                            onClick={() => saveNote(k.id)}
                            disabled={savingNote === k.id}
                          >
                            {savingNote === k.id ? 'Saving...' : 'Save note'}
                          </button>
                          <button
                            style={{ padding: '8px 14px', background: 'none', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13, color: 'var(--muted)', cursor: 'pointer' }}
                            onClick={() => setEditingNote(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : notes[k.id] ? (
                      <div
                        onClick={() => setEditingNote(k.id)}
                        style={{ background: 'var(--primary-light)', borderRadius: 8, padding: '8px 10px', cursor: 'pointer' }}
                      >
                        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--primary-dark)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Your note</div>
                        <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>{notes[k.id]}</div>
                        <div style={{ fontSize: 11, color: 'var(--primary)', marginTop: 4 }}>Tap to edit</div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setEditingNote(k.id)}
                        style={{ fontSize: 12, color: 'var(--primary)', background: 'none', border: '1px dashed var(--primary)', borderRadius: 8, padding: '7px 12px', cursor: 'pointer', width: '100%' }}
                      >
                        + Add coach note
                      </button>
                    )}
                  </div>

                  <div className="kick-footer">
                    <span className={`badge ${overallBadge(k.score)}`}>{k.score >= 80 ? 'Great kick' : k.score >= 65 ? 'Average' : 'Needs work'}</span>
                    {k.analysis && (
                      <button onClick={() => setExpandedKick(expandedKick === k.id ? null : k.id)} style={{ fontSize: 12, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer' }}>
                        {expandedKick === k.id ? 'Hide feedback' : 'View feedback'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <div style={{ height: 20 }} />
            </>
          )}
        </div>
        <Nav />
      </div>
    )
  }

  // ── ATHLETE LIST VIEW ──
  return (
    <div className="app">
      <div className="header">
        <div className="logo">Kick<span>Sensei</span></div>
        <div style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>Coach</div>
      </div>
      <div className="scroll-body">
        <div style={{ padding: '16px 16px 8px', fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
          Invite athlete
        </div>
        <div style={{ padding: '0 16px 16px', display: 'flex', gap: 8 }}>
          <input
            className="input"
            type="email"
            placeholder="Athlete email"
            value={inviteEmail}
            onChange={e => setInviteEmail(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && invite()}
            style={{ flex: 1, marginBottom: 0 }}
          />
          <button
            className="btn-primary"
            style={{ width: 'auto', padding: '0 16px', whiteSpace: 'nowrap' }}
            onClick={invite}
            disabled={inviting || !inviteEmail.trim()}
          >
            {inviting ? '...' : 'Invite'}
          </button>
        </div>
        {inviteMsg && (
          <div style={{ margin: '0 16px 12px', padding: '10px 14px', background: 'var(--primary-light)', borderRadius: 10, fontSize: 13, color: 'var(--primary-dark)' }}>
            {inviteMsg}
          </div>
        )}

        <div style={{ padding: '0 16px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
            Athletes ({athletes.length})
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['ovr', 'name', 'recent'] as const).map(s => (
              <button
                key={s}
                onClick={() => setSortBy(s)}
                style={{
                  fontSize: 11, fontWeight: 600, padding: '4px 8px', borderRadius: 6, border: 'none', cursor: 'pointer',
                  background: sortBy === s ? 'var(--primary)' : 'var(--surface-1)',
                  color: sortBy === s ? '#fff' : 'var(--muted)',
                }}
              >
                {s === 'ovr' ? 'OVR' : s === 'name' ? 'Name' : 'Recent'}
              </button>
            ))}
          </div>
        </div>

        {athletes.length === 0 && (
          <div style={{ padding: '30px 16px', textAlign: 'center', color: 'var(--muted)', fontSize: 14 }}>
            No athletes yet. Invite one above.
          </div>
        )}

        {sortedAthletes.map(a => {
          const displayName = a.name || a.email.split('@')[0]
          const initials = displayName.slice(0, 2).toUpperCase()
          const isPending = a.status === 'pending'
          const inactive = !isPending && isInactive(a)

          return (
            <div
              key={a.id}
              onClick={() => !isPending && loadAthleteDetail(a)}
              style={{
                margin: '0 16px 10px',
                border: '1px solid var(--border)',
                borderRadius: 14,
                background: 'var(--bg)',
                padding: '14px 16px',
                cursor: isPending ? 'default' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: '50%', background: isPending ? 'var(--surface)' : 'var(--primary-light)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden',
              }}>
                {a.avatar_url
                  ? <img src={a.avatar_url} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <span style={{ fontSize: 16, fontWeight: 700, color: isPending ? 'var(--muted)' : 'var(--primary-dark)' }}>{initials}</span>
                }
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</div>
                  {inactive && (
                    <span style={{ fontSize: 9, fontWeight: 700, color: '#b45309', background: '#fef3c7', borderRadius: 4, padding: '2px 5px', textTransform: 'uppercase', letterSpacing: 0.5, flexShrink: 0 }}>
                      Inactive
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                  {isPending ? 'Pending sign-up' : `${a.kicksCount} kick${a.kicksCount !== 1 ? 's' : ''} · Avg tech ${a.avgTechnique ?? '—'}`}
                </div>
              </div>
              {!isPending && (
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--primary)', lineHeight: 1 }}>{a.ovr}</div>
                  <div style={{ fontSize: 10, color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>OVR</div>
                </div>
              )}
              {!isPending && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              )}
              <button
                onClick={e => { e.stopPropagation(); removeAthlete(a.id) }}
                disabled={removingId === a.id}
                style={{ marginLeft: 4, padding: '4px 8px', background: 'none', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11, color: '#EF4444', cursor: 'pointer', flexShrink: 0, opacity: removingId === a.id ? 0.5 : 1 }}
              >
                {removingId === a.id ? '…' : 'Remove'}
              </button>
            </div>
          )
        })}
        <div style={{ height: 20 }} />
      </div>
      <Nav />
    </div>
  )
}
export const dynamic = 'force-dynamic'
