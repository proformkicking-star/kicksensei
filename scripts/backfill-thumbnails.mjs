#!/usr/bin/env node
// Backfill kick card thumbnails (kicks.thumbnail_url) for kicks saved before thumbnails existed.
//
//   node scripts/backfill-thumbnails.mjs           # dry run: counts only, changes nothing
//   node scripts/backfill-thumbnails.mjs --apply   # make, upload and save the thumbnails
//   node scripts/backfill-thumbnails.mjs --apply --redo  # also remake kicks that already have one
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_KEY (env or .env.local), and
// TOOLS_DIR: a folder whose node_modules has `sharp` and `ffmpeg-static`
// (e.g. `npm i sharp ffmpeg-static` in a scratch folder). Run the SQL in
// supabase/migrations/2026-12-24_kick_thumbnails.sql first.
//
// Frame choice matches new uploads (lib/thumbnail.ts): the marked Contact frame, else
// Backswing Top. From the video when the kick has one (at that frame's time; the
// middle of the clip when no frame was marked), else from the saved frame image.
// Only kicks with no thumbnail_url are touched, so re-running is safe.
// Nothing is deleted.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'

const APPLY = process.argv.includes('--apply')
const REDO = process.argv.includes('--redo')
const PHASES = ['Contact', 'Backswing Top']
const WIDTH = 400
const BUCKET = 'kick-videos'

const fileEnv = fs.existsSync('.env.local')
  ? Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split('\n').filter(l => /^[A-Z_]+=/.test(l))
      .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')] }))
  : {}
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_KEY || fileEnv.SUPABASE_SERVICE_KEY
if (!URL_ || !KEY) { console.error('Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_KEY'); process.exit(1) }
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` }

async function getAll(table, select, filter = '') {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${URL_}/rest/v1/${table}?select=${select}${filter}&order=created_at.asc`, { headers: { ...H, Range: `${from}-${from + 999}` } })
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`)
    const page = await res.json()
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}

/** The marked frame to use, Contact first, then Backswing Top. Names may carry a view: "Contact (Side)". */
function pickFrame(frames) {
  for (const p of PHASES) {
    const f = frames.find(x => x.phase_name === p || String(x.phase_name).startsWith(`${p} (`))
    if (f) return f
  }
  return null
}

const allKicks = await getAll('kicks', 'id,user_id,kick_type,video_url,thumbnail_url,created_at')
const withThumb = allKicks.filter(k => k.thumbnail_url)
const kicks = REDO ? allKicks : allKicks.filter(k => !k.thumbnail_url)
console.log(`Kicks: ${allKicks.length}; with a video: ${allKicks.filter(k => k.video_url).length}; with thumbnail_url: ${withThumb.length}`)
// Each thumbnail should be that kick's own file; the same URL on several kicks means a wrong one.
const dupes = withThumb.length - new Set(withThumb.map(k => k.thumbnail_url)).size
const foreign = withThumb.filter(k => !k.thumbnail_url.includes(k.id)).length
console.log(`  thumbnail URLs shared by more than one kick: ${dupes}; not named after their kick: ${foreign}`)
const frames = await getAll('kick_frame_analyses', 'kick_id,phase_name,timestamp_sec,thumbnail_data_url,created_at')
const framesByKick = new Map()
for (const f of frames) { if (!framesByKick.has(f.kick_id)) framesByKick.set(f.kick_id, []); framesByKick.get(f.kick_id).push(f) }

const plan = kicks.map(k => {
  const frame = pickFrame(framesByKick.get(k.id) || [])
  const source = k.video_url ? (frame ? 'video at marked frame' : 'video, middle of clip')
    : frame?.thumbnail_data_url ? 'saved frame image'
    : 'none'
  return { k, frame, source }
})
const counts = plan.reduce((m, p) => (m[p.source] = (m[p.source] || 0) + 1, m), {})
console.log(`${REDO ? 'Kicks to (re)make' : 'Kicks without a thumbnail'}: ${kicks.length}`)
for (const [s, n] of Object.entries(counts)) console.log(`  ${s}: ${n}`)
if (!APPLY) { console.log('\nDry run: nothing changed. Re-run with --apply to backfill.'); process.exit(0) }

const req = createRequire(path.join(process.env.TOOLS_DIR || '.', 'noop.js'))
const sharp = req('sharp')
const ffmpeg = req('ffmpeg-static')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'thumbs-'))

/** One frame of a video as a WIDTH-wide JPEG, at `sec` (or the middle of the clip when sec is null). */
async function frameFromVideo(url, sec) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`video ${res.status}`)
  const file = path.join(tmp, 'clip')
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  if (sec == null) {
    const probe = spawnSync(ffmpeg, ['-i', file], { encoding: 'utf8' }).stderr || ''
    const m = probe.match(/Duration: (\d+):(\d+):([\d.]+)/)
    sec = m ? (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) / 2 : 0
  }
  const out = path.join(tmp, 'frame.jpg')
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', String(Math.max(0, sec)), '-i', file, '-frames:v', '1', out])
  return sharp(out).rotate().resize({ width: WIDTH, withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: true }).toBuffer()
}

async function frameFromDataUrl(dataUrl) {
  const b64 = String(dataUrl).split(',')[1]
  return sharp(Buffer.from(b64, 'base64')).resize({ width: WIDTH, withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: true }).toBuffer()
}

let done = 0, failed = 0
for (const { k, frame, source } of plan) {
  if (source === 'none') continue
  try {
    let jpg
    if (k.video_url) {
      try { jpg = await frameFromVideo(k.video_url, frame ? Number(frame.timestamp_sec) : null) }
      catch (e) { if (!frame?.thumbnail_data_url) throw e; jpg = await frameFromDataUrl(frame.thumbnail_data_url) }
    } else {
      jpg = await frameFromDataUrl(frame.thumbnail_data_url)
    }
    // Same places as the app (lib/thumbnail.ts): next to the video, else the avatars bucket.
    let publicUrl = null, lastErr = ''
    for (const [bucket, objectPath] of [[BUCKET, `${k.user_id}/${k.id}-thumb.jpg`], ['avatars', `${k.user_id}/kick-thumbs/${k.id}.jpg`]]) {
      const up = await fetch(`${URL_}/storage/v1/object/${bucket}/${objectPath}`, {
        method: 'POST', headers: { ...H, 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: jpg,
      })
      if (up.ok) { publicUrl = `${URL_}/storage/v1/object/public/${bucket}/${objectPath}`; break }
      lastErr = `upload to ${bucket} ${up.status} ${await up.text()}`
    }
    if (!publicUrl) throw new Error(lastErr)
    const patch = await fetch(`${URL_}/rest/v1/kicks?id=eq.${k.id}`, {
      method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ thumbnail_url: publicUrl }),
    })
    if (!patch.ok) throw new Error(`update ${patch.status} ${await patch.text()}`)
    done++
  } catch (e) {
    failed++
    console.error(`  kick ${k.id}: ${e.message}`)
  }
}
fs.rmSync(tmp, { recursive: true, force: true })
console.log(`\nBackfilled ${done} kicks; ${failed} failed; ${counts.none || 0} have no video or frames.`)
