// The pace field's range and step: real hours per hour the page states.
export const PACE_MIN = 0.5
export const PACE_MAX = 3
export const PACE_STEP = 0.05

/** The pace on the field's steps. */
export const roundPace = (pace: number) => Math.round(pace / PACE_STEP) * PACE_STEP

/**
 * The pace as a number field's value, `0.95` and not `0.9500000000000001`: the field wants a point and shows it in
 * the browser's own format.
 */
export const paceValue = (pace: number) => String(Number(roundPace(pace).toFixed(2)))

const numberIn = (text: string) => Number(text.trim().replace(',', '.'))

/** A typed pace inside the field's range, or null. */
export function paceOf(text: string): number | null {
  const pace = numberIn(text)
  return text.trim() && pace >= PACE_MIN && pace <= PACE_MAX ? pace : null
}
