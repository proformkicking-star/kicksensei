import KickTag, { formScoreColor } from './KickTag'
import KickThumb from './KickThumb'

/** One kick in Recent Activity: the form score leads; the optional result is a small tag. */
export default function RecentKickRow({ kick, style }: { kick: any; style?: React.CSSProperties }) {
  const sc: number | null = typeof kick.score === 'number' ? kick.score : null
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, ...style }}>
      <div style={{ width: 58, flexShrink: 0, textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-num)', fontSize: 30, fontWeight: 800, color: formScoreColor(sc), lineHeight: 1 }}>{sc ?? '—'}</div>
        <div style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.5, marginTop: 2 }}>
          {sc == null ? 'Unscored' : 'Form'}
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{kick.kick_type}</div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
          <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>
            {new Date(kick.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>
          <KickTag kick={kick} />
        </div>
      </div>
      {/* The kick's thumbnail, or its kick type icon */}
      <div style={{ position: 'relative', width: 56, height: 56, borderRadius: 12, overflow: 'hidden', flexShrink: 0, border: '1px solid var(--border-strong)' }}>
        <KickThumb kick={kick} iconSize={22} showLabel={false} />
      </div>
    </div>
  )
}
