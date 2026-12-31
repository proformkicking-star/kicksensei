import type { CSSProperties, ReactNode } from 'react'
import { FitText } from './ui'
import { GoldShimmerName } from './EliteEffects'
import CountUp from './ui/CountUp'
import ScoreInfo, { InfoDot } from './ScoreInfo'
import { KID } from '@/lib/scoreExplanations'

/**
 * The header shared by the home and profile pages: photo, name, label,
 * "Kicker · Age · State" line and OVR circle, in a 3-column grid
 * [photo 84px] [text minmax(0, 1fr)] [OVR 84px] so the text can never run under the circle.
 * The name shrinks to fit its column (34px down to 22px), then wraps. It is never cut off.
 */
export default function ProfileHeader({
  avatarUrl, fullName, fallbackName, ovr, subLine,
  label, avatarExtra, nameVariant = 'default', ring, ringStyle, ringLabel, onAvatarClick, style,
}: {
  avatarUrl?: string | null
  /** The account's full name (profiles.name, entered as "Full name" at onboarding). */
  fullName?: string | null
  /** Shown when no full name has been entered yet, e.g. the email name. */
  fallbackName: string
  ovr: number
  subLine: string
  /** Shown under the name; usually the tier badge. */
  label?: ReactNode
  /** Extra content positioned over the photo, e.g. the featured badge dot. */
  avatarExtra?: ReactNode
  /** Name styling for the profile page's Elite banner. */
  nameVariant?: 'default' | 'gold'
  /** Replaces the standard OVR circle (Legend / Elite effects). */
  ring?: ReactNode
  /** Extra style for the standard OVR circle, e.g. the reveal animation. */
  ringStyle?: CSSProperties
  /** Label under the number in the standard circle (default "OVR"). */
  ringLabel?: ReactNode
  onAvatarClick?: () => void
  style?: CSSProperties
}) {
  const name = fullName?.trim() || fallbackName
  const initials = name.slice(0, 2).toUpperCase()
  const nameEl = nameVariant === 'gold'
    ? <GoldShimmerName><FitText max={22} min={16}>{name}</FitText></GoldShimmerName>
    : <FitText className="hero-name" max={34} min={22}>{name}</FitText>

  return (
    <div className="hero-top" style={style}>
      <div
        style={{ position: 'relative', width: 84, height: 84, cursor: onAvatarClick ? 'pointer' : undefined }}
        onClick={onAvatarClick}
      >
        <div className="pf-avatar" style={{ width: 84, height: 84 }}>
          {avatarUrl
            ? <img src={avatarUrl} alt="avatar" />
            : <span style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 900, color: 'var(--gold-bright)' }}>{initials}</span>}
        </div>
        {avatarExtra}
      </div>
      <div className="hero-info">
        {nameEl}
        {label}
        <div className="hero-sub">{subLine}</div>
      </div>
      <ScoreInfo info={KID.ovr} dot={false} style={{ flexDirection: 'column', alignItems: 'center', width: 84, gap: 4 }}>
        {ring ?? (
          <div className="ovr-ring" style={ringStyle}>
            <span className="ovr-num"><CountUp value={ovr} /></span>
            {ringLabel ?? <span className="ovr-label">OVR</span>}
          </div>
        )}
        <InfoDot />
      </ScoreInfo>
    </div>
  )
}
