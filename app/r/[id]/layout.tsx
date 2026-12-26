import type { Metadata } from 'next'

// Many athletes are minors: recruiting pages are shared by link only and kept out of search engines.
export const metadata: Metadata = {
  title: 'Recruiting Profile · ProForm AI Lab',
  robots: { index: false, follow: false, nocache: true },
}

export default function RecruitingLayout({ children }: { children: React.ReactNode }) {
  return children
}
