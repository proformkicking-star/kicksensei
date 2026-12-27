// Plans that unlock paid features. Pro is the only plan sold; 'unlimited' is
// set manually (e.g. for admins/testers). All-American and Coach were retired.
export const PAID_PLANS: readonly string[] = ['pro', 'unlimited']

export function isPaidPlan(plan: string | null | undefined): boolean {
  return PAID_PLANS.includes(plan ?? '')
}

/**
 * Who can open Athlete Lab (it uses no AI). For now: 'every plan', including old retired plan
 * names, so nobody is locked out. To limit it to a future top membership, replace it with a list,
 * e.g. ['elite']. Plans not on the list see a "Part of the top membership" message with an
 * upgrade button. A profile with no plan counts as 'free'.
 */
export const ATHLETE_LAB_PLANS: readonly string[] | 'every plan' = 'every plan'

export function hasAthleteLab(plan: string | null | undefined): boolean {
  return ATHLETE_LAB_PLANS === 'every plan' || ATHLETE_LAB_PLANS.includes(plan || 'free')
}
