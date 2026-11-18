#!/usr/bin/env node
// Rescore saved kicks so their score/OVR is purely technique (no distance/power).
//
//   node scripts/rescore-kicks-technique.mjs                       # dry run: report only
//   node scripts/rescore-kicks-technique.mjs --apply --backup FILE # back up, then update
//   node scripts/rescore-kicks-technique.mjs --restore FILE        # undo from a backup
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_KEY (env or .env.local).
//
// Only kicks scored by the old code are touched (they have analysis.powerScore,
// or no techniqueScore), so re-running is safe. Each phase's old 0-100 value is
// mapped proportionally from the old rating band into the new one (keeps a
// high "Good" high), then score = ovr = techniqueScore and powerScore is removed.
import fs from 'node:fs'

const args = process.argv.slice(2)
const flag = name => { const i = args.indexOf(name); return i === -1 ? null : (args[i + 1] ?? '') }
const APPLY = args.includes('--apply')
const BACKUP = flag('--backup')
const RESTORE = flag('--restore')

const fileEnv = fs.existsSync('.env.local')
  ? Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split('\n').filter(l => /^[A-Z_]+=/.test(l))
      .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')] }))
  : {}
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_KEY || fileEnv.SUPABASE_SERVICE_KEY
if (!URL_ || !KEY) { console.error('Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_KEY'); process.exit(1) }
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }

// Rating bands: [min, max]. NEW must match ratingToAttr in app/api/analyze/route.ts.
const OLD = { 'Good': [75, 88], 'Needs work': [55, 72], 'Fix this': [35, 54] }
const NEW = { 'Good': [80, 97], 'Needs work': [60, 79], 'Fix this': [35, 59] }
const PHASES = [['approach', 'approachAttr'], ['plantFoot', 'plantAttr'], ['hipRotation', 'hipAttr'], ['followThrough', 'followAttr'], ['contactTiming', 'contactAttr']]

function normRating(r) {
  const k = String(r ?? '').trim().toLowerCase()
  return Object.keys(NEW).find(x => x.toLowerCase() === k) ?? 'Needs work'
}
function mapAttr(rating, oldVal) {
  const [nMin, nMax] = NEW[rating], [oMin, oMax] = OLD[rating]
  if (typeof oldVal !== 'number' || oldVal < oMin || oldVal > oMax) return Math.round((nMin + nMax) / 2)
  return Math.round(nMin + (oldVal - oMin) * (nMax - nMin) / (oMax - oMin))
}
function rescore(analysis) {
  const a = { ...analysis }
  const vals = PHASES.map(([phase, attrKey]) => {
    const v = mapAttr(normRating(a[phase]?.rating), a[attrKey])
    a[attrKey] = v
    return v
  })
  a.techniqueScore = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
  a.score = a.techniqueScore
  a.ovr = a.techniqueScore
  delete a.powerScore
  return a
}
const needsRescore = k => k.analysis && typeof k.analysis === 'object' &&
  (k.analysis.powerScore !== undefined || typeof k.analysis.techniqueScore !== 'number')

// Player OVR + tier, mirroring lib/kicker.ts (technique-only version).
function ovrOf(kicks) {
  if (!kicks.length) return 60
  const best = []
  for (const t of ['Field goal', 'Kickoff', 'Punt']) {
    const ks = kicks.filter(k => k.kick_type === t)
    if (ks.length) best.push(ks.reduce((b, k) => k.score > b.score ? k : b))
  }
  const use = best.length ? best : kicks
  return Math.min(97, Math.round(use.reduce((s, k) => s + k.score, 0) / use.length))
}
const tier = o => o >= 90 ? 'Legend' : o >= 85 ? 'Elite+' : o >= 80 ? 'Elite' : o >= 75 ? 'Starter' : o >= 65 ? 'Developing' : 'Prospect'

async function fetchAllKicks() {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${URL_}/rest/v1/kicks?select=id,user_id,kick_type,distance,score,analysis&order=id`, { headers: { ...H, Range: `${from}-${from + 999}` } })
    if (!r.ok) throw new Error(`fetch kicks ${r.status} ${await r.text()}`)
    const page = await r.json(); rows.push(...page)
    if (page.length < 1000) return rows
  }
}
async function patchKick(id, body) {
  const r = await fetch(`${URL_}/rest/v1/kicks?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`patch ${id}: ${r.status} ${await r.text()}`)
}
async function inBatches(items, n, fn) {
  let done = 0
  for (let i = 0; i < items.length; i += n) {
    await Promise.all(items.slice(i, i + n).map(fn))
    done += Math.min(n, items.length - i)
    if (done % 100 < n || done === items.length) process.stdout.write(`  ${done}/${items.length}\r`)
  }
  process.stdout.write('\n')
}

// ── Restore ──
if (RESTORE) {
  const backup = JSON.parse(fs.readFileSync(RESTORE, 'utf8'))
  console.log(`Restoring ${backup.length} kicks from ${RESTORE} ...`)
  await inBatches(backup, 10, k => patchKick(k.id, { score: k.score, analysis: k.analysis }))
  console.log('Restore complete.')
  process.exit(0)
}

// ── Plan ──
const kicks = await fetchAllKicks()
const targets = kicks.filter(needsRescore)
const updated = new Map(targets.map(k => { const a = rescore(k.analysis); return [k.id, { score: a.score, analysis: a }] }))
const after = kicks.map(k => updated.has(k.id) ? { ...k, score: updated.get(k.id).score } : k)

const byUser = (list) => list.reduce((m, k) => ((m[k.user_id] ??= []).push(k), m), {})
const before = byUser(kicks), aft = byUser(after)
const tiers = {}; let up = 0, down = 0
for (const uid of Object.keys(before)) {
  const o = ovrOf(before[uid]), n = ovrOf(aft[uid])
  if (n > o) up++; else if (n < o) down++
  const key = `${tier(n)}`; tiers[key] = (tiers[key] ?? 0) + 1
}
const diffs = targets.map(k => updated.get(k.id).score - k.score)
console.log(`kicks: ${kicks.length} | to rescore: ${targets.length} | already technique-only: ${kicks.length - targets.length}`)
if (targets.length) console.log(`per-kick score change: avg ${(diffs.reduce((a, b) => a + b, 0) / diffs.length).toFixed(1)}, min ${Math.min(...diffs)}, max ${Math.max(...diffs)}`)
console.log(`users: ${Object.keys(before).length} | OVR (new formula) vs old stored scores: up ${up}, down ${down}`)
console.log('tiers after rescore:', tiers)

if (!APPLY) { console.log('\nDry run only. Re-run with --apply --backup <file> to update.'); process.exit(0) }
if (!BACKUP) { console.error('--apply requires --backup <file>'); process.exit(1) }
if (fs.existsSync(BACKUP)) { console.error(`Backup file already exists: ${BACKUP}`); process.exit(1) }

// ── Apply ──
fs.writeFileSync(BACKUP, JSON.stringify(targets.map(k => ({ id: k.id, score: k.score, analysis: k.analysis }))))
console.log(`\nBacked up ${targets.length} kicks to ${BACKUP}`)
await inBatches(targets, 10, k => patchKick(k.id, updated.get(k.id)))

const check = (await fetchAllKicks()).filter(needsRescore).length
console.log(`Done. Kicks still needing rescore: ${check}`)
