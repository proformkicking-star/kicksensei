'use client'
import { useState } from 'react'

export interface Conversation {
  id: string
  title: string | null
  created_at: string
  updated_at: string
  chat_type: 'coach' | 'recruiting'
}

interface Props {
  conversations: Conversation[]
  activeId: string | null
  onSelect: (id: string) => void
  onNew: () => void
  onRename?: (id: string, title: string) => void
  chatType: 'coach' | 'recruiting'
}

function groupByDate(convs: Conversation[]): { label: string; items: Conversation[] }[] {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getTime() - 86400000)
  const weekAgo = new Date(today.getTime() - 7 * 86400000)

  const groups: Record<string, Conversation[]> = {
    Today: [],
    Yesterday: [],
    'This week': [],
    Older: [],
  }

  for (const c of convs) {
    const d = new Date(c.updated_at)
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    if (day.getTime() === today.getTime()) groups['Today'].push(c)
    else if (day.getTime() === yesterday.getTime()) groups['Yesterday'].push(c)
    else if (day >= weekAgo) groups['This week'].push(c)
    else groups['Older'].push(c)
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }))
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n) + '…' : s
}

export default function ChatSidebar({ conversations, activeId, onSelect, onNew, onRename, chatType }: Props) {
  const [open, setOpen] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameVal, setRenameVal] = useState('')

  const groups = groupByDate(conversations)

  function startRename(conv: Conversation) {
    setRenaming(conv.id)
    setRenameVal(conv.title || '')
  }

  function submitRename(id: string) {
    if (onRename && renameVal.trim()) onRename(id, renameVal.trim())
    setRenaming(null)
  }

  const accentColor = chatType === 'coach' ? 'var(--primary)' : 'var(--gold, #D4AF37)'
  const accentSubtle = chatType === 'coach' ? 'var(--primary-subtle)' : 'rgba(212,175,55,0.08)'
  const accentBorder = chatType === 'coach' ? 'var(--primary-border)' : 'rgba(212,175,55,0.2)'

  return (
    <>
      {/* Hamburger toggle */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          position: 'fixed', top: 14, left: 14, zIndex: 300,
          width: 36, height: 36, borderRadius: 10,
          background: open ? accentSubtle : 'var(--surface-1)',
          border: `1px solid ${open ? accentBorder : 'var(--border)'}`,
          cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
        }}
        aria-label="Toggle conversation history"
      >
        <span style={{ width: 16, height: 2, background: open ? accentColor : 'var(--text-tertiary)', borderRadius: 1, transition: 'background 0.15s' }} />
        <span style={{ width: 16, height: 2, background: open ? accentColor : 'var(--text-tertiary)', borderRadius: 1, transition: 'background 0.15s' }} />
        <span style={{ width: 16, height: 2, background: open ? accentColor : 'var(--text-tertiary)', borderRadius: 1, transition: 'background 0.15s' }} />
      </button>

      {/* Backdrop */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 290, backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)' }}
        />
      )}

      {/* Sidebar panel */}
      <div style={{
        position: 'fixed', top: 0, left: 0, bottom: 0,
        width: 280, maxWidth: '85vw',
        background: 'var(--surface-1)',
        borderRight: '1px solid var(--border)',
        zIndex: 295,
        transform: open ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
        display: 'flex', flexDirection: 'column',
        overflowY: 'auto',
      }}>
        {/* Header */}
        <div style={{ padding: '20px 16px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
            {chatType === 'coach' ? 'Coach Chats' : 'Recruiting Chats'}
          </div>
          <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--sage)', padding: 4, display: 'flex' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        {/* New chat button */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
          <button
            onClick={() => { onNew(); setOpen(false) }}
            style={{
              width: '100%', padding: '10px 14px', borderRadius: 'var(--r-md)',
              background: accentSubtle, border: `1px solid ${accentBorder}`,
              color: accentColor, fontSize: 13, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-body)',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
            New Chat
          </button>
        </div>

        {/* Conversation list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
          {groups.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.6 }}>
              No conversations yet.<br />Start a new chat above.
            </div>
          ) : (
            groups.map(({ label, items }) => (
              <div key={label}>
                <div style={{ padding: '10px 16px 4px', fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                  {label}
                </div>
                {items.map(conv => (
                  <div key={conv.id} style={{ position: 'relative' }}>
                    {renaming === conv.id ? (
                      <div style={{ padding: '4px 10px', display: 'flex', gap: 6 }}>
                        <input
                          autoFocus
                          value={renameVal}
                          onChange={e => setRenameVal(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') submitRename(conv.id); if (e.key === 'Escape') setRenaming(null) }}
                          style={{ flex: 1, padding: '6px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}
                        />
                        <button onClick={() => submitRename(conv.id)} style={{ fontSize: 11, padding: '0 8px', background: accentSubtle, border: `1px solid ${accentBorder}`, borderRadius: 6, color: accentColor, cursor: 'pointer', fontFamily: 'var(--font-body)', fontWeight: 700 }}>Save</button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { onSelect(conv.id); setOpen(false) }}
                        onDoubleClick={() => { if (onRename) startRename(conv) }}
                        style={{
                          width: '100%', padding: '10px 16px', textAlign: 'left', background: conv.id === activeId ? accentSubtle : 'none',
                          border: 'none', borderLeft: conv.id === activeId ? `2.5px solid ${accentColor}` : '2.5px solid transparent',
                          cursor: 'pointer', fontFamily: 'var(--font-body)',
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: conv.id === activeId ? 700 : 500, color: conv.id === activeId ? 'var(--text)' : 'var(--text-secondary)', lineHeight: 1.3 }}>
                          {truncate(conv.title || 'Untitled chat', 32)}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>
                          {new Date(conv.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {chatType === 'coach' && (
          <div style={{ padding: '10px 16px 20px', borderTop: '1px solid var(--border)', flexShrink: 0 }}>
            <div style={{ fontSize: 10, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
              Double-tap a conversation to rename it.
            </div>
          </div>
        )}
      </div>
    </>
  )
}
