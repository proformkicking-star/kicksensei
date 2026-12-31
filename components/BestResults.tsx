'use client'
// "For best results" filming guide on the Analyze page. Text is Coach Mike's, word for word.
// Open by default; "Got it" folds it to one line, remembered on this device.
import { useEffect, useRef, useState, type ReactNode } from 'react'

const HIDE_KEY = 'pf-best-results-collapsed'
const OPEN_EVENT = 'pf-open-best-results'

type Tip = { text: string; picture?: { src: string; alt: string; portrait?: boolean }; star?: boolean }

const TIPS: Tip[] = [
  { text: "Film two videos: one from the side, one from behind. Each angle shows checkpoints the other can't." },
  { text: 'The camera never moves. Use a tripod, or set the phone on something solid. No following the kicker and no zooming, from either angle.' },
  { text: 'Turn the phone sideways (horizontal) for every video.' },
  { text: 'Film in slow motion. At normal speed, the foot can be just before the ball in one frame and the ball already gone in the next. Slow motion gives you the exact frames for each checkpoint.' },
  {
    text: 'Side angle: exactly 90° to the target line. Stand straight out from the ball, square to the kick. On a field, if the ball is teed up on a yard line, the camera sits on that same yard line, looking straight across at the ball.',
    picture: { src: '/filming/stance-side.jpg', alt: 'Coach Mike in the stance, filmed from the side' },
  },
  {
    text: 'Back angle: behind the kicker, on the approach line. Not behind the goalposts, but directly behind the kicker, so on video the kicker runs straight away from the camera. In the stance, the ball should be clearly visible, just outside the kicking leg (right side for a right-footed kicker, left side for a left-footed kicker). With a straight approach to a wide plant foot, the ball stays visible right next to the kicking leg the whole way. If the kicker steps in, the body hides the ball; if he steps out, a big gap opens between him and the ball.',
    picture: { src: '/filming/stance-back.jpg', alt: 'Coach Mike in the stance, filmed from behind', portrait: true },
  },
  {
    text: '⭐ Best of all: film the same kick from both angles at once. If you have two cameras, set one on the side (exactly 90° to the target line) and one directly behind you on the approach line. Both still, both horizontal, both in slow motion, recording the same kick at the same time. Submit those two videos together in one analysis. That gives the AI the best chance to nail every checkpoint.',
    star: true,
  },
]

/** Opens the guide on the Analyze form and scrolls to it (used by the "Filming tips" link). */
export function openBestResults() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

/** First sentence in bold, the rest as written. */
function TipText({ text }: { text: string }) {
  const cut = text.indexOf('. ')
  if (cut < 0) return <b style={{ color: 'var(--text)' }}>{text}</b>
  return <><b style={{ color: 'var(--text)' }}>{text.slice(0, cut + 1)}</b>{text.slice(cut + 1)}</>
}

function GuideBody({ footer }: { footer?: ReactNode }) {
  return (
    <>
      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5, marginBottom: 10 }}>📹 For best results</div>
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {TIPS.map((t, i) => (
          <li key={i} style={t.star
            ? { padding: '12px 14px', borderRadius: 12, border: '1.5px solid var(--gold)', background: 'rgba(212,160,23,0.12)' }
            : { display: 'flex', gap: 10 }}>
            {!t.star && <span style={{ flexShrink: 0, width: 22, height: 22, borderRadius: '50%', background: 'rgba(212,160,23,0.15)', color: 'var(--gold)', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.55 }}><TipText text={t.text} /></p>
              {t.picture && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.picture.src} alt={t.picture.alt} loading="lazy"
                  style={{ display: 'block', marginTop: 8, borderRadius: 10, border: '1px solid var(--border)', ...(t.picture.portrait ? { height: 200, width: 'auto' } : { width: '100%', maxWidth: 300, height: 'auto' }) }} />
              )}
            </div>
          </li>
        ))}
      </ol>
      {footer}
    </>
  )
}

const cardStyle = {
  borderRadius: 'var(--r-lg)', border: '2px solid var(--gold)', background: 'var(--card-bg)',
  backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', boxShadow: '0 0 20px rgba(212,160,23,0.15)',
} as const

const gotItStyle = {
  marginTop: 14, width: '100%', padding: 12, borderRadius: 12, border: 'none', background: 'var(--gold)', color: '#000',
  fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'var(--font-body)',
} as const

/** The guide card on the Analyze form. */
export default function BestResults() {
  const [open, setOpen] = useState(true)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try { if (localStorage.getItem(HIDE_KEY) === '1') setOpen(false) } catch {}
    const show = () => {
      setOpen(true)
      try { localStorage.removeItem(HIDE_KEY) } catch {}
      setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    }
    window.addEventListener(OPEN_EVENT, show)
    return () => window.removeEventListener(OPEN_EVENT, show)
  }, [])

  function collapse() {
    setOpen(false)
    try { localStorage.setItem(HIDE_KEY, '1') } catch {}
  }
  function expand() {
    setOpen(true)
    try { localStorage.removeItem(HIDE_KEY) } catch {}
  }

  return (
    <div ref={ref} style={{ margin: '12px 20px 0', scrollMarginTop: 80 }}>
      {open ? (
        <div style={{ ...cardStyle, padding: '16px 18px' }}>
          <GuideBody footer={<button type="button" onClick={collapse} style={gotItStyle}>Got it</button>} />
        </div>
      ) : (
        <button type="button" onClick={expand}
          style={{ ...cardStyle, width: '100%', padding: '12px 16px', textAlign: 'left', cursor: 'pointer', fontSize: 14, fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--font-body)' }}>
          📹 For best results: tap to see filming tips
        </button>
      )}
    </div>
  )
}

/** The same guide in a full-screen sheet, for the results page (keeps the result on screen). */
export function BestResultsSheet({ onClose }: { onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="For best results" onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ ...cardStyle, background: 'var(--bg)', width: '100%', maxWidth: 560, maxHeight: '88vh', overflowY: 'auto', padding: '18px 18px calc(18px + env(safe-area-inset-bottom))', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}>
        <GuideBody footer={<button type="button" onClick={onClose} style={gotItStyle}>Close</button>} />
      </div>
    </div>
  )
}
