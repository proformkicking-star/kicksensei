// Server-side protection against repeat analysis requests (each one is a paid AI call).
//
// - One analysis at a time per athlete: a second request while one is running gets 409.
// - An identical request (same frames and settings) within 10 minutes gets the earlier
//   result back, without a new AI call and without counting another analysis.
//
// Kept in the server's memory: it protects against double taps and retries reaching the
// same server instance, which is the usual case. It is not a hard guarantee across
// instances, and it never blocks a different kick.
import { createHash } from 'crypto'

const IN_FLIGHT_MAX_MS = 5 * 60 * 1000
const RECENT_TTL_MS = 10 * 60 * 1000
const RECENT_MAX = 200

const inFlight = new Map<string, number>()
const recent = new Map<string, { at: number; body: unknown; headers: Record<string, string> }>()

/** Fingerprint of the parts of a request that decide the result. */
export function requestFingerprint(userId: string, parts: unknown): string {
  return createHash('sha256').update(userId).update('\n').update(JSON.stringify(parts ?? null)).digest('hex')
}

/** true = this athlete may start an analysis now (and it is marked as running). */
export function startAnalysis(userId: string): boolean {
  const started = inFlight.get(userId)
  if (started !== undefined && Date.now() - started < IN_FLIGHT_MAX_MS) return false
  inFlight.set(userId, Date.now())
  return true
}

export function finishAnalysis(userId: string) {
  inFlight.delete(userId)
}

export function recentResult(fingerprint: string) {
  const hit = recent.get(fingerprint)
  if (!hit) return null
  if (Date.now() - hit.at > RECENT_TTL_MS) { recent.delete(fingerprint); return null }
  return hit
}

export function rememberResult(fingerprint: string, body: unknown, headers: Record<string, string>) {
  recent.set(fingerprint, { at: Date.now(), body, headers })
  if (recent.size > RECENT_MAX) {
    const oldest = recent.keys().next().value
    if (oldest !== undefined) recent.delete(oldest)
  }
}
