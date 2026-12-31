import './globals.css'
import type { Metadata, Viewport } from 'next'
import { Barlow, Barlow_Condensed } from 'next/font/google'

// Design system fonts (see globals.css tokens):
// --font-body: Barlow for labels and body text.
// --font-display: Barlow Condensed loaded ONLY in italic, so every title/name set in the
//   display font renders as the bold condensed italic from the home screen design.
// --font-num: Barlow Condensed upright for big numbers.
const body = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--ff-body', display: 'swap' })
const display = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800', '900'], style: ['italic'], variable: '--ff-display', display: 'swap' })
const num = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--ff-num', display: 'swap' })

export const viewport: Viewport = {
  themeColor: '#0A0A0F',
  width: 'device-width',
  initialScale: 1,
}

export const metadata: Metadata = {
  title: 'ProForm AI Lab',
  description: 'AI-powered kicking analysis',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ProForm AI Lab',
  },
  icons: {
    apple: '/apple-touch-icon.png?v=2',
    icon: [
      { url: '/favicon.png?v=2', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-192.png?v=2', sizes: '192x192', type: 'image/png' },
    ],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${num.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var s = localStorage.getItem('ks-scheme');
            if (['teal','blue','purple','red','orange'].indexOf(s) < 0) { s = 'teal'; localStorage.setItem('ks-scheme', s); }
            document.documentElement.setAttribute('data-scheme', s);
          } catch(e) {}
        `}} />
        <script dangerouslySetInnerHTML={{ __html: `
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
              navigator.serviceWorker.register('/sw.js');
            });
          }
        `}} />
      </head>
      <body>
        {children}
      </body>
    </html>
  )
}
