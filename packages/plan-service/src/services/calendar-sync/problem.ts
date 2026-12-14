import { CalendarAuthError, CalendarNameTaken, type CalendarConnector } from '../../ports'

/** What stopped a round or a read, as the planner explains it: a `CalendarProblem`, or the app's own words. */
export function problemOf(
  connector: CalendarConnector,
  err: unknown,
): { error: string; calendar?: string | undefined } {
  if (err instanceof CalendarAuthError && (err.reason === 'reconnect' || err.reason === 'client')) {
    return { error: err.reason }
  }
  if (err instanceof CalendarNameTaken) return { error: 'name-taken', calendar: err.calendar }
  const known = connector.problemOf(err)
  if (known) return { error: known }
  // `fetch` without a network, and a call that ran out of time.
  if (err instanceof Error && (err.message === 'fetch failed' || err.name === 'TimeoutError')) {
    return { error: 'offline' }
  }
  return { error: err instanceof Error ? err.message : String(err) }
}
