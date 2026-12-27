// "Invite a teammate" (approved 2026-12-26, choices A2 and B1). Shared rules, no AI calls.
// Rewards: the Captain card frame at the first friend who signs up and completes a first
// analysis; a free 60-minute ProForm virtual training session with Mike Hollis at 3 friends who
// each stayed paying Pro members for 30 days (free trials don't count). Each reward once, ever.

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0/O, 1/I/L
export const CODE_LENGTH = 6
export const SESSION_PAID_REFERRALS = 3
export const PAID_DAYS = 30
export const BOOK_WITHIN_MONTHS = 6
/** A new account can be linked to a referrer only this soon after it was created. */
export const CLAIM_WITHIN_DAYS = 7
/** Where the "Book your session" email goes (choice A2). */
export const SESSION_EMAIL = 'support@proformailab.app'
export const SESSION_NAME = 'free 60-minute ProForm virtual training session with Mike Hollis'

export function newCode(rand: () => number = Math.random): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)]).join('')
}

/** What someone typed or the link held, as a code ("kick-7q4m xr" -> "7Q4MXR"), or null. */
export function cleanCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^KICK/, '')
  return c.length === CODE_LENGTH && Array.from(c).every(ch => CODE_ALPHABET.includes(ch)) ? c : null
}

/** The same mailbox written differently (Gmail ignores dots and anything after "+"). */
export function normalizeEmail(email: string | null | undefined): string {
  const e = (email ?? '').trim().toLowerCase()
  const [local, domain] = e.split('@')
  if (!domain) return e
  const base = local.split('+')[0]
  return `${['gmail.com', 'googlemail.com'].includes(domain) ? base.replace(/\./g, '') : base}@${domain === 'googlemail.com' ? 'gmail.com' : domain}`
}

export type ClaimRefusal = 'invalid' | 'self' | 'already' | 'too-late' | 'not-new'

/** Why a new account can't be linked to the code's owner, or null when it can. */
export function claimRefusal(o: {
  userId: string; userEmail: string | null | undefined; userCreatedAt: string
  referrerId: string | null; referrerEmail: string | null | undefined
  alreadyLinked: boolean; hasAnalysis: boolean; now?: number
}): ClaimRefusal | null {
  if (!o.referrerId) return 'invalid'
  if (o.referrerId === o.userId || (o.userEmail && normalizeEmail(o.userEmail) === normalizeEmail(o.referrerEmail))) return 'self'
  if (o.alreadyLinked) return 'already'
  if (o.hasAnalysis) return 'too-late'
  if ((o.now ?? Date.now()) - new Date(o.userCreatedAt).getTime() > CLAIM_WITHIN_DAYS * 86400e3) return 'not-new'
  return null
}

export const CLAIM_MESSAGES: Record<ClaimRefusal, string> = {
  invalid: "That invite code wasn't found. Check it with your teammate, or leave it empty.",
  self: "You can't use your own invite code.",
  already: 'Your account is already linked to an invite.',
  'too-late': 'Invite codes can only be added before your first analysis.',
  'not-new': 'Invite codes are for new accounts (within 7 days of signing up).',
}

export type ReferralRow = { referrer_id: string; referred_id: string; created_at: string; first_analysis_at: string | null; paid_since: string | null; qualified_paid_at: string | null }

/** Rows whose friend has now paid for 30 days: the date it counts from. */
export function newlyQualified(rows: ReferralRow[], now = Date.now()): { referred_id: string; qualified_paid_at: string }[] {
  return rows
    .filter(r => !r.qualified_paid_at && r.paid_since && now - new Date(r.paid_since).getTime() >= PAID_DAYS * 86400e3)
    .map(r => ({ referred_id: r.referred_id, qualified_paid_at: new Date(new Date(r.paid_since!).getTime() + PAID_DAYS * 86400e3).toISOString() }))
}

export type ReferralCounts = { joined: number; analyzed: number; paidCounted: number; paidPending: number }
export function referralCounts(rows: ReferralRow[]): ReferralCounts {
  return {
    joined: rows.length,
    analyzed: rows.filter(r => r.first_analysis_at).length,
    paidCounted: rows.filter(r => r.qualified_paid_at).length,
    paidPending: rows.filter(r => !r.qualified_paid_at && r.paid_since).length,
  }
}

/** Rewards the counts have reached. */
export function rewardsReached(c: ReferralCounts): ('captain_frame' | 'mike_session')[] {
  const out: ('captain_frame' | 'mike_session')[] = []
  if (c.analyzed >= 1) out.push('captain_frame')
  if (c.paidCounted >= SESSION_PAID_REFERRALS) out.push('mike_session')
  return out
}

export const addMonths = (d: Date, m: number) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + m); return x }

/** Under 18, or age not given: a parent or guardian must confirm before booking. */
export const needsGuardian = (age: unknown) => !(typeof age === 'number' && age >= 18)

export function sessionEmail(name: string, email: string, guardian: boolean): string {
  const lines = [
    'Hi Coach Mike,', '',
    `I earned the ${SESSION_NAME} through the ProForm AI Lab "Invite a teammate" program and would like to book it.`, '',
    `Athlete name: ${name}`, `Contact email: ${email}`,
    ...(guardian ? ['A parent or guardian has confirmed this booking.'] : []), '',
    'Please reply with times that work. Thank you!',
  ]
  return `mailto:${SESSION_EMAIL}?subject=${encodeURIComponent(`Book my free ProForm session — ${name}`)}&body=${encodeURIComponent(lines.join('\n'))}`
}
