import type { CalendarAuthError, CalendarConnector, SignInProblem } from '../../ports'

/** What a calendar app's sign-in page sent back to the planner's callback. */
export interface SignInAnswer {
  /** The one-time code of a sign-in that went through */
  readonly code: string | null
  readonly state: string
  /** The app's OAuth `error`, when it refused */
  readonly error: string | null
  /** The app's `error_description` */
  readonly description: string | null
}

/** What the app said when it refused a sign-in, on its page or when the code was exchanged. */
export interface SignInRefusal {
  readonly error: string
  readonly description: string
}

/**
 * How a sign-in to a calendar app ended when it did not connect, as the planner explains it: cancelled on the app's
 * page, access to the calendars left out, the client refused, a reason the app names that the person can fix
 * (`SignInProblem`), or anything else, for which the app's own words are kept. `no-read` is a sign-in asked to read the
 * account's own calendars that came back without reading: the connection kept the sign-in, and syncs as before.
 */
export type CalendarSignInFailure = 'denied' | 'scope' | 'client' | 'no-read' | SignInProblem | 'failed'

const MOST = 400

/**
 * The app's own sentence, as the person may read it: Microsoft follows it with ids only its support can read, from
 * `Trace ID:` on.
 */
export const ownWords = (description: string): string =>
  (description.split(/\s*Trace ID:/)[0] ?? '').replaceAll(/\s+/g, ' ').trim().slice(0, MOST)

/**
 * How a sign-in ended, from what the app said (`refusal`, null when it said nothing) and the reason the sign-in store
 * gave; with the app's words when the planner has no advice of its own for it.
 */
export function signInFailureOf(
  connector: CalendarConnector,
  refusal: SignInRefusal | null,
  reason?: CalendarAuthError['reason'],
): { readonly failure: CalendarSignInFailure; readonly words: string | null } {
  if (refusal?.error === 'access_denied') return { failure: 'denied', words: null }
  const known = refusal && connector.signInProblemOf?.(refusal.error, refusal.description)
  if (known) return { failure: known, words: null }
  if (reason === 'scope' || reason === 'client') return { failure: reason, words: null }
  const words = refusal && (ownWords(refusal.description) || refusal.error)
  return { failure: 'failed', words: words || null }
}
