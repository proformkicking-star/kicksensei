// Shared helper for Claude calls that must return a JSON object.
//
// - Uses the official SDK (automatic retries on 429 / 529 / 5xx with backoff).
// - Asks for schema-constrained output (output_config.format), so the model
//   can't answer in prose.
// - Still parses defensively (code fences, text around the JSON) and validates
//   required fields, in case anything slips through.
// - Logs the full API error, or the raw response text + stop_reason + usage,
//   whenever a call fails. Search Vercel logs for "ai_call_failed".
import Anthropic from '@anthropic-ai/sdk'

export const RATINGS = ['Good', 'Needs work', 'Fix this'] as const
export type Rating = (typeof RATINGS)[number]

export type AIErrorCode = 'rate_limited' | 'upstream_error' | 'invalid_json'
export type AIResult<T> =
  | { ok: true; value: T }
  | { ok: false; errorCode: AIErrorCode }

const RAW_LOG_LIMIT = 4000

export async function callClaudeJSON<T>(opts: {
  route: string
  apiKey: string
  model: string
  maxTokens: number
  content: Anthropic.ContentBlockParam[]
  /** System prompt. Sent as one cached block, so keep it identical across calls. */
  system?: string
  schema: Record<string, unknown>
  /** Return the cleaned value, or a string describing why it's invalid. */
  validate: (value: any) => T | string
  meta?: Record<string, unknown>
  /** Extra request fields, e.g. thinking / output_config.effort. */
  extra?: Record<string, unknown>
}): Promise<AIResult<T>> {
  const { route, model, meta } = opts
  const client = new Anthropic({ apiKey: opts.apiKey, maxRetries: 3, timeout: 60_000 })

  const { output_config: extraOutputConfig, ...extra } = (opts.extra ?? {}) as { output_config?: Record<string, unknown> }
  const started = Date.now()
  let msg: Anthropic.Message & { _request_id?: string | null }
  try {
    msg = await client.messages.create({
      model,
      max_tokens: opts.maxTokens,
      ...(opts.system ? { system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }] } : {}),
      messages: [{ role: 'user', content: opts.content }],
      ...extra,
      output_config: { ...extraOutputConfig, format: { type: 'json_schema', schema: opts.schema } },
    } as Anthropic.MessageCreateParamsNonStreaming)
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      console.error(JSON.stringify({
        event: 'ai_call_failed', reason: 'api_error', route, model, ...meta,
        status: err.status, requestId: err.requestID, error: err.error ?? err.message,
      }))
      const busy = err instanceof Anthropic.RateLimitError || err.status === 529
      return { ok: false, errorCode: busy ? 'rate_limited' : 'upstream_error' }
    }
    console.error(JSON.stringify({ event: 'ai_call_failed', reason: 'network_or_unknown', route, model, ...meta, error: String(err) }))
    return { ok: false, errorCode: 'upstream_error' }
  }

  const text = msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map(b => b.text)
    .join('')

  const logFailure = (reason: string) => console.error(JSON.stringify({
    event: 'ai_call_failed', reason, route, model, ...meta,
    requestId: msg._request_id, stopReason: msg.stop_reason, usage: msg.usage,
    blockTypes: msg.content.map(b => b.type),
    rawText: text.length > RAW_LOG_LIMIT ? text.slice(0, RAW_LOG_LIMIT) + `…[+${text.length - RAW_LOG_LIMIT} chars]` : text,
  }))

  if (msg.stop_reason === 'max_tokens') { logFailure('truncated_max_tokens'); return { ok: false, errorCode: 'invalid_json' } }
  if (msg.stop_reason === 'refusal') { logFailure('refusal'); return { ok: false, errorCode: 'invalid_json' } }

  const parsed = extractFirstJSONObject(text)
  if (parsed === undefined) { logFailure('no_json_object'); return { ok: false, errorCode: 'invalid_json' } }

  const validated = opts.validate(parsed)
  if (typeof validated === 'string') { logFailure(`validation: ${validated}`); return { ok: false, errorCode: 'invalid_json' } }

  console.log(JSON.stringify({
    event: 'ai_call_ok', route, model, ...meta, stopReason: msg.stop_reason, durationMs: Date.now() - started,
    inputTokens: msg.usage.input_tokens, cacheReadTokens: msg.usage.cache_read_input_tokens, cacheWriteTokens: msg.usage.cache_creation_input_tokens, outputTokens: msg.usage.output_tokens, maxTokens: opts.maxTokens,
  }))
  return { ok: true, value: validated }
}

/**
 * Strips markdown code fences and returns the first complete, parseable JSON
 * object in the text (ignores any prose before/after it). undefined if none.
 */
export function extractFirstJSONObject(raw: string): any | undefined {
  const text = raw.replace(/```(?:json)?/gi, '')
  for (let start = text.indexOf('{'); start !== -1; start = text.indexOf('{', start + 1)) {
    let depth = 0, inString = false, escaped = false
    for (let i = start; i < text.length; i++) {
      const c = text[i]
      if (inString) {
        if (escaped) escaped = false
        else if (c === '\\') escaped = true
        else if (c === '"') inString = false
        continue
      }
      if (c === '"') inString = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) {
        try { return JSON.parse(text.slice(start, i + 1)) } catch { break }
      }
    }
  }
  return undefined
}

// ─── Validation helpers ───────────────────────────────────────────────────────
export function nonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

/** Case/spacing-tolerant rating match ("needs Work" -> "Needs work"). */
export function normalizeRating(v: unknown): Rating | null {
  if (typeof v !== 'string') return null
  const k = v.trim().toLowerCase().replace(/\s+/g, ' ')
  return RATINGS.find(r => r.toLowerCase() === k) ?? null
}
