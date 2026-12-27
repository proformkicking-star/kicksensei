// Share Cards: story-size images (1080 x 1920) drawn on the phone with a canvas. Nothing is
// uploaded. Only what's listed here is drawn: never age, state, school, email or phone; the
// athlete's name and photo only when they switch them on.
import type { BadgeCategory } from '@/lib/badges'

export const CARD_W = 1080
export const CARD_H = 1920

const BG = '#0A0A0F'
const TEAL = '#2EC4C6'
const TEAL_DEEP = '#1BA5A8'
const GOLD = '#D4A017'
const GOLD_BRIGHT = '#E8B92E'
const TEXT = '#FFFFFF'
const TEXT_2 = '#A3ABB3'

export type Person = { name: string | null; photo: HTMLImageElement | null }

export type ShareContent =
  | { type: 'score'; rating: number; level: string; stats: { label: string; value: number | null; change?: number | null }[]; chart?: number[] }
  | { type: 'badge'; label: string; description: string; category: BadgeCategory; color: string; glow: string }
  | { type: 'thenNow'; then: Frame; now: Frame }
export type Frame = { src: string; date: string; score: number | null }

type Fonts = { display: string; num: string; body: string }

/** The app's real font names (next/font gives them generated names). */
function fonts(): Fonts {
  const probe = (v: string) => {
    const el = document.createElement('span')
    el.style.fontFamily = `var(${v})`
    document.body.appendChild(el)
    const f = getComputedStyle(el).fontFamily
    el.remove()
    return f || 'sans-serif'
  }
  return { display: probe('--font-display'), num: probe('--font-num'), body: probe('--font-body') }
}

export function loadImage(src: string, cors = false): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

const BADGE_PATHS: Record<BadgeCategory | 'secret', (c: string) => string> = {
  kicks: c => `<g fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/></g>`,
  ovr: c => `<polygon fill="${c}" stroke="${c}" stroke-width="1.2" stroke-linejoin="round" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>`,
  secret: c => `<polygon fill="${c}" stroke="${c}" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>`,
  technique: c => `<g fill="none" stroke="${c}" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2" fill="${c}"/></g>`,
}
const badgeImage = (category: BadgeCategory, color: string) =>
  loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24">${BADGE_PATHS[category](color)}</svg>`))

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: 'center' | 'left' = 'center') {
  const chars = Array.from(text)
  const width = chars.reduce((s, ch) => s + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1)
  let cx = align === 'center' ? x - width / 2 : x
  ctx.textAlign = 'left'
  for (const ch of chars) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + spacing }
}

/** "ProForm AI Lab" wordmark (chrome / gold / teal), centred at y, and the website under it. */
function logo(ctx: CanvasRenderingContext2D, f: Fonts, y: number) {
  const size = 104
  ctx.font = `italic 900 ${size}px ${f.display}`
  ctx.textBaseline = 'alphabetic'
  const parts: [string, [string, string, string]][] = [
    ['ProForm', ['#FFFFFF', '#D9DDE2', '#9AA2AA']], ['AI', ['#F7D774', '#D4A017', '#A87A0A']], ['Lab', ['#7FE3E5', '#2EC4C6', '#138487']],
  ]
  const total = parts.reduce((s, [t]) => s + ctx.measureText(t).width, 0)
  let x = CARD_W / 2 - total / 2
  ctx.textAlign = 'left'
  for (const [t, [a, b, c]] of parts) {
    const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y)
    g.addColorStop(0, a); g.addColorStop(0.58, b); g.addColorStop(1, c)
    ctx.fillStyle = g
    ctx.fillText(t, x, y)
    x += ctx.measureText(t).width
  }
  ctx.font = `600 34px ${f.body}`
  ctx.fillStyle = TEXT_2
  spaced(ctx, 'proformailab.app', CARD_W / 2, y + 62, 3)
}

function background(ctx: CanvasRenderingContext2D, art: HTMLImageElement | null) {
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  const glow = ctx.createRadialGradient(CARD_W / 2, 0, 0, CARD_W / 2, 0, 1200)
  glow.addColorStop(0, 'rgba(27,165,168,0.22)'); glow.addColorStop(1, 'rgba(27,165,168,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  if (art) {
    const w = 980, h = w * (art.height / art.width)
    ctx.globalAlpha = 0.16
    ctx.drawImage(art, (CARD_W - w) / 2, (CARD_H - h) / 2 + 60, w, h)
    ctx.globalAlpha = 1
  }
  // Thin gold frame
  ctx.strokeStyle = 'rgba(212,160,23,0.55)'
  ctx.lineWidth = 4
  roundRect(ctx, 36, 36, CARD_W - 72, CARD_H - 72, 44)
  ctx.stroke()
}

