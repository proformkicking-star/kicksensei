'use client'
import { useEffect, useMemo, useState } from 'react'
import { KNOWLEDGE_QUESTIONS, nextKnowledgeQuestion, type KnowledgeAnswer, type KnowledgeQuestion } from '@/lib/knowledgeQuestions'
import { showToast } from '@/lib/favorites'

function shuffled(n: number) {
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  return order
}

/**
 * Knowledge Check (home page): one question at a time. After an answer it shows the right
 * answer and the explanation, saves the answer, then offers the next question.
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

  const total = KNOWLEDGE_QUESTIONS.length
  const rightCount = useMemo(() => new Set((answers ?? []).filter(a => a.correct).map(a => a.question_id)).size, [answers])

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
      <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{rightCount} of {total} correct</span>
    </div>
  )

  if (!answers) return null

  if (!question) {
    return (
      <div style={card}>
        {header}
        <div style={{ fontSize: 15, color: 'var(--text)', fontWeight: 600 }}>You've answered every question correctly.</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>Your Knowledge score is maxed out. Nice work.</div>
      </div>
    )
  }

  const answered = picked !== null
  const gotIt = answered && picked === question.answer
  return (
    <div style={card}>
      {header}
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
            onClick={() => show(nextKnowledgeQuestion(answers, topFixKey, question.id))}>
            Next question
          </button>
        </div>
      )}
    </div>
  )
}

const options = (q: KnowledgeQuestion) => q.options
