import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase-server'

// OAuth (PKCE) callback. Google -> Supabase -> here with ?code=...
// We exchange the code for a session, which sets the auth cookies that the
// browser client (lib/supabase.ts) reads, then send the user on.
// Works on any origin (localhost:3000, proformailab.app, preview URLs) as long as
// `<origin>/auth/callback` is in Supabase > Authentication > URL Configuration.
export async function GET(request: Request) {
  const url = new URL(request.url)
  const origin = url.origin
  const code = url.searchParams.get('code')
  const next = safeNext(url.searchParams.get('next'))

  // Provider / Supabase reported an error (user cancelled, unverified email, ...)
  const oauthError = url.searchParams.get('error_description') || url.searchParams.get('error')
  if (oauthError) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(oauthError)}`)
  }

  if (code) {
    const sb = createServerSupabase()
    const { error } = await sb.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${origin}${next}`)
    // Most common cause: sign-in started in one browser (e.g. the home-screen app)
    // and finished in another (e.g. Safari), so the PKCE verifier cookie is missing.
    const msg = /code verifier/i.test(error.message)
      ? 'Sign-in was started in a different browser or app. Please tap "Continue with Google" again here.'
      : error.message
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(msg)}`)
  }

  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('Sign-in failed. Please try again.')}`)
}

// Only allow same-site relative paths (prevents open redirects like ?next=//evil.com)
function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/profile'
  return next
}

export const dynamic = 'force-dynamic'
