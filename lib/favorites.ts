/** Shows the small message at the bottom of the screen (rendered by AppShell). */
export function showToast(message: string) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pf-toast', { detail: message }))
}

/**
 * Saves a kick's favorite flag. Succeeds only if exactly one row changed: an update that
 * row-level security blocks returns no error but changes nothing.
 */
export async function setKickFavorite(sb: any, userId: string, kickId: string, value: boolean): Promise<boolean> {
  const { data, error } = await sb.from('kicks').update({ is_favorite: value }).eq('id', kickId).eq('user_id', userId).select('id, is_favorite')
  const ok = !error && Array.isArray(data) && data.length === 1 && data[0].is_favorite === value
  if (!ok) console.error('[favorites] save failed:', { kickId, error: error?.message, rowsChanged: data?.length ?? 0 })
  return ok
}

/**
 * Flips a kick's star straight away in `setKicks`, saves it, and if saving fails puts it back
 * and says so.
 */
export function toggleFavoriteIn(sb: any, userId: string | null, kick: any, setKicks: (fn: (prev: any[]) => any[]) => void) {
  if (!userId || !kick?.id) { showToast("Couldn't save, try again"); return }
  const next = !kick.is_favorite
  const apply = (v: boolean) => setKicks(prev => prev.map(k => k.id === kick.id ? { ...k, is_favorite: v } : k))
  apply(next)
  setKickFavorite(sb, userId, kick.id, next).then(ok => {
    if (!ok) { apply(!next); showToast("Couldn't save, try again") }
  })
}
