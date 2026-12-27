// Accounts that can open /admin (account ids, not emails).
export const ADMIN_USER_IDS = ['3032d5a3-d424-4dd2-8b48-46baad73d3f2']
export const isAdmin = (userId: string | null | undefined) => !!userId && ADMIN_USER_IDS.includes(userId)
