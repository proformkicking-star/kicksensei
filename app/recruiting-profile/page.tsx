'use client'
// The athlete's Recruiting Profile: the one public link for college coaches (/r/[id]), the
// highlight videos on it (up to 3, main one first) and which details coaches see.
// The old Weekly Reel builder was replaced on 2026-12-26; saved reels are left untouched.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import { Card, SectionHeading } from '@/components/ui'
import { PAID_PLANS } from '@/lib/plans'
import { showToast } from '@/lib/favorites'
import AngleVideo from '@/components/AngleVideo'
import FadedVideo, { PREVIEW_OPACITY, FROSTED_BACKING } from '@/components/FadedVideo'
import {
  MAX_RECRUITING_VIDEOS, recruitingVideos, applyRecruitingOrder, cameraAngle,
  cleanHudl, cleanXHandle, shows, parseShow, resultLabel, resultsSummary, isExcluded, showsImprovement, type RecruitingField, type RecruitingShow,
} from '@/lib/recruiting'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const INPUT: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface-2)', color: 'var(--text)', fontSize: 15, fontFamily: 'inherit', boxSizing: 'border-box' }
const SMALL_BTN: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 8, color: 'var(--text)', fontSize: 13, fontWeight: 700, padding: '6px 10px', cursor: 'pointer', fontFamily: 'inherit' }

function Section({ title, line, children }: { title: string; line: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 28 }}>
      <SectionHeading style={{ marginBottom: 2 }}>{title}</SectionHeading>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.45 }}>{line}</p>
      {children}
    </section>
  )
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: on ? 'var(--primary-alt)' : 'var(--text-tertiary)', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', flexShrink: 0 }}>
      {on ? 'Shown to coaches' : 'Hidden from coaches'}
      <span style={{ width: 38, height: 22, borderRadius: 11, background: on ? 'var(--primary)' : 'var(--surface-3)', position: 'relative', transition: 'background 0.2s' }}>
        <span style={{ position: 'absolute', top: 2, left: on ? 18 : 2, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
      </span>
    </button>
  )
}

type Form = { grad_year: string; school: string; state: string; height_ft: string; height_in: string; weight_lb: string; contact_email: string; contact_phone: string; hudl_url: string; x_handle: string }

