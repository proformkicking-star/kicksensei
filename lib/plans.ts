// Plans that unlock paid features. Pro is the only plan sold; 'unlimited' is
// set manually (e.g. for admins/testers). All-American and Coach were retired.
export const PAID_PLANS: readonly string[] = ['pro', 'unlimited']

export function isPaidPlan(plan: string | null | undefined): boolean {
  return PAID_PLANS.includes(plan ?? '')
}
