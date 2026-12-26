'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { KNOWLEDGE_QUESTIONS, missedQuestions, nextKnowledgeQuestion, refresherDue, refresherRound, type KnowledgeAnswer, type KnowledgeQuestion } from '@/lib/knowledgeQuestions'
import { showToast } from '@/lib/favorites'

function shuffled(n: number) {
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  return order
}

/**
 * Knowledge Check (home page): one question at a time. After an answer it shows the right
 * answer and the explanation, saves the answer, then offers the next question.
 * Missed questions rest before coming back; a monthly refresher is recommended; athletes can
 * review the questions they still need (rules in lib/knowledgeQuestions.ts).
 */
export default function KnowledgeCard({ sb, userId, answers, topFixKey, onAnswersChange }: {
  sb: any
  userId: string | null
  answers: KnowledgeAnswer[] | null
  topFixKey: string | null
  onAnswersChange: (fn: (prev: KnowledgeAnswer[]) => KnowledgeAnswer[]) => void
}) {
  const [question, setQuestion] = useState<KnowledgeQuestion | null>(null)
  const [order, setOrder] = useState<number[]>([0, 1, 2, 3])
  const [picked, setPicked] = useState<number | null>(null)
  const [started, setStarted] = useState(false)
  const [refresherStarted, setRefresherStarted] = useState(false)
  const [showReview, setShowReview] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  // "Not now" on the refresher reminder hides it on this device for 7 days.
  const snoozeKey = userId ? `ks-refresher-snooze-${userId}` : null
  const [snoozedUntil, setSnoozedUntil] = useState(0)
  useEffect(() => {
    if (!snoozeKey) return
    try { setSnoozedUntil(Number(localStorage.getItem(snoozeKey)) || 0) } catch {}
  }, [snoozeKey])

  const total = KNOWLEDGE_QUESTIONS.length
  const rightCount = useMemo(() => new Set((answers ?? []).filter(a => a.correct).map(a => a.question_id)).size, [answers])
  const round = useMemo(() => (answers ? refresherRound(answers) : null), [answers])
  const due = useMemo(() => !!answers && refresherDue(answers), [answers])
  const review = useMemo(() => (answers ? missedQuestions(answers) : { missed: [], untried: total }), [answers, total])
  const showReminder = due && !refresherStarted && Date.now() >= snoozedUntil
  const next = (skip?: string) => nextKnowledgeQuestion(answers ?? [], topFixKey, skip, { startRefresher: refresherStarted })

  function startRefresher() {
    setRefresherStarted(true)
    if (!question || picked !== null) show(nextKnowledgeQuestion(answers ?? [], topFixKey, question?.id, { startRefresher: true }))
  }
  function notNow() {
    const until = Date.now() + 7 * 86_400_000
    setSnoozedUntil(until)
    try { if (snoozeKey) localStorage.setItem(snoozeKey, String(until)) } catch {}
  }

  // Pick the first question once the saved answers have loaded.
  useEffect(() => {
    if (answers && !started) { show(nextKnowledgeQuestion(answers, topFixKey)); setStarted(true) }
  }, [answers, topFixKey]) // eslint-disable-line react-hooks/exhaustive-deps

  function show(q: KnowledgeQuestion | null) {
    setQuestion(q); setPicked(null); setOrder(shuffled(4))
  }

  async function answer(optionIndex: number) {
    if (!question || picked !== null || !userId) return
    setPicked(optionIndex)
    const correct = optionIndex === question.answer
    const entry: KnowledgeAnswer = { question_id: question.id, correct, answered_at: new Date().toISOString() }
    onAnswersChange(prev => [...prev, entry])
    const { error } = await sb.from('knowledge_answers').insert({ user_id: userId, question_id: question.id, correct }).select('id')
    if (error) {
      console.error('[knowledge] answer not saved:', error.message)
      onAnswersChange(prev => prev.filter(a => a !== entry))
      showToast("Couldn't save, try again")
    }
  }

  const card: React.CSSProperties = {
    background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)',
    border: 'var(--card-border)', borderRadius: 'var(--r-lg)', padding: '16px 16px 18px',
  }
  const header = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2 }}>Knowledge Check</span>
      <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
        {rightCount} of {total} correct{round && !round.complete ? ` · Refresher ${round.done.size} of ${total}` : ''}
      </span>
    </div>
  )

  if (!answers) return null

  const reminder = showReminder && (
    <div style={{ border: '1px solid var(--gold-border)', background: 'var(--gold-subtle)', borderRadius: 12, padding: '12px 13px', marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 1.5 }}>Recommended · Monthly refresher</div>
      <div style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.4, marginTop: 4 }}>Retake all {total} questions to keep your ProForm knowledge sharp.</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
        <button type="button" className="btn-ghost" onClick={startRefresher} style={{ width: 'auto', padding: '9px 16px', color: 'var(--gold)', borderColor: 'var(--gold-border)' }}>Start refresher</button>
        <button type="button" onClick={notNow} style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', fontSize: 13, cursor: 'pointer', padding: '0 6px', whiteSpace: 'nowrap' }}>Not now</button>
      </div>
    </div>
  )

  // "Retry this question" in the review list: show that question on the card, right here.
  function retry(q: KnowledgeQuestion) {
    show(q); setShowReview(false)
    setTimeout(() => rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const reviewBlock = review.missed.length > 0 && (
    <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
      <button type="button" onClick={() => setShowReview(v => !v)} aria-expanded={showReview}
        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 14, fontWeight: 600, color: 'var(--primary-alt)', fontFamily: 'var(--font-body)' }}>
        {showReview ? 'Hide missed questions' : `Review missed questions (${review.missed.length})`}
      </button>
      {showReview && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            Missed questions come back after a short wait so you can learn the answer, not just guess it.
          </div>
          {review.missed.map(m => (
            <div key={m.question.id} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px' }}>
              <div style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.35 }}>{m.question.question}</div>
              {m.inRefresher && <div style={{ fontSize: 12, marginTop: 4, color: 'var(--text-tertiary)' }}>Missed in this month's refresher</div>}
              {m.ready && question?.id === m.question.id && picked === null ? (
                <div style={{ fontSize: 12, marginTop: 6, color: 'var(--text-tertiary)' }}>Showing above</div>
              ) : m.ready ? (
                <button type="button" className="btn-ghost" onClick={() => retry(m.question)}
                  style={{ width: 'auto', marginTop: 8, padding: '7px 14px', fontSize: 13 }}>
                  Retry this question
                </button>
              ) : (
                <div style={{ fontSize: 12, marginTop: 6, color: 'var(--text-tertiary)' }}>{retryWait(m.questionsLeft)}</div>
              )}
            </div>
          ))}
          {review.untried > 0 && (
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{review.untried} question{review.untried === 1 ? '' : 's'} not tried yet.</div>
          )}
        </div>
      )}
    </div>
  )

  if (!question) {
    const allRight = rightCount >= total
    return (
      <div ref={rootRef} style={card}>
        {header}
        {reminder}
        {round?.complete ? (
          <>
            <div style={{ fontSize: 15, color: 'var(--text)', fontWeight: 600 }}>Refresher complete. See you next month.</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>Your ProForm knowledge is sharp on every question.</div>
          </>
        ) : allRight && !refresherStarted && !round ? (
          <>
            <div style={{ fontSize: 15, color: 'var(--text)', fontWeight: 600 }}>You've answered every question correctly.</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>Your Knowledge score is maxed out. Nice work.</div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 15, color: 'var(--text)', fontWeight: 600 }}>You're caught up for now.</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>Your missed questions come back tomorrow, or after more questions.</div>
          </>
        )}
        {reviewBlock}
      </div>
    )
  }

  const answered = picked !== null
  const gotIt = answered && picked === question.answer
  return (
    <div ref={rootRef} style={card}>
      {header}
      {reminder}
      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.35, marginBottom: 12 }}>{question.question}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {order.map(i => {
          const isRight = i === question.answer
          const isPicked = i === picked
          const tone = !answered ? null : isRight ? 'right' : isPicked ? 'wrong' : 'dim'
          return (
            <button key={i} type="button" onClick={() => answer(i)} disabled={answered}
              style={{
                textAlign: 'left', width: '100%', padding: '11px 13px', borderRadius: 12, fontSize: 14, lineHeight: 1.35,
                fontFamily: 'var(--font-body)', cursor: answered ? 'default' : 'pointer',
                background: tone === 'right' ? 'rgba(74,222,128,0.14)' : tone === 'wrong' ? 'rgba(248,113,113,0.14)' : 'var(--surface-2)',
                border: `1px solid ${tone === 'right' ? 'rgba(74,222,128,0.6)' : tone === 'wrong' ? 'rgba(248,113,113,0.6)' : 'var(--border-strong)'}`,
                color: tone === 'dim' ? 'var(--text-tertiary)' : 'var(--text)',
              }}>
              {options(question)[i]}{tone === 'right' ? '  ✓' : tone === 'wrong' ? '  ✗' : ''}
            </button>
          )
        })}
      </div>
      {answered && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: gotIt ? '#4ADE80' : '#F87171' }}>{gotIt ? 'Correct!' : 'Not quite.'}</div>
          {!gotIt && <div style={{ fontSize: 14, color: 'var(--text)', marginTop: 4 }}>The answer: {options(question)[question.answer]}</div>}
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45, marginTop: 6 }}>{question.explanation}</div>
          <button type="button" className="btn-ghost" style={{ marginTop: 12 }}
            onClick={() => show(next(question.id))}>
            Next question
          </button>
        </div>
      )}
      {reviewBlock}
    </div>
  )
}

const options = (q: KnowledgeQuestion) => q.options

/** When a resting missed question can be retried: the next day, or after more questions. */
function retryWait(questionsLeft: number): string {
  const now = new Date()
  const midnight = new Date(now); midnight.setHours(24, 0, 0, 0)
  const hours = Math.ceil((midnight.getTime() - now.getTime()) / 3_600_000)
  const when = hours <= 6 ? `Retry in ${hours} hour${hours === 1 ? '' : 's'}` : 'Retry available tomorrow'
  return `${when}, or after ${questionsLeft} more question${questionsLeft === 1 ? '' : 's'}`
}
