import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!)
}

// Try to add the column via pg-meta (Supabase internal API)
async function ensureColumn() {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/pg-meta/v1/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
      },
      body: JSON.stringify({
        query: 'ALTER TABLE kicks ADD COLUMN IF NOT EXISTS leaderboard_public boolean DEFAULT true',
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: { user }, error: authError } = await sb().auth.getUser(token)
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { kickId, isPublic } = await req.json()
  if (!kickId || typeof isPublic !== 'boolean') {
    return NextResponse.json({ error: 'Missing kickId or isPublic' }, { status: 400 })
  }

  await ensureColumn()

  // Service key bypasses RLS — no UPDATE policy needed
  const { error } = await sb()
    .from('kicks')
    .update({ leaderboard_public: isPublic })
    .eq('id', kickId)
    .eq('user_id', user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