/** Name and/or photo, only if switched on. Returns the height used. */
function person(ctx: CanvasRenderingContext2D, f: Fonts, p: Person, y: number): number {
  if (!p.name && !p.photo) return 0
  const r = 78
  if (p.photo) {
    const cx = CARD_W / 2, cy = y + r
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip()
    const s = Math.max((2 * r) / p.photo.width, (2 * r) / p.photo.height)
    ctx.drawImage(p.photo, cx - (p.photo.width * s) / 2, cy - (p.photo.height * s) / 2, p.photo.width * s, p.photo.height * s)
    ctx.restore()
    ctx.strokeStyle = GOLD; ctx.lineWidth = 7
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke()
  }
  let used = p.photo ? 2 * r + 16 : 0
  if (p.name) {
    let size = 76
    ctx.font = `italic 900 ${size}px ${f.display}`
    while (ctx.measureText(p.name).width > CARD_W - 200 && size > 44) { size -= 4; ctx.font = `italic 900 ${size}px ${f.display}` }
    ctx.fillStyle = TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    ctx.fillText(p.name, CARD_W / 2, y + used + size * 0.9)
    used += size + 10
  }
  return used
}

function label(ctx: CanvasRenderingContext2D, f: Fonts, text: string, y: number, color = GOLD_BRIGHT) {
  ctx.font = `800 40px ${f.body}`
  ctx.fillStyle = color
  ctx.textBaseline = 'alphabetic'
  spaced(ctx, text.toUpperCase(), CARD_W / 2, y, 9)
}

function footer(ctx: CanvasRenderingContext2D, f: Fonts, text: string) {
  ctx.font = `500 30px ${f.body}`
  ctx.fillStyle = 'rgba(163,171,179,0.8)'
  ctx.textAlign = 'center'
  ctx.fillText(text, CARD_W / 2, CARD_H - 92)
}

function drawScore(ctx: CanvasRenderingContext2D, f: Fonts, c: Extract<ShareContent, { type: 'score' }>, top: number, compact: boolean) {
  label(ctx, f, 'My ProForm Rating', top + 40)
  const r = compact ? 170 : 220, cy = top + 90 + r
  ctx.fillStyle = 'rgba(11,34,38,0.92)'
  ctx.beginPath(); ctx.arc(CARD_W / 2, cy, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = TEAL_DEEP; ctx.lineWidth = 18
  ctx.beginPath(); ctx.arc(CARD_W / 2, cy, r, 0, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = GOLD; ctx.lineWidth = 10
  ctx.beginPath(); ctx.arc(CARD_W / 2, cy, r + 18, 0, Math.PI * 2); ctx.stroke()
  ctx.font = `800 ${compact ? 180 : 230}px ${f.num}`
  ctx.fillStyle = TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(String(c.rating), CARD_W / 2, cy + 8)
  ctx.textBaseline = 'alphabetic'
  ctx.font = `italic 900 84px ${f.display}`
  ctx.fillStyle = GOLD_BRIGHT
  ctx.fillText(c.level, CARD_W / 2, cy + r + 120)

  // Stat bars
  let y = cy + r + 220
  for (const s of c.stats) {
    ctx.font = `800 36px ${f.body}`; ctx.fillStyle = TEXT_2; ctx.textAlign = 'left'
    spaced(ctx, s.label.toUpperCase(), 130, y, 5, 'left')
    ctx.font = `800 58px ${f.num}`; ctx.fillStyle = TEXT; ctx.textAlign = 'right'
    ctx.fillText(s.value === null ? 'Building' : String(s.value), CARD_W - 130, y + 4)
    if (typeof s.change === 'number' && s.change !== 0 && s.value !== null) {
      const w = ctx.measureText(String(s.value)).width
      ctx.font = `800 34px ${f.body}`; ctx.fillStyle = s.change > 0 ? '#4ADE80' : TEXT_2
      ctx.fillText(`${s.change > 0 ? '+' : ''}${s.change}`, CARD_W - 150 - w, y)
    }
    const by = y + 26, bw = CARD_W - 260
    ctx.fillStyle = 'rgba(255,255,255,0.09)'; roundRect(ctx, 130, by, bw, 18, 9); ctx.fill()
    if (s.value !== null) {
      const g = ctx.createLinearGradient(130, 0, 130 + bw, 0)
      g.addColorStop(0, TEAL_DEEP); g.addColorStop(0.7, TEAL); g.addColorStop(1, GOLD_BRIGHT)
      ctx.fillStyle = g; roundRect(ctx, 130, by, Math.max(18, (bw * Math.min(100, s.value)) / 100), 18, 9); ctx.fill()
    }
    y += compact ? 105 : 120
  }
  if (c.stats.some(s => typeof s.change === 'number' && s.change !== 0 && s.value !== null)) {
    ctx.font = `500 28px ${f.body}`; ctx.fillStyle = TEXT_2; ctx.textAlign = 'center'
    ctx.fillText('Change over the last 30 days', CARD_W / 2, y - 30)
  }

  // Rating chart
  const pts = c.chart ?? []
  // Only when there's room above the footer.
  if (pts.length >= 2 && y + 264 < CARD_H - 140) {
    const x0 = 150, x1 = CARD_W - 150, y0 = y + 30, y1 = y + 200
    const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1
    const px = (i: number) => x0 + ((x1 - x0) * i) / (pts.length - 1)
    const py = (v: number) => max === min ? (y0 + y1) / 2 : y1 - ((v - min) / span) * (y1 - y0)
    ctx.strokeStyle = GOLD_BRIGHT; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.beginPath(); pts.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v)))); ctx.stroke()
    ctx.fillStyle = GOLD_BRIGHT
    ctx.beginPath(); ctx.arc(px(pts.length - 1), py(pts[pts.length - 1]), 14, 0, Math.PI * 2); ctx.fill()
    ctx.font = `600 28px ${f.body}`; ctx.fillStyle = TEXT_2; ctx.textAlign = 'center'
    ctx.fillText('ProForm Rating, day by day', CARD_W / 2, y1 + 64)
  }
}

