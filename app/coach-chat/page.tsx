'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { HeroBackground } from '@/components/ui'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import AppShell from '@/components/AppShell'
import ChatSidebar, { type Conversation } from '@/components/ChatSidebar'
import { PAID_PLANS } from '@/lib/plans'
import { kickerStats, coachableGoal } from '@/lib/kicker'
import { savedTopFix } from '@/lib/breakdown'

type Message = { role: 'user' | 'assistant'; content: string }

const STARTERS = [
  'Give me a drill for approach mechanics',
  'What should I fix first in my form?',
  'Make me a weekly training plan',
  'What stretches should I do before kicking?',
  'Build me a recovery routine',
]

// Simple category detection from message content
function detectCategory(text: string): string {
  const t = text.toLowerCase()
  if (t.match(/hip|rotation|form|technique|plant|step|approach|stance|follow.through/)) return 'Technique'
  if (t.match(/drill|workout|plan|training|practice|session|reps|sets/)) return 'Workout'
  if (t.match(/mental|confidence|pressure|nervous|stress|focus|mindset/)) return 'Mindset'
  if (t.match(/nutrition|eat|protein|diet|fuel|hydrat|supplement/)) return 'Nutrition'
  return 'General'
}

export default function CoachChat() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [plan, setPlan] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [userContext, setUserContext] = useState<any>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)

  // Conversation / sidebar
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)

  const bottomRef = useRef<HTMLDivElement>(null)
  // Shown under the conversation when the coach can't answer.
  const [chatError, setChatError] = useState<string | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const sb = createClient()

  const isPro = PAID_PLANS.includes(plan || '')

  async function loadConversations(uid: string) {
    const { data } = await sb.from('conversations').select('*').eq('user_id', uid).eq('chat_type', 'coach').order('updated_at', { ascending: false })
    setConversations((data || []) as Conversation[])
    return data || []
  }

  async function loadMessages(convId: string) {
    const { data } = await sb.from('chat_messages').select('role, content').eq('conversation_id', convId).order('created_at', { ascending: true }).limit(200)
    // Messages saved before the rename still say KickSensei; show the current name.
    setMessages(((data || []) as Message[]).map(m => m.role === 'assistant' ? { ...m, content: m.content.replace(/KickSensei/g, 'ProForm AI Lab') } : m))
  }

  const createConversation = useCallback(async (uid: string, firstMessage?: string): Promise<string> => {
    const title = firstMessage ? detectCategory(firstMessage) + ' — ' + firstMessage.slice(0, 30) : 'New chat'
    const { data } = await sb.from('conversations').insert({ user_id: uid, chat_type: 'coach', title }).select().single()
    const newConv = data as Conversation
    setConversations(prev => [newConv, ...prev])
    setActiveConvId(newConv.id)
    return newConv.id
  }, [sb])

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const uid = data.session.user.id
      setUserId(uid)

      // Every kick (light columns) for the real OVR and total; the analyses of the latest few for weaknesses.
      const [{ data: prof }, { data: kicks }, { data: recentAnalyses }] = await Promise.all([
        sb.from('profiles').select('plan, name, goal_improve, goal_blocker, goal_outcome').eq('id', uid).maybeSingle(),
        sb.from('kicks').select('kick_type, score, created_at').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('kicks').select('analysis').eq('user_id', uid).order('created_at', { ascending: false }).limit(5),
      ])

      const userPlan = prof?.plan || 'free'
      setPlan(userPlan)

      if (kicks?.length) {
        const { ovr, analyzed: kickCount } = kickerStats(kicks)
        const typeCounts: Record<string, number> = {}
        kicks.forEach((k: any) => { typeCounts[k.kick_type] = (typeCounts[k.kick_type] || 0) + 1 })
        const topKickType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null
        const weakSet = new Set<string>()
        ;(recentAnalyses || []).forEach((k: any) => { if (k.analysis?.topFix && !(k.analysis.version >= 2 && !k.analysis.topFixKey)) { const t = savedTopFix(k.analysis).title; if (t) weakSet.add(t) } })
        setUserContext({
          name: prof?.name,
          goal_improve: coachableGoal(prof?.goal_improve),
          goal_blocker: prof?.goal_blocker,
          goal_outcome: prof?.goal_outcome,
          ovr,
          kickCount,
          topKickType,
          weaknesses: Array.from(weakSet).slice(0, 4),
          recentKicks: kicks.slice(0, 5).map((k: any) => ({ kick_type: k.kick_type, score: k.score })),
        })
      } else if (prof) {
        setUserContext({ name: prof.name, goal_improve: coachableGoal(prof.goal_improve), goal_blocker: prof.goal_blocker, goal_outcome: prof.goal_outcome })
      }

      if (PAID_PLANS.includes(userPlan)) {
        const convs = await loadConversations(uid)
        if (convs.length > 0) {
          const latest = convs[0] as Conversation
          setActiveConvId(latest.id)
          await loadMessages(latest.id)
        } else {
          // Create first conversation with greeting
          const convId = await createConversation(uid)
          const greet = buildGreeting(prof)
          if (greet) {
            const greeting: Message = { role: 'assistant', content: greet }
            setMessages([greeting])
            await sb.from('chat_messages').insert({ user_id: uid, conversation_id: convId, chat_type: 'coach', role: 'assistant', content: greet })
          }
        }
      }

      setLoading(false)
    })
  }, [])

  function buildGreeting(prof: any): string | null {
    if (!prof) return null
    const improve = coachableGoal(prof.goal_improve)?.toLowerCase()
    const blocker = prof.goal_blocker
    const outcome = prof.goal_outcome
    if (improve && blocker) {
      return `I've got your goals set. You want to work on ${improve}, and "${blocker.toLowerCase()}" has been holding you back. Let's build a workout plan around that. What do you want to tackle first?`
    }
    if (improve) {
      return `I've got your goals set. You're working on ${improve}. I can put together a personalized workout plan or walk you through specific drills. Where do you want to start?`
    }
    if (outcome) {
      return `Welcome. Your goal is to ${outcome.toLowerCase().replace(/\bmy\b/g, 'your')}. I can map out exactly what that takes and build you a training plan. Where do you want to start?`
    }
    return `Welcome to ProForm AI Lab. I'm your AI kicking coach. Ask me about technique, drills, or training.`
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  // A link like /coach-chat?q=Build%20me%20a%20recovery%20routine (from Athlete Lab) types the
  // question into the box. It is never sent automatically.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q')
    if (q) setInput(q.slice(0, 500))
  }, [])
  useEffect(() => {
    const el = inputRef.current
    if (!loading && el && input) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 120) + 'px' }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading])

  async function startNewConversation() {
    if (!userId) return
    const convId = await createConversation(userId)
    setMessages([])
    const greet = buildGreeting(userContext)
    if (greet) {
      const greeting: Message = { role: 'assistant', content: greet }
      setMessages([greeting])
      await sb.from('chat_messages').insert({ user_id: userId, conversation_id: convId, chat_type: 'coach', role: 'assistant', content: greet })
    }
  }

  async function selectConversation(convId: string) {
    setActiveConvId(convId)
    await loadMessages(convId)
  }

  async function renameConversation(convId: string, title: string) {
    await sb.from('conversations').update({ title }).eq('id', convId)
    setConversations(prev => prev.map(c => c.id === convId ? { ...c, title } : c))
  }

  async function send(text?: string) {
    const content = (text ?? input).trim()
    if (!content || sending || !userId) return
    setInput('')
    setChatError(null)

    let convId = activeConvId
    if (!convId) {
      convId = await createConversation(userId, content)
    }

    const userMsg: Message = { role: 'user', content }
    const next: Message[] = [...messages, userMsg]
    setMessages(next)
    setSending(true)

    await sb.from('chat_messages').insert({ user_id: userId, conversation_id: convId, chat_type: 'coach', role: 'user', content })

    // Update conversation title from first user message if untitled
    const conv = conversations.find(c => c.id === convId)
    if (conv && (conv.title === 'New chat' || !conv.title)) {
      const newTitle = detectCategory(content) + ' — ' + content.slice(0, 28)
      await renameConversation(convId, newTitle)
    }

    // Update conversation timestamp
    await sb.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', convId)

    try {
      const { data: { session: chatSession } } = await sb.auth.getSession()
      const res = await fetch('/api/coach-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(chatSession?.access_token ? { Authorization: `Bearer ${chatSession.access_token}` } : {}),
        },
        body: JSON.stringify({ messages: next, userContext }),
      })
      const data = await res.json()
      if (data.message) {
        setMessages(m => [...m, { role: 'assistant', content: data.message }])
        await sb.from('chat_messages').insert({ user_id: userId, conversation_id: convId, chat_type: 'coach', role: 'assistant', content: data.message })
      } else {
        setChatError('Coach is unavailable right now, please try again.')
      }
    } catch {
      setChatError('Coach is unavailable right now, please try again.')
    }
    setSending(false)
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  if (loading) {
    return (
      <div className="app">
        <AppShell plan={plan || 'free'} hideNav hideAnalyzeButton>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="spinner" style={{ width: 36, height: 36 }} />
          </div>
        </AppShell>
      </div>
    )
  }

  if (!isPro) {
    return (
      <div className="app">
        <AppShell plan={plan || 'free'} hideNav hideAnalyzeButton>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px 80px', gap: 20, textAlign: 'center' }}>
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(27,165,168,0.06)', border: '1px solid rgba(27,165,168,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1.05, marginBottom: 8 }}>AI Kicking Coach</div>
              <div style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6 }}>Get personalized coaching advice, drills, and training plans — available 24/7.</div>
            </div>
            <div style={{ width: '100%', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {['Personalized drill recommendations', 'Weekly training plans', 'Technique breakdowns', 'Warmup & stretch routines', 'Recovery & injury prevention'].map(f => (
                <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, color: 'var(--text)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  {f}
                </div>
              ))}
            </div>
            <button onClick={() => router.push('/pricing')} className="btn-primary" style={{ maxWidth: 320 }}>Upgrade to Pro</button>
          </div>
        </AppShell>
      </div>
    )
  }

  return (
    <div className="app" style={{ display: 'flex', flexDirection: 'column' }}>
      <HeroBackground />
      {/* Sidebar */}
      <ChatSidebar
        conversations={conversations}
        activeId={activeConvId}
        onSelect={selectConversation}
        onNew={startNewConversation}
        onRename={renameConversation}
        chatType="coach"
      />

      {/* Top bar */}
      <div className="top-bar" style={{ paddingLeft: 56 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="pf-icon-tile" style={{ width: 36, height: 36 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 900, color: 'var(--text)', lineHeight: 1 }}>AI Coach</div>
            <div style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' }}>ProForm AI Lab</div>
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => router.back()} aria-label="Close" style={{ color: 'var(--text-secondary)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>

      {/* ── CHAT ── */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 8px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {messages.length === 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '24px 0 8px' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(27,165,168,0.06)', border: '1px solid rgba(27,165,168,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, color: 'var(--text)', marginBottom: 6, lineHeight: 1.05 }}>Your AI Kicking Coach</div>
                  <div style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{userContext?.kickCount ? `I've reviewed your ${userContext.kickCount} kicks. Ask me anything.` : 'Ask me about technique, drills, or training.'}</div>
                </div>
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                  {STARTERS.map(s => (
                    <button key={s} onClick={() => send(s)} style={{ width: '100%', padding: '11px 14px', background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', fontSize: 15, color: 'var(--text)', cursor: 'pointer', textAlign: 'left', fontWeight: 500, fontFamily: 'var(--font-body)' }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', gap: 8 }}>
                {m.role === 'assistant' && (
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(27,165,168,0.06)', border: '1px solid rgba(27,165,168,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2 }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  </div>
                )}
                <div style={{
                  maxWidth: '78%', padding: '10px 14px',
                  borderRadius: m.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                  background: m.role === 'user' ? 'var(--primary-strong)' : 'var(--surface-1)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border-strong)',
                  fontSize: 16, lineHeight: 1.55, color: m.role === 'user' ? '#fff' : 'var(--text)',
                  whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                }}>
                  {m.content}
                </div>
              </div>
            ))}

            {sending && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', gap: 8 }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(27,165,168,0.06)', border: '1px solid rgba(27,165,168,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </div>
                <div style={{ padding: '12px 16px', background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: '18px 18px 18px 4px', display: 'flex', gap: 5, alignItems: 'center' }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--sage)', animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                  ))}
                </div>
              </div>
            )}
            {chatError && !sending && (
              <div role="alert" style={{ alignSelf: 'flex-start', fontSize: 14, color: '#F87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: 12, padding: '10px 14px' }}>
                {chatError}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="pf-chat-input" style={{ padding: '8px 12px 20px', borderTop: '1px solid var(--border)', background: 'var(--bg)' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', background: 'var(--surface-1)', border: '1px solid var(--border-strong)', borderRadius: 22, padding: '6px 6px 6px 14px' }}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px' }}
                onKeyDown={handleKey}
                placeholder="Ask your coach..."
                rows={1}
                style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 16, lineHeight: 1.5, resize: 'none', padding: '4px 0', fontFamily: 'var(--font-body)', maxHeight: 120 }}
              />
              <button
                onClick={() => send()}
                disabled={!input.trim() || sending}
                style={{ width: 38, height: 38, borderRadius: '50%', background: input.trim() && !sending ? 'var(--primary-strong)' : 'var(--surface-2)', border: 'none', cursor: input.trim() && !sending ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'background 0.15s' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
              </button>
            </div>
          </div>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-5px); opacity: 1; }
        }
      `}</style>
    </div>
  )
}

export const dynamic = 'force-dynamic'