export default function RecruitingProfile() {
  const router = useRouter()
  const sb = createClient()
  const [userId, setUserId] = useState<string | null>(null)
  const [plan, setPlan] = useState<string | null>(null)
  const [profile, setProfile] = useState<any>(null)
  const [kicks, setKicks] = useState<any[]>([])
  const [copied, setCopied] = useState(false)
  const [form, setForm] = useState<Form>({ grad_year: '', school: '', state: '', height_ft: '', height_in: '', weight_lb: '', contact_email: '', contact_phone: '', hudl_url: '', x_handle: '' })
  const [show, setShow] = useState<RecruitingShow>({})
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  /** Video picker filter: every kick with video, or only ones with a made/missed or distance. */
  const [pickerFilter, setPickerFilter] = useState<'all' | 'results'>('all')
  /** Which chosen video is in the player (null = the main one). */
  const [playingId, setPlayingId] = useState<string | null>(null)
  /** The form as last saved, to tell when there are unsaved changes. */
  const [savedForm, setSavedForm] = useState<Form | null>(null)

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)
      const [{ data: prof }, { data: ks }] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
        // '*' so the page works before and after exclude_from_recruiting is added.
        sb.from('kicks').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      ])
      if (!prof) { router.push('/onboarding'); return }
      setPlan(prof.plan || 'free')
      setProfile(prof)
      setKicks(ks || [])
      const h = typeof prof.height_in === 'number' ? prof.height_in : null
      const loaded: Form = {
        grad_year: prof.grad_year ? String(prof.grad_year) : '', school: prof.school || '', state: prof.state || '',
        height_ft: h ? String(Math.floor(h / 12)) : '', height_in: h ? String(h % 12) : '', weight_lb: prof.weight_lb ? String(prof.weight_lb) : '',
        contact_email: prof.contact_email || '', contact_phone: prof.contact_phone || '', hudl_url: prof.hudl_url || '', x_handle: prof.x_handle || '',
      }
      setForm(loaded)
      setSavedForm(loaded)
      setShow(parseShow(prof.recruiting_show))
    })
  }, [])

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }))
  const dirty = !!savedForm && JSON.stringify(form) !== JSON.stringify(savedForm)

  // A switch saves straight away (only which details are shown; typed values need Save Details).
  const toggle = (k: RecruitingField | 'improvement') => async (v: boolean) => {
    if (!userId) return
    const prev = show
    const next = { ...show, [k]: v }
    setShow(next)
    const { data, error } = await sb.from('profiles').update({ recruiting_show: next }).eq('id', userId).select('id')
    if (error || !Array.isArray(data) || data.length !== 1) {
      console.error('[recruiting-profile] switch save failed:', error?.message)
      setShow(prev)
      setFormError("Couldn't save that switch. Check your connection and try again.")
      return
    }
    setFormError(null)
    setProfile((p: any) => ({ ...p, recruiting_show: next }))
  }

  /** Saves the typed details. true when saved (or nothing needed saving). */
  async function saveDetails(): Promise<boolean> {
    if (!userId || saving) return false
    setFormError(null)
    const num = (s: string) => (s.trim() === '' ? null : Number(s))
    const grad = num(form.grad_year), ft = num(form.height_ft), inch = num(form.height_in), wt = num(form.weight_lb)
    const year = new Date().getFullYear()
    if (grad !== null && (!Number.isInteger(grad) || grad < year - 6 || grad > year + 8)) { setFormError('Enter a grad year like 2028.'); return false }
    if ((ft !== null || inch !== null) && (ft === null || ft < 4 || ft > 7 || (inch ?? 0) < 0 || (inch ?? 0) > 11)) { setFormError('Enter height in feet (4–7) and inches (0–11).'); return false }
    if (wt !== null && (!Number.isInteger(wt) || wt < 80 || wt > 400)) { setFormError('Enter weight in pounds, like 175.'); return false }
    const email = form.contact_email.trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFormError('That email address doesn\'t look right.'); return false }
    const hudl = form.hudl_url.trim()
    if (hudl && !cleanHudl(hudl)) { setFormError('The Hudl link must start with https://www.hudl.com/'); return false }
    const x = form.x_handle.trim()
    if (x && !cleanXHandle(x)) { setFormError('Enter your X handle, like @yourname.'); return false }
    setSaving(true)
    const update = {
      grad_year: grad, school: form.school.trim() || null, state: form.state.trim() || null,
      height_in: ft !== null ? ft * 12 + (inch ?? 0) : null, weight_lb: wt,
      contact_email: email || null, contact_phone: form.contact_phone.trim() || null,
      hudl_url: hudl ? cleanHudl(hudl) : null, x_handle: x ? cleanXHandle(x) : null,
      recruiting_show: show,
    }
    const { data, error } = await sb.from('profiles').update(update).eq('id', userId).select('id')
    setSaving(false)
    if (error || !Array.isArray(data) || data.length !== 1) {
      console.error('[recruiting-profile] save failed:', error?.message)
      setFormError("Couldn't save. Check your connection and try again.")
      return false
    }
    setProfile((p: any) => ({ ...p, ...update }))
    setSavedForm(form)
    showToast('Saved')
    return true
  }

  /** "See what coaches see": saves any unsaved typing first, then opens the coach page. */
  async function seeAsCoach() {
    if (!userId) return
    if (dirty && !(await saveDetails())) {
      document.getElementById('details-for-coaches')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    router.push(`/r/${userId}?preview=1`)
  }

  async function copyLink() {
    if (!userId) return
    try { await navigator.clipboard.writeText(`${window.location.origin}/r/${userId}`); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch {}
  }

  if (!plan) {
    return <div className="app"><AppShell plan="free"><div className="loading-center"><div className="spinner" /></div></AppShell></div>
  }

  if (!PAID_PLANS.includes(plan)) {
    return (
      <div className="app">
        <AppShell plan={plan}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px 80px', gap: 24, textAlign: 'center' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 8 }}>Recruiting Profile</div>
              <div style={{ fontSize: 14, color: 'var(--sage)', lineHeight: 1.65 }}>One shareable page for college coaches, with your highlight videos and ProForm scores. Available on the Pro plan.</div>
            </div>
            <Card style={{ width: '100%', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left' }}>
              {['Shareable recruiting page for coaches', 'Up to 3 highlight videos', 'ProForm scores and rate of improvement', 'You choose which details coaches see'].map(f => (
                <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, color: 'var(--text)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  {f}
                </div>
              ))}
            </Card>
            <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ maxWidth: 320 }}>Upgrade to Pro</button>
          </div>
        </AppShell>
      </div>
    )
  }

  const isPublic = profile?.is_public === true
  const chosen = recruitingVideos(kicks)
  const chosenIds = chosen.map(k => k.id)
  const allCandidates = kicks.filter(k => k.video_url && !isExcluded(k) && !chosenIds.includes(k.id))
  const candidates = pickerFilter === 'results' ? allCandidates.filter(k => resultLabel(k.result, k.distance)) : allCandidates
  const reorder = (ids: string[]) => applyRecruitingOrder(sb, userId, kicks, ids, setKicks)
  const move = (i: number, d: -1 | 1) => { const ids = [...chosenIds]; [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; reorder(ids) }

  // What the coach page shows right now (saved values only), in page order.
  const saved = (k: RecruitingField): boolean => {
    const p = profile ?? {}
    const has: Record<RecruitingField, unknown> = {
      photo: p.avatar_url, grad_year: p.grad_year, school: p.school, state: p.state, height: p.height_in, weight: p.weight_lb,
      kicking_foot: p.kicking_foot, contact_email: p.contact_email, contact_phone: p.contact_phone, hudl: cleanHudl(p.hudl_url), x: cleanXHandle(p.x_handle),
    }
    return shows(show, k) && !!has[k]
  }
  const LABELS: Record<RecruitingField, string> = { photo: 'Photo', grad_year: 'Grad year', school: 'School', state: 'State', height: 'Height', weight: 'Weight', kicking_foot: 'Kicking foot', contact_email: 'Contact email', contact_phone: 'Contact phone', hudl: 'Hudl link', x: 'X (Twitter)' }
  const coachSees = ['Name', 'Position', ...(Object.keys(LABELS) as RecruitingField[]).filter(saved).map(k => LABELS[k])]
  const onButEmpty = (Object.keys(LABELS) as RecruitingField[]).filter(k => shows(show, k) && !saved(k)).map(k => LABELS[k])

  const field = (label: string, key: keyof Form, opts: { showKey?: RecruitingField; type?: string; placeholder?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'] } = {}) => (
    <div style={{ padding: '12px 0', borderTop: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
        <label htmlFor={`rf-${key}`} style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{label}</label>
        {opts.showKey && <Switch on={shows(show, opts.showKey)} onChange={toggle(opts.showKey)} label={`Show ${label} to coaches`} />}
      </div>
      <input id={`rf-${key}`} value={form[key]} onChange={set(key)} type={opts.type ?? 'text'} placeholder={opts.placeholder} inputMode={opts.inputMode} style={INPUT} />
    </div>
  )
  const toggleOnly = (label: string, key: RecruitingField, value: React.ReactNode) => (
    <div style={{ padding: '12px 0', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{label}</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{value}</div>
      </div>
      <Switch on={shows(show, key)} onChange={toggle(key)} label={`Show ${label} to coaches`} />
    </div>
  )

  return (
    <div className="app">
      <AppShell plan={plan}>
        <div className="scroll-body" style={{ padding: '24px 20px 40px' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05 }}>Recruiting Profile</div>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 22 }}>One link for college coaches: your highlight videos, ProForm scores and the details you choose to show.</p>

          {/* Link */}
          <Section title="Your recruiting link" line={isPublic ? 'Anyone with this link can see your recruiting page.' : 'Your link is off, so coaches can\'t open it.'}>
            <Card style={{ padding: 16 }}>
              {isPublic ? (
                <>
                  {/* Same size, side by side when they fit, else stacked at full width (styles: .pf-link-btns). */}
                  <div className="pf-link-btns">
                    <div className="pf-link-btns-row">
                      <button onClick={copyLink} className="btn-primary pf-link-btn" aria-live="polite">{copied ? 'Link copied!' : 'Copy link'}</button>
                      <button onClick={seeAsCoach} className="pf-link-btn" style={SMALL_BTN}>See what coaches see</button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.5, marginBottom: 12 }}>Turn on <strong>Public recruiting profile</strong> in Profile → Privacy to share your page.</div>
                  <button onClick={() => router.push('/profile')} className="btn-primary" style={{ fontSize: 14 }}>Go to Profile</button>
                </>
              )}
            </Card>
          </Section>

          {/* Videos */}
          <Section title="Highlight videos" line={`Up to ${MAX_RECRUITING_VIDEOS} kicks with video. The main one plays first. Only these videos are ever shown to coaches.`}>
            {chosen.length > 0 && (() => {
              const k = chosen.find(c => c.id === playingId) ?? chosen[0]
              return (
                <div style={{ marginBottom: 12 }}>
                  <AngleVideo key={k.id}
                    clips={[{ src: k.video_url, view: k.video_url_2 ? k.video_view ?? null : null, poster: k.thumbnail_url }, k.video_url_2 ? { src: k.video_url_2, view: k.video_2_view ?? null } : null]}
                    renderVideo={(c, switched, attached) => (
                      <FadedVideo key={c.src} src={c.src} poster={c.poster} autoPlay={switched} style={attached ? { borderRadius: 0 } : undefined} label={`Play ${k.kick_type} video, ${c.view} view`} />
                    )} />
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
                    {k.id === chosen[0].id ? 'Main video' : `Video ${chosen.findIndex(c => c.id === k.id) + 1}`} · this is how coaches see it before they tap play
                  </div>
                </div>
              )
            })()}
            {chosen.length > 0 ? (
              <Card style={{ padding: '4px 16px', marginBottom: 12 }}>
                {chosen.map((k, i) => (
                  <div key={k.id} style={{ padding: '12px 0', borderTop: i ? '1px solid var(--border)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <button type="button" onClick={() => setPlayingId(k.id)} aria-label={`Show ${k.kick_type} video in the player`}
                        style={{ position: 'relative', width: 72, height: 44, borderRadius: 8, flexShrink: 0, overflow: 'hidden', padding: 0, cursor: 'pointer', ...FROSTED_BACKING,
                          border: `1px solid ${(playingId ?? chosen[0].id) === k.id ? 'var(--primary-border)' : 'var(--border)'}` }}>
                        {k.thumbnail_url
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={k.thumbnail_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: PREVIEW_OPACITY }} />
                          : <span style={{ position: 'absolute', inset: 0, background: 'var(--surface-2)' }} />}
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff" aria-hidden="true" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-45%, -50%)' }}><polygon points="6 4 20 12 6 20 6 4" /></svg>
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>
                          {k.kick_type}{i === 0 && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 800, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 1.5 }}>Main</span>}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{[typeof k.score === 'number' && `Form ${k.score}`, fmtDate(k.created_at), cameraAngle(k.analysis)].filter(Boolean).join(' · ')}</div>
                        {resultLabel(k.result, k.distance) && <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 2 }}>{resultLabel(k.result, k.distance)} <span style={{ color: 'var(--text-tertiary)' }}>· self-reported</span></div>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                      {i > 0 && <button style={SMALL_BTN} onClick={() => reorder([k.id, ...chosenIds.filter(id => id !== k.id)])}>Make main</button>}
                      {i > 0 && <button style={SMALL_BTN} aria-label="Move up" onClick={() => move(i, -1)}>↑ Up</button>}
                      {i < chosen.length - 1 && <button style={SMALL_BTN} aria-label="Move down" onClick={() => move(i, 1)}>↓ Down</button>}
                      <button style={{ ...SMALL_BTN, color: '#F87171' }} onClick={() => reorder(chosenIds.filter(id => id !== k.id))}>Remove</button>
                    </div>
                  </div>
                ))}
              </Card>
            ) : (
              <Card style={{ padding: 16, fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>No highlight videos yet. Add one below, or tap Recruiting + next to the star when you open a kick.</Card>
            )}
            {chosen.length < MAX_RECRUITING_VIDEOS && (
              allCandidates.length ? (
                <Card style={{ padding: '4px 16px' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2, padding: '12px 0 4px' }}>Add a video</div>
                  <div style={{ display: 'flex', gap: 6, padding: '4px 0 10px' }}>
                    {([['all', 'All'], ['results', 'With results']] as const).map(([v, label]) => {
                      const on = pickerFilter === v
                      return (
                        <button key={v} type="button" aria-pressed={on} onClick={() => setPickerFilter(v)}
                          style={{ padding: '5px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1px solid ${on ? 'var(--primary-border)' : 'var(--border-strong)'}`, background: on ? 'var(--primary-subtle)' : 'transparent', color: on ? 'var(--primary-alt)' : 'var(--text-secondary)' }}>
                          {label}
                        </button>
                      )
                    })}
                  </div>
                  {!candidates.length && <div style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '10px 0 14px', borderTop: '1px solid var(--border)' }}>No kicks with results yet. Add made/missed or distance to a kick in My Kicks.</div>}
                  {(showAll ? candidates : candidates.slice(0, 6)).map(k => (
                    <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                      {k.thumbnail_url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={k.thumbnail_url} alt="" style={{ width: 60, height: 38, objectFit: 'cover', borderRadius: 6, flexShrink: 0, background: '#000' }} />
                        : <div style={{ width: 60, height: 38, borderRadius: 6, background: 'var(--surface-2)', flexShrink: 0 }} />}
                      <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{k.kick_type}</div>
                        {[typeof k.score === 'number' && `Form ${k.score}`, fmtDate(k.created_at)].filter(Boolean).join(' · ')}
                        {resultLabel(k.result, k.distance) && <div style={{ color: 'var(--text)', marginTop: 2 }}>{resultLabel(k.result, k.distance)}</div>}
                      </div>
                      <button style={SMALL_BTN} onClick={() => reorder([...chosenIds, k.id])}>Add</button>
                    </div>
                  ))}
                  {candidates.length > 6 && !showAll && (
                    <button onClick={() => setShowAll(true)} style={{ ...SMALL_BTN, width: '100%', margin: '4px 0 12px' }}>Show all {candidates.length} kicks with video</button>
                  )}
                </Card>
              ) : (
                <Card style={{ padding: 16, fontSize: 14, color: 'var(--text-secondary)' }}>Analyze a kick with video to add it here.</Card>
              )
            )}
          </Section>

          {/* Self-reported kick results (display only, never part of any score) */}
          <Section title="Kick results" line="Self-reported by the athlete. Coaches see these on your recruiting page.">
            <Card style={{ padding: 16 }}>
              {resultsSummary(kicks) && <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>{resultsSummary(kicks)}</div>}
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Tip: Add made/missed and distance to your kicks in <a href="/kicks" style={{ color: 'var(--primary-alt)', fontWeight: 700 }}>My Kicks</a>. They show here for coaches.
              </div>
            </Card>
          </Section>

          {/* Details */}
          <div id="details-for-coaches" style={{ scrollMarginTop: 80 }} />
          <Section title="Details for coaches" line="Everything starts hidden from coaches. Flip a detail's switch to Shown to coaches: switches save straight away. Typed details save when you tap Save Details.">
            <Card style={{ padding: '14px 16px', marginBottom: 10, border: '1px solid var(--primary-border)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-alt)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 6 }}>Coaches will see</div>
              <div style={{ fontSize: 15, color: 'var(--text)', lineHeight: 1.5 }}>{coachSees.join(' · ')}</div>
              {onButEmpty.length > 0 && (
                <div style={{ fontSize: 13, color: 'var(--gold)', marginTop: 6, lineHeight: 1.45 }}>
                  Switched on but not saved yet{dirty ? '' : ' or empty'}: {onButEmpty.join(', ')}.{dirty ? ' Tap Save Details.' : ''}
                </div>
              )}
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>Plus your highlight videos and ProForm scores.</div>
            </Card>
            <Card style={{ padding: '4px 16px 16px' }}>
              <div style={{ fontSize: 13, color: 'var(--gold)', lineHeight: 1.5, padding: '12px 0' }}>Under 18? Ask a parent before showing your contact info, school or photo.</div>
              <div style={{ padding: '12px 0', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Show rate of improvement to coaches</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>Your Technique score over time. It appears once you have 5 kicks spread over at least 2 weeks.</div>
                </div>
                <Switch on={showsImprovement(show)} onChange={toggle('improvement')} label="Show rate of improvement to coaches" />
              </div>
              {toggleOnly('Photo', 'photo', profile?.avatar_url ? 'Your profile photo' : 'Add a photo in Profile first')}
              {field('Grad year', 'grad_year', { showKey: 'grad_year', placeholder: '2028', inputMode: 'numeric' })}
              {field('School', 'school', { showKey: 'school', placeholder: 'High school' })}
              {field('State', 'state', { showKey: 'state', placeholder: 'Texas' })}
              <div style={{ padding: '12px 0', borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Height</span>
                  <Switch on={shows(show, 'height')} onChange={toggle('height')} label="Show height to coaches" />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input aria-label="Height, feet" value={form.height_ft} onChange={set('height_ft')} placeholder="ft" inputMode="numeric" style={INPUT} />
                  <input aria-label="Height, inches" value={form.height_in} onChange={set('height_in')} placeholder="in" inputMode="numeric" style={INPUT} />
                </div>
              </div>
              {field('Weight (lb)', 'weight_lb', { showKey: 'weight', placeholder: '175', inputMode: 'numeric' })}
              {toggleOnly('Kicking foot', 'kicking_foot', profile?.kicking_foot === 'left' ? 'Left-footed' : profile?.kicking_foot === 'right' ? 'Right-footed' : 'Set it in Profile first')}
              {field('Contact email', 'contact_email', { showKey: 'contact_email', type: 'email', placeholder: 'name@example.com' })}
              {field('Contact phone', 'contact_phone', { showKey: 'contact_phone', type: 'tel', placeholder: '(555) 555-5555' })}
              {field('Hudl link', 'hudl_url', { showKey: 'hudl', type: 'url', placeholder: 'https://www.hudl.com/profile/...' })}
              {field('X (Twitter)', 'x_handle', { showKey: 'x', placeholder: '@yourname' })}
              {formError && <div role="alert" style={{ fontSize: 13, color: '#F87171', margin: '4px 0 10px' }}>{formError}</div>}
              {dirty && !formError && <div style={{ fontSize: 13, color: 'var(--gold)', margin: '4px 0 6px' }}>You have unsaved changes.</div>}
              <button onClick={saveDetails} disabled={saving} className="btn-primary" style={{ marginTop: 8 }}>{saving ? 'Saving...' : 'Save Details'}</button>
            </Card>
          </Section>
        </div>
      </AppShell>
    </div>
  )
}

export const dynamic = 'force-dynamic'
