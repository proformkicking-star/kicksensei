import { Logo } from '@/components/ui'
export default function InstallPage() {
  const iphoneSteps = [
    {
      icon: '🌐',
      title: 'Open in Safari',
      desc: 'Go to kicksensei.vercel.app in Safari (must be Safari, not Chrome)',
    },
    {
      icon: '⬆️',
      title: 'Tap the Share button',
      desc: 'Tap the box-with-arrow icon at the bottom center of your screen',
    },
    {
      icon: '➕',
      title: 'Tap "Add to Home Screen"',
      desc: 'Scroll down in the share sheet and tap "Add to Home Screen"',
    },
    {
      icon: '✅',
      title: 'Tap "Add"',
      desc: 'Tap "Add" in the top right corner to confirm',
    },
    {
      icon: '🏠',
      title: 'Open KickSensei',
      desc: 'Find the KickSensei icon on your home screen and tap it',
    },
  ]

  const androidSteps = [
    {
      icon: '🌐',
      title: 'Open in Chrome',
      desc: 'Go to kicksensei.vercel.app in Google Chrome',
    },
    {
      icon: '⋮',
      title: 'Tap the 3-dot menu',
      desc: 'Tap the three dots (⋮) in the top right corner of Chrome',
    },
    {
      icon: '➕',
      title: 'Tap "Add to Home Screen"',
      desc: 'Find and tap "Add to Home Screen" in the menu',
    },
    {
      icon: '✅',
      title: 'Tap "Add"',
      desc: 'Confirm by tapping "Add" in the prompt',
    },
    {
      icon: '🏠',
      title: 'Open KickSensei',
      desc: 'Find the KickSensei icon on your home screen and tap it',
    },
  ]

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg)',
      color: 'var(--text)',
      fontFamily: 'var(--font-body)',
      padding: '32px 20px 48px',
    }}>
      <div style={{ maxWidth: 480, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <a href="/login" style={{ color: 'var(--primary-alt)', fontSize: 13, textDecoration: 'none', display: 'inline-block', marginBottom: 20 }}>
            ← Back to login
          </a>
          <div style={{ marginBottom: 12 }}>
            <Logo href={null} size={36} />
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, marginBottom: 8 }}>📱 Add to Home Screen</div>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 340, margin: '0 auto' }}>
            Install KickSensei as an app for the best experience — faster load, full screen, no browser bar.
          </p>
        </div>

        {/* iPhone Section */}
        <div style={{ marginBottom: 36 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 16,
            padding: '10px 16px',
            background: 'var(--surface-2)',
            borderRadius: 12,
          }}>
            <span style={{ fontSize: 24 }}>🍎</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>iPhone / iPad</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Safari browser</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {iphoneSteps.map((step, i) => (
              <div key={i} style={{ display: 'flex', gap: 14, padding: '14px 16px', background: 'var(--surface-2)', borderRadius: 10, alignItems: 'flex-start' }}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: 'var(--primary-strong)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 14,
                  color: '#fff',
                  flexShrink: 0,
                }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                    <span style={{ fontSize: 16 }}>{step.icon}</span>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{step.title}</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Android Section */}
        <div style={{ marginBottom: 36 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 16,
            padding: '10px 16px',
            background: 'var(--surface-2)',
            borderRadius: 12,
          }}>
            <span style={{ fontSize: 24 }}>🤖</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Android</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Chrome browser</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {androidSteps.map((step, i) => (
              <div key={i} style={{ display: 'flex', gap: 14, padding: '14px 16px', background: 'var(--surface-2)', borderRadius: 10, alignItems: 'flex-start' }}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#085041',
                  border: '2px solid var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 14,
                  color: 'var(--primary-alt)',
                  flexShrink: 0,
                }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                    <span style={{ fontSize: 16 }}>{step.icon}</span>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{step.title}</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Benefits */}
        <div style={{
          background: '#0a2418',
          border: '1px solid var(--primary)',
          borderRadius: 14,
          padding: 20,
        }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--primary-alt)', marginBottom: 14 }}>Why install it?</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              ['⚡', 'Faster loading — cached locally'],
              ['📺', 'Full screen — no browser chrome'],
              ['🔔', 'Works offline — view past kicks'],
              ['🏠', 'Home screen shortcut — one tap away'],
            ].map(([icon, text]) => (
              <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--text)' }}>
                <span style={{ fontSize: 18 }}>{icon}</span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 32 }}>
          <a href="/login" style={{
            display: 'inline-block',
            padding: '14px 32px',
            background: 'var(--primary-strong)',
            color: '#fff',
            borderRadius: 10,
            fontWeight: 600,
            fontSize: 15,
            textDecoration: 'none',
          }}>
            Go to KickSensei
          </a>
        </div>
      </div>
    </div>
  )
}
