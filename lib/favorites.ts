/** Saves a kick's favorite flag. Only the owner's own kicks can change (the kicks update policy). */
export async function setKickFavorite(sb: any, userId: string, kickId: string, value: boolean): Promise<boolean> {
  const { error } = await sb.from('kicks').update({ is_favorite: value }).eq('id', kickId).eq('user_id', userId)
  if (error) console.error('[favorites] save failed:', { kickId, error: error.message })
  return !error
}

/**
 * Flips a kick's star straight away in `setKicks`, saves it, and puts it back if saving fails.
 */
export function toggleFavoriteIn(sb: any, userId: string | null, kick: any, setKicks: (fn: (prev: any[]) => any[]) => void) {
  if (!userId || !kick?.id) return
  const next = !kick.is_favorite
  const apply = (v: boolean) => setKicks(prev => prev.map(k => k.id === kick.id ? { ...k, is_favorite: v } : k))
  apply(next)
  setKickFavorite(sb, userId, kick.id, next).then(ok => { if (!ok) apply(!next) })
}
