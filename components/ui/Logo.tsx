import Link from 'next/link'

/** ProFormAILab wordmark: bold condensed italic, chrome / gold / teal. */
export default function Logo({ href = '/home', size = 32 }: { href?: string | null; size?: number }) {
  const mark = (
    <span className="logo" style={{ fontSize: size }} aria-label="ProFormAILab">
      ProForm<span className="logo-ai">AI</span><span className="logo-lab">Lab</span>
    </span>
  )
  return href ? <Link href={href} style={{ textDecoration: 'none', display: 'inline-flex' }}>{mark}</Link> : mark
}
