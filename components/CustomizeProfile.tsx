'use client'
import Glyph from '@/components/ui/Glyph'
import { useState } from 'react'
import { BADGE_DEFS, badgeColors } from '@/lib/badges'
import { TITLE_DEFS, BANNER_DEFS, TITLE_GLYPH } from '@/lib/customization'
import BadgeIcon from './BadgeIcon'
import Nav from './Nav'

interface Props {
  earnedBadgeIds: string[]
  earnedBannerIds: string[]
  earnedTitleIds: string[]
  currentBadgeId: string | null
  currentBanner: string | null
  currentTitle: string | null
  onSave: (badgeId: string | null, banner: string | null, title: string | null) => Promise<void>
  onBack: () => void
}

type Tab = 'badges' | 'banners' | 'titles'

function ChevronLeft() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 18l-6-6 6-6"/>
    </svg>
  )
}

function LockIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  )
}

function BannerPreview({ id }: { id: string }) {
  const configs: Record<string, { bg: string; label: string; labelColor: string }> = {
    default:       { bg: 'linear-gradient(135deg, #0A0A0A 0%, #161616 100%)',                                                                         label: 'Default Theme',      labelColor: 'rgba(255,255,255,0.18)' },
    legend:        { bg: 'linear-gradient(135deg, rgba(245,158,11,0.1) 0%, #0A0A0A 60%, rgba(245,158,11,0.06) 100%)',                                 label: 'Legend Aura',      labelColor: 'rgba(245,158,11,0.65)'  },
    'elite-aurora':{ bg: 'linear-gradient(135deg, rgba(124,58,237,0.15) 0%, rgba(29,158,117,0.1) 50%, rgba(245,158,11,0.12) 100%)',                   label: 'Elite Aurora',     labelColor: 'rgba(245,158,11,0.75)'  },
    captain:       { bg: 'linear-gradient(135deg, rgba(27,165,168,0.22) 0%, #0A0A0A 55%, rgba(242,179,61,0.18) 100%)', label: 'Captain', labelColor: '#F2B33D' },
  }
  const cfg = configs[id] || configs.default
  return (
    <div style={{
      height: 58, background: cfg.bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <span style={{ fontSize: 11, fontWeight: 800, color: cfg.labelColor, letterSpacing: 0.5 }}>
        {cfg.label}
      </span>
    </div>
  )
}

export default function CustomizeProfile({
  earnedBadgeIds, earnedBannerIds, earnedTitleIds,
  currentBadgeId, currentBanner, currentTitle,
  onSave, onBack,
}: Props) {
  const [tab, setTab] = useState<Tab>('badges')
  // A badge that no longer exists (e.g. a removed distance club badge) starts as no selection.
  const [selectedBadge, setSelectedBadge] = useState<string | null>(
    currentBadgeId && BADGE_DEFS.some(b => b.id === currentBadgeId) ? currentBadgeId : null)
  // A retired banner or title (e.g. Transcendent, Top 3) starts as Default / no title.
  const [selectedBanner, setSelectedBanner] = useState<string | null>(
    currentBanner && BANNER_DEFS.some(b => b.id === currentBanner) ? currentBanner : 'default')
  const [selectedTitle, setSelectedTitle] = useState<string | null>(
    currentTitle && TITLE_DEFS.some(t => t.id === currentTitle) ? currentTitle : null)
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    setSaving(true)
    await onSave(selectedBadge, selectedBanner, selectedTitle)
    setSaving(false)
  }

  const TABS: Tab[] = ['badges', 'banners', 'titles']

  return (
    <div className="app">
      <div className="header">
        <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', fontSize: 14, display: 'flex', alignItems: 'center', gap: 4, padding: 0 }}>
          <ChevronLeft /> Back
        </button>
        <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', position: 'absolute', left: '50%', transform: 'translateX(-50%)' }}>
          Customize Profile
        </span>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, padding: '12px 20px 0', borderBottom: '1px solid var(--border)' }}>
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex: 1, padding: '9px 0', borderRadius: '8px 8px 0 0', fontSize: 12, fontWeight: 700,
            background: tab === t ? 'var(--surface-2)' : 'none',
            border: 'none',
            borderBottom: tab === t ? '2px solid var(--primary)' : '2px solid transparent',
            color: tab === t ? 'var(--text)' : 'var(--text-tertiary)',
            cursor: 'pointer', transition: 'all 0.15s',
            textTransform: 'capitalize',
          }}>
            {t}
          </button>
        ))}
      </div>

      <div className="scroll-body" style={{ paddingBottom: 140 }}>

        {/* ── BADGES ─────────────────────────────────────────── */}
        {tab === 'badges' && (
          <>
            <div style={{ padding: '14px 20px 12px', fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
              Choose your featured badge — shown on your profile.{earnedBadgeIds.length === 0 ? ' Badges you earn will appear here.' : ''}
            </div>
            {/* Clear selection */}
            {selectedBadge && (
              <div style={{ padding: '0 20px 12px' }}>
                <button onClick={() => setSelectedBadge(null)} style={{ fontSize: 12, color: 'var(--text-tertiary)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 8, padding: '5px 14px', cursor: 'pointer' }}>
                  Clear selection
                </button>
              </div>
            )}
            <div style={{ padding: '0 20px 24px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px 10px' }}>
              {BADGE_DEFS.filter(b => earnedBadgeIds.includes(b.id)).map(badge => {
                const isEarned = true
                const isSelected = selectedBadge === badge.id
                const c = badgeColors(badge)
                return (
                  <div
                    key={badge.id}
                    onClick={() => isEarned && setSelectedBadge(isSelected ? null : badge.id)}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: isEarned ? 1 : 0.3, cursor: isEarned ? 'pointer' : 'default' }}
                  >
                    <div style={{
                      width: 62, height: 62, borderRadius: '50%', position: 'relative',
                      background: isEarned ? c.bg : 'var(--surface-2)',
                      border: isSelected ? `2.5px solid white` : `1.5px solid ${isEarned ? c.border : 'var(--border)'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: isSelected ? `0 0 20px ${c.glow}, 0 0 0 1.5px ${c.text}44` : isEarned ? `0 0 10px ${c.glow}` : 'none',
                      transition: 'all 0.2s',
                    }}>
                      <BadgeIcon category={badge.category} size={26} color={isEarned ? c.text : 'rgba(255,255,255,0.25)'} />
                      {isSelected && (
                        <div style={{ position: 'absolute', top: -3, right: -3, width: 18, height: 18, borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg)' }}>
                          <CheckIcon />
                        </div>
                      )}
                      {!isEarned && (
                        <div style={{ position: 'absolute', top: -3, right: -3, width: 16, height: 16, borderRadius: '50%', background: 'var(--surface-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-strong)' }}>
                          <LockIcon />
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: 10, color: isEarned ? (isSelected ? 'var(--text)' : c.text) : 'var(--text-tertiary)', textAlign: 'center', fontWeight: 700, lineHeight: 1.3, letterSpacing: 0.2, maxWidth: 64 }}>
                      {badge.label}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {/* ── BANNERS ────────────────────────────────────────── */}
        {tab === 'banners' && (
          <>
            <div style={{ padding: '14px 20px 12px', fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
              Choose the banner style for your profile hero section. Tap to preview and select.
            </div>
            <div style={{ padding: '0 20px 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {BANNER_DEFS.map(banner => {
                const isEarned = earnedBannerIds.includes(banner.id)
                const isSelected = selectedBanner === banner.id
                return (
                  <div
                    key={banner.id}
                    onClick={() => isEarned && setSelectedBanner(banner.id)}
                    style={{
                      borderRadius: 14, overflow: 'hidden',
                      border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
                      boxShadow: isSelected ? '0 0 16px var(--primary-glow)' : 'none',
                      opacity: isEarned ? 1 : 0.45,
                      cursor: isEarned ? 'pointer' : 'default',
                      transition: 'all 0.2s',
                    }}
                  >
                    <BannerPreview id={banner.id} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--card-bg)', backdropFilter: 'var(--card-blur)', WebkitBackdropFilter: 'var(--card-blur)', borderTop: '1px solid var(--border)' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: isEarned ? 'var(--text)' : 'var(--text-tertiary)' }}>{banner.label}</div>
                        <div style={{ fontSize: 11, color: isEarned ? 'var(--text-tertiary)' : '#F87171', marginTop: 2 }}>
                          {isEarned ? 'Unlocked' : <><Glyph name="lock" size={11} style={{ verticalAlign: -1, marginRight: 4 }} />{banner.description}</>}
                        </div>
                      </div>
                      {isSelected && (
                        <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {/* ── TITLES ─────────────────────────────────────────── */}
        {tab === 'titles' && (
          <>
            <div style={{ padding: '14px 20px 12px', fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
              Choose the title that displays under your name on your profile.
            </div>
            {selectedTitle && (
              <div style={{ padding: '0 20px 12px' }}>
                <button onClick={() => setSelectedTitle(null)} style={{ fontSize: 12, color: 'var(--text-tertiary)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 8, padding: '5px 14px', cursor: 'pointer' }}>
                  Clear selection
                </button>
              </div>
            )}
            <div style={{ padding: '0 20px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {TITLE_DEFS.map(title => {
                const isEarned = earnedTitleIds.includes(title.id)
                const isSelected = selectedTitle === title.id
                return (
                  <div
                    key={title.id}
                    onClick={() => isEarned && setSelectedTitle(isSelected ? null : title.id)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 14, padding: '13px 14px',
                      borderRadius: 12,
                      background: isSelected ? `${title.color}0c` : 'var(--surface-1)',
                      border: isSelected ? `1.5px solid ${title.color}40` : '1px solid var(--border)',
                      boxShadow: isSelected ? `0 0 12px ${title.color}18` : 'none',
                      cursor: isEarned ? 'pointer' : 'default',
                      opacity: isEarned ? 1 : 0.32,
                      transition: 'all 0.2s',
                    }}
                  >
                    <div style={{ width: 38, height: 38, borderRadius: 10, background: `${title.color}18`, border: `1px solid ${title.color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: title.color }}>
                      <Glyph name={TITLE_GLYPH[title.id] || 'medal'} size={19} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: isEarned ? title.color : 'var(--text-tertiary)', letterSpacing: 0 }}>
                        {title.label}
                      </div>
                      <div style={{ fontSize: 11, color: isEarned ? 'var(--text-tertiary)' : '#F87171', marginTop: 2 }}>
                        {isEarned ? 'Earned' : <><Glyph name="lock" size={11} style={{ verticalAlign: -1, marginRight: 4 }} />{title.description}</>}
                      </div>
                    </div>
                    {isSelected ? (
                      <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <CheckIcon />
                      </div>
                    ) : !isEarned ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* Save button — above Nav */}
      <div style={{ position: 'fixed', bottom: 64, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, padding: '8px 20px', background: 'var(--bg)', borderTop: '1px solid var(--border)', zIndex: 10 }}>
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary"
          style={{ opacity: saving ? 0.7 : 1 }}
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>

      <Nav activeTab="profile" />
    </div>
  )
}
