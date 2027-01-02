// Plans and every feature gate, in one place.
//   free       $0: text-only feedback, plus ONE real video analysis to try it (FREE_VIDEO_TRIAL).
//   pro        paid: video analysis, progress and score tracking, Coach Chat, recruiting profile.
//   elite      paid, top tier: everything in Pro, plus Athlete Lab and the Video Series.
//   unlimited  set by hand (Coach Mike's partner, admins, testers): full access to everything.
// All-American and Coach were retired.
export const PAID_PLANS: readonly string[] = ['pro', 'elite', 'unlimited']

export function isPaidPlan(plan: string | null | undefined): boolean {
  return PAID_PLANS.includes(plan ?? '')
}

/** Real video analysis (frame by frame), every month with no cap. Free gets the 1-video trial instead. */
export const VIDEO_ANALYSIS_PLANS: readonly string[] = ['pro', 'elite', 'unlimited']
/** Coach Chat. */
export const COACH_CHAT_PLANS: readonly string[] = ['pro', 'elite', 'unlimited']
/** Recruiting profile, with up to 3 recruiting videos (Side and Back). */
export const RECRUITING_PLANS: readonly string[] = ['pro', 'elite', 'unlimited']
/** Athlete Lab (it uses no AI). Other plans see "Part of Elite" with a link to the membership page. */
export const ATHLETE_LAB_PLANS: readonly string[] = ['elite', 'unlimited']
/** ProForm Instructional Video Series. */
export const VIDEO_SERIES_PLANS: readonly string[] = ['elite', 'unlimited']

/** Free plan: one real video analysis (side and/or back clips of one kick), tracked on the server. */
export const FREE_VIDEO_TRIAL = true

/**
 * New sign-ups through the membership page. While false, Pro and Elite say "Coming soon" with a
 * "Notify me" option, and /api/stripe/checkout starts no new checkout. Existing subscriptions,
 * the Stripe webhook, Sync Plan and the subscription check keep working either way.
 * Turn on (or swap for Card Connect) later.
 */
export const PAYMENTS_ENABLED = false

const planOf = (plan: string | null | undefined) => plan || 'free'
export const hasVideoAnalysis = (plan: string | null | undefined) => VIDEO_ANALYSIS_PLANS.includes(planOf(plan))
export const hasCoachChat = (plan: string | null | undefined) => COACH_CHAT_PLANS.includes(planOf(plan))
export const hasRecruiting = (plan: string | null | undefined) => RECRUITING_PLANS.includes(planOf(plan))
export const hasAthleteLab = (plan: string | null | undefined) => ATHLETE_LAB_PLANS.includes(planOf(plan))
export const hasVideoSeries = (plan: string | null | undefined) => VIDEO_SERIES_PLANS.includes(planOf(plan))

/** Display names. */
export const PLAN_LABEL: Record<string, string> = { free: 'Free', pro: 'Pro', elite: 'Elite', unlimited: 'Unlimited' }
export const planLabel = (plan: string | null | undefined) => PLAN_LABEL[planOf(plan)] ?? 'Free'