async function drawBadge(ctx: CanvasRenderingContext2D, f: Fonts, c: Extract<ShareContent, { type: 'badge' }>, top: number) {
  label(ctx, f, 'Badge unlocked', top + 40)
  const cy = top + 400, r = 250
  const glow = ctx.createRadialGradient(CARD_W / 2, cy, r * 0.6, CARD_W / 2, cy, r * 1.7)
  glow.addColorStop(0, c.glow); glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow; ctx.fillRect(0, cy - r * 2, CARD_W, r * 4)
  ctx.fillStyle = 'rgba(15,15,15,0.92)'
  ctx.beginPath(); ctx.arc(CARD_W / 2, cy, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = c.color; ctx.lineWidth = 8
  ctx.beginPath(); ctx.arc(CARD_W / 2, cy, r, 0, Math.PI * 2); ctx.stroke()
  const icon = await badgeImage(c.category, c.color)
  if (icon) ctx.drawImage(icon, CARD_W / 2 - 130, cy - 130, 260, 260)
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
  let size = 120
  ctx.font = `italic 900 ${size}px ${f.display}`
  while (ctx.measureText(c.label).width > CARD_W - 180 && size > 70) { size -= 6; ctx.font = `italic 900 ${size}px ${f.display}` }
  ctx.fillStyle = TEXT
  ctx.fillText(c.label, CARD_W / 2, cy + r + 170)
  ctx.font = `500 46px ${f.body}`; ctx.fillStyle = TEXT_2
  ctx.fillText(c.description, CARD_W / 2, cy + r + 250)
}

async function drawThenNow(ctx: CanvasRenderingContext2D, f: Fonts, c: Extract<ShareContent, { type: 'thenNow' }>, top: number) {
  label(ctx, f, 'Then vs Now', top + 40)
  const [a, b] = await Promise.all([loadImage(c.then.src), loadImage(c.now.src)])
  const w = CARD_W - 200
  const avail = (CARD_H - top - 420) / 2 - 90
  let y = top + 100
  for (const [tag, fr, img, color] of [['Then', c.then, a, TEXT_2], ['Now', c.now, b, GOLD_BRIGHT]] as const) {
    const h = img ? Math.min(avail, (w * img.height) / img.width) : avail * 0.7
    const iw = img ? Math.min(w, (h * img.width) / img.height) : w
    const x = (CARD_W - iw) / 2
    ctx.save(); roundRect(ctx, x, y, iw, h, 28); ctx.clip()
    ctx.fillStyle = '#000'; ctx.fillRect(x, y, iw, h)
    if (img) ctx.drawImage(img, x, y, iw, h)
    ctx.restore()
    ctx.strokeStyle = color === GOLD_BRIGHT ? GOLD : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 5
    roundRect(ctx, x, y, iw, h, 28); ctx.stroke()
    const ty = y + h + 66
    ctx.font = `800 44px ${f.body}`; ctx.fillStyle = color
    spaced(ctx, tag.toUpperCase(), x, ty, 6, 'left')
    ctx.font = `600 40px ${f.body}`; ctx.fillStyle = TEXT_2; ctx.textAlign = 'right'
    ctx.fillText([fr.date, fr.score !== null ? `Form ${fr.score}` : null].filter(Boolean).join(' · '), x + iw, ty)
    y = ty + 60
  }
}

/** Draws the card; returns the canvas. */
export async function drawShareCard(content: ShareContent, p: Person): Promise<HTMLCanvasElement> {
  try { await document.fonts.ready } catch {}
  const f = fonts()
  // Make sure the weights used are loaded before drawing (canvas won't wait for them).
  await Promise.all([`italic 900 80px ${f.display}`, `800 80px ${f.num}`, `800 40px ${f.body}`, `600 40px ${f.body}`, `500 40px ${f.body}`]
    .map(s => document.fonts?.load(s).catch(() => null)))
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W; canvas.height = CARD_H
  const ctx = canvas.getContext('2d')!
  background(ctx, await loadImage('/art/kicker.webp'))
  logo(ctx, f, 210)
  const used = person(ctx, f, p, 340)
  const top = 340 + (used ? used + 50 : 40)
  if (content.type === 'score') drawScore(ctx, f, content, top, used > 0)
  else if (content.type === 'badge') await drawBadge(ctx, f, content, top + 60)
  else await drawThenNow(ctx, f, content, top)
  footer(ctx, f, content.type === 'badge' ? 'Earned on ProForm AI Lab' : 'ProForm scores rate kicking technique, from AI analysis of my kicks')
  return canvas
}
