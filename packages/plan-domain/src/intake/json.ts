// Readers take what a page says as `unknown` and keep only what has the expected shape.

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A non-empty string, trimmed; null for anything else. */
export const textOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null

/** A finite number; null for anything else. */
export const numberOf = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

export const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

/** The value at `path` inside nested objects and arrays; undefined where the path breaks. */
export function pick(value: unknown, ...path: (string | number)[]): unknown {
  let at = value
  for (const step of path) {
    if (typeof step === 'number') at = Array.isArray(at) ? at[step] : undefined
    else at = isRecord(at) ? at[step] : undefined
  }
  return at
}

/** `JSON.parse` that answers undefined instead of throwing. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const DURATION = /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/

/** Whole minutes of an ISO 8601 duration such as `PT45M` or `P1DT7H26M19S`; null when it is not one or is zero. */
export function durationMinutes(value: unknown): number | null {
  const match = typeof value === 'string' ? DURATION.exec(value.trim()) : null
  if (!match) return null
  const [, days = '0', hours = '0', minutes = '0', seconds = '0'] = match
  const total = Number(days) * 1440 + Number(hours) * 60 + Number(minutes) + Number(seconds) / 60
  return total > 0 ? Math.round(total) : null
}
