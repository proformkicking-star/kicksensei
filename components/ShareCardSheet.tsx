'use client'
// Preview + share for a Share Card. The image is made on the phone; "Share" opens the phone's
// share sheet (Instagram, TikTok, Messages, Save Image...). Where there's no share sheet (most
// computers) it saves the image instead. Name and photo are off until the athlete turns them on.
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { drawShareCard, loadImage, type ShareContent } from '@/lib/shareCard'

const FILE_NAMES: Record<ShareContent['type'], string> = { score: 'proform-rating', badge: 'proform-badge', thenNow: 'proform-then-vs-now' }

export function ShareButton({ onClick, label = 'Share', style }: { onClick: () => void; label?: string; style?: React.CSSProperties }) {
  return (
    <button type="button" onClick={e => { e.stopPropagation(); onClick() }}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 999, cursor: 'pointer',
        fontSize: 13, fontWeight: 700, fontFamily: 'var(--font-body)', color: 'var(--gold-bright)',
        background: 'rgba(212,160,23,0.1)', border: '1px solid var(--gold-border, rgba(212,160,23,0.4))', ...style }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" />
      </svg>
      {label}
    </button>
  )
}

export default function ShareCardSheet({ content, onClose }: { content: ShareContent; onClose: () => void }) {
  const [profile, setProfile] = useState<{ name: string | null; photo: HTMLImageElement | null; photoUrl: string | null } | null>(null)
  const [showName, setShowName] = useState(false)
  const [showPhoto, setShowPhoto] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [canShareFiles, setCanShareFiles] = useState(false)
  const renderId = useRef(0)
  // Redraw only when the content itself changes (not when the page re-renders).
  const contentKey = JSON.stringify(content)

  // The athlete's own name and photo (only used if they switch them on).
  useEffect(() => {
    const sb = createClient()
    sb.auth.getSession().then(async ({ data }) => {
      const uid = data.session?.user.id
      if (!uid) { setProfile({ name: null, photo: null, photoUrl: null }); return }
      const { data: p } = await sb.from('profiles').select('name, avatar_url').eq('id', uid).maybeSingle()
      const photo = p?.avatar_url ? await loadImage(p.avatar_url, true) : null
      setProfile({ name: p?.name?.trim() || null, photo, photoUrl: p?.avatar_url ?? null })
    })
  }, [])

  // Draw the image again whenever a switch changes. The file is ready before "Share" is tapped,
  // because iPhone only opens the share sheet straight from a tap.
  useEffect(() => {
    if (!profile) return
    const id = ++renderId.current
    setFile(null)
    drawShareCard(content, { name: showName ? profile.name : null, photo: showPhoto ? profile.photo : null }).then(canvas => {
      if (id !== renderId.current) return
      setPreview(canvas.toDataURL('image/png'))
      canvas.toBlob(blob => {
        if (!blob || id !== renderId.current) return
        const f = new File([blob], `${FILE_NAMES[content.type]}.png`, { type: 'image/png' })
        setFile(f)
        try { setCanShareFiles(!!navigator.canShare?.({ files: [f] })) } catch { setCanShareFiles(false) }
      }, 'image/png')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, showName, showPhoto, contentKey])

  const share = () => {
    if (!file) return
    setMessage(null)
    if (canShareFiles) {
      navigator.share({ files: [file] }).catch(err => {
        if (err?.name !== 'AbortError') setMessage("Couldn't open sharing. Try Save image instead.")
      })
      return
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url; a.download = file.name
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    setMessage('Image saved.')
  }

  const toggle = (label: string, on: boolean, set: (v: boolean) => void, disabled: boolean, note?: string) => (
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 0', opacity: disabled ? 0.45 : 1, cursor: disabled ? 'default' : 'pointer' }}>
      <span>
        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{label}</span>
        {note && <span style={{ display: 'block', fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{note}</span>}
      </span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={e => set(e.target.checked)}
        style={{ width: 22, height: 22, accentColor: 'var(--primary)', cursor: disabled ? 'default' : 'pointer' }} />
    </label>
  )

  return (
    <div role="dialog" aria-modal="true" aria-label="Share image" onClick={e => { e.stopPropagation(); onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 1300, background: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 430, maxHeight: '100dvh', overflowY: 'auto', background: '#0F1418', borderTop: '1px solid var(--border-strong)', borderRadius: '22px 22px 0 0',
          padding: '16px 20px calc(20px + env(safe-area-inset-bottom, 0px))', cursor: 'default' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: 2.5 }}>Share image</div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: 4 }}>Close</button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          {preview
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={preview} alt="Preview of the image you'll share" style={{ height: 'min(46vh, 420px)', aspectRatio: '9 / 16', borderRadius: 14, border: '1px solid var(--border)', display: 'block' }} />
            : <div className="skeleton" style={{ height: 'min(46vh, 420px)', aspectRatio: '9 / 16', borderRadius: 14 }} />}
        </div>
        {content.type === 'thenNow' && (
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 4 }}>This image includes two frames from your kick videos.</div>
        )}
        <div style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', marginBottom: 14 }}>
          {toggle('Show my name', showName, setShowName, !profile?.name, profile && !profile.name ? 'Add your name in Settings first' : undefined)}
          {toggle('Show my photo', showPhoto, setShowPhoto, !profile?.photo, profile && !profile.photo ? (profile.photoUrl ? "Your photo couldn't be loaded" : 'Add a profile photo first') : undefined)}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5, marginBottom: 14 }}>
          Nothing else about you is shown: no age, state, school or contact details.
        </div>
        <button type="button" className="btn-primary" onClick={share} disabled={!file}>
          {!file ? 'Preparing…' : canShareFiles ? 'Share' : 'Save image'}
        </button>
        {message && <div role="status" style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center', marginTop: 10 }}>{message}</div>}
      </div>
    </div>
  )
}
