// Server-only helpers for API routes: who is calling.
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
