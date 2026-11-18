// Which sign-in methods the UI offers.
//
// Email/password is OFF because Supabase's built-in email sender was unreliable
// (confirmation + reset emails never arrived). To bring it back:
//   1. Configure a custom SMTP provider in Supabase > Authentication > Emails
//      (Resend, Postmark, SES, ...) and re-enable the Email provider.
//   2. Flip EMAIL_PASSWORD to true. That re-renders components/auth/EmailPasswordForm
//      on /login and the "Change password" section on /profile.
//   3. Add `<origin>/auth/callback` style redirect for email links if needed
//      (EmailPasswordForm already uses `${origin}/auth/callback`).
//
// This is a hard-coded constant on purpose (not an env var) so it can't be
// switched on accidentally in production.
export const AUTH_METHODS = {
  google: true,
  emailPassword: false,
} as const

// Where to land after a successful sign-in. /profile routes brand-new users
// into onboarding (see app/profile/page.tsx).
export const POST_LOGIN_PATH = '/profile'

export function oauthRedirectTo(next: string = POST_LOGIN_PATH) {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`
}
