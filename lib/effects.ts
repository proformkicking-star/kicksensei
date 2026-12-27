// Small Touches: a short vibration (Android only) and optional sounds (off by default) for the
// score reveal and badge unlocks. Settings live on this device. Sounds are made in the browser
// (Web Audio), so there are no sound files and no outside service.

const VIBRATE_KEY = 'pf-fx-vibrate' // '0' = off; on by default
const SOUND_KEY = 'pf-fx-sound'     // '1' = on; off by default

const ls = () => (typeof window === 'undefined' ? null : window.localStorage)

/** Vibration from a web page works on Android only (iPhones ignore it), so it is offered there only. */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && /Android/i.test(navigator.userAgent)
}
export function vibrationOn(): boolean { try { return ls()?.getItem(VIBRATE_KEY) !== '0' } catch { return true } }
export function soundOn(): boolean { try { return ls()?.getItem(SOUND_KEY) === '1' } catch { return false } }
export function setVibration(on: boolean) { try { ls()?.setItem(VIBRATE_KEY, on ? '1' : '0') } catch {} }
export function setSound(on: boolean) { try { ls()?.setItem(SOUND_KEY, on ? '1' : '0') } catch {}; if (on) primeAudio() }

function buzz(pattern: number | number[]) {
  if (!canVibrate() || !vibrationOn()) return
  try { navigator.vibrate(pattern) } catch {}
}

// ── Sounds ──
let ctx: AudioContext | null = null
function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) { try { ctx = new AC() } catch { return null } }
  return ctx
}
/** Browsers only allow sound after a tap; this wakes the sound player during one. */
export function primeAudio() {
  const c = audio()
  if (c && c.state === 'suspended') c.resume().catch(() => {})
}
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { if (soundOn()) primeAudio() }, { passive: true })
}

function note(c: AudioContext, freq: number, at: number, length: number, peak: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  o.connect(g).connect(c.destination)
  o.start(at)
  o.stop(at + length + 0.05)
}
function play(notes: [freq: number, offset: number, length: number][], peak: number, type?: OscillatorType) {
  if (!soundOn()) return
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') c.resume().catch(() => {})
  const t = c.currentTime + 0.02
  for (const [f, off, len] of notes) note(c, f, t + off, len, peak, type)
}

/** The score has finished revealing: a short buzz and a soft two-note chime. */
export function fxScore() {
  buzz(40)
  play([[659.25, 0, 0.5], [987.77, 0.12, 0.7]], 0.12)
}
/** A badge was unlocked: two quick pulses and a sparkle. */
export function fxBadge() {
  buzz([30, 60, 30])
  play([[1046.5, 0, 0.25], [1318.5, 0.08, 0.25], [1568, 0.16, 0.4], [2093, 0.24, 0.5]], 0.07, 'triangle')
}
