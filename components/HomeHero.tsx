import { Avatar, Badge, ScoreRing, FitText } from './ui'

/** Home page header: name on its own full-width line, then photo, tier and details beside the OVR ring. */
export default function HomeHero({ avatarUrl, name, tier, subLine, ovr }: {
  avatarUrl?: string | null; name: string; tier: string; subLine: string; ovr: number
}) {
  return (
    <div style={{ padding: '24px 20px 8px' }}>
      <FitText className="pf-title" max={34} min={22} style={{ marginBottom: 14 }}>{name}</FitText>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Avatar src={avatarUrl} size={84} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Badge>{tier}</Badge>
          <div style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 8 }}>{subLine}</div>
        </div>
        <ScoreRing value={ovr} size={98} />
      </div>
    </div>
  )
}
