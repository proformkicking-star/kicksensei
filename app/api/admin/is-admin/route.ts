import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser, isAdminEmail } from '@/lib/serverAuth'

// Whether the caller is an admin (ADMIN_EMAILS). Used by the header's "Admin" pill and the
// admin page; the admin APIs still enforce access on their own with the same check.
export async function GET(req: NextRequest) {
  const user = await getRequestUser(req)
  return NextResponse.json({ admin: isAdminEmail(user?.email) }, { headers: { 'Cache-Control': 'no-store' } })
}

export const dynamic = 'force-dynamic'
