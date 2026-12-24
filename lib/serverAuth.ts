// Server-only helpers for API routes: who is calling, and are they an admin.
import type { NextRequest } from 'next/server'
import { createClient, type User } from '@supabase/supabase-js'

export function serviceClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

/** The signed-in user from the request's "Authorization: Bearer <token>", or null. */
export async function getRequestUser(req: NextRequest): Promise<User | null> {
  const token = req.headers.get('authorization')?.replace('Bearer ', '').trim()
  if (!token) return null
  try {
    const { data: { user }, error } = await serviceClient().auth.getUser(token)
    return error ? null : user
  } catch {
    return null
  }
}

/**
 * Admins are the comma-separated emails in the ADMIN_EMAILS environment variable
 * (case doesn't matter). If it isn't set, nobody is an admin.
 */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
  return admins.includes(email.trim().toLowerCase())
}
