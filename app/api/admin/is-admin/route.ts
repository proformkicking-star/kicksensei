import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Same rule as the other admin routes. Used only to decide whether the header shows the
// "Admin" pill; the admin APIs still enforce access on their own.
const ADMIN_EMAIL = 'giopadrino.kp@gmail.com'

export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ admin: false })
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
  const { data: { user } } = await sb.auth.getUser(token)
  return NextResponse.json({ admin: !!user && user.email === ADMIN_EMAIL }, { headers: { 'Cache-Control': 'no-store' } })
}

export const dynamic = 'force-dynamic'
