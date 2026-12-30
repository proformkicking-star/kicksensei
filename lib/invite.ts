// Sharing an athlete's invite: used by Profile → "Invite a teammate" (InviteCard) and the Home
// nudge (InviteNudge), so both send exactly the same link and text.

export const inviteLink = (code: string) => `${window.location.origin}/join/${code}`
export const inviteText = (code: string) => `Join me on ProForm AI Lab and get AI feedback on your kicking form. My invite code: ${code}`

/**
 * Opens the phone's share sheet with the invite; where there is none, copies the invite instead.
 * Returns 'shared', 'copied', 'cancelled' (the athlete closed the share sheet) or 'failed'.
 */
export async function shareInvite(code: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const text = inviteText(code), url = inviteLink(code)
  try {
    if (navigator.share) { await navigator.share({ title: 'ProForm AI Lab', text, url }); return 'shared' }
  } catch (e: any) { if (e?.name === 'AbortError') return 'cancelled' }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copied' } catch { return 'failed' }
}
