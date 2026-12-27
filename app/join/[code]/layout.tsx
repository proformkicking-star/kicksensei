import type { Metadata } from 'next'

// The link preview a friend sees when an invite is shared (Messages, WhatsApp, Instagram, ...).
const TITLE = "You're invited to ProForm AI Lab"
const DESCRIPTION = 'A teammate invited you to get AI feedback on your kicking form.'
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website', siteName: 'ProForm AI Lab', images: [{ url: '/og/invite.jpg', width: 1200, height: 630, alt: 'ProForm AI Lab — You\'re invited' }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og/invite.jpg'] },
}

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return children
}
