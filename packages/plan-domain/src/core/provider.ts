/** The calendar apps the plan can be kept in. */
export const CALENDAR_PROVIDERS = ['google', 'outlook'] as const

/** One of the calendar apps the plan can be kept in. */
export type CalendarProvider = (typeof CALENDAR_PROVIDERS)[number]

/** Whether a value, such as one read from a file or an address, names a calendar app. */
export const isCalendarProvider = (value: unknown): value is CalendarProvider =>
  CALENDAR_PROVIDERS.some((provider) => provider === value)

const CONNECTION = /^(google|outlook)(?:-[a-z0-9]{6,24})?$/

/**
 * Whether a value names a connection: one signed-in account of a calendar app. The first connection of an app is
 * called by the app's name, which is how the one account an app had before connections is still found; the next ones
 * add a suffix.
 */
export const isConnectionId = (value: unknown): value is string => typeof value === 'string' && CONNECTION.test(value)

/** The calendar app a connection is an account of; null for a value that names no connection. */
export function providerOfConnection(id: string): CalendarProvider | null {
  const app = CONNECTION.exec(id)?.[1]
  return isCalendarProvider(app) ? app : null
}

/** The id of a new connection of `provider`: the app's name while no connection has it, else a suffix of `random`. */
export function newConnectionId(provider: CalendarProvider, taken: readonly string[], random: () => string): string {
  let id: string = provider
  while (taken.includes(id)) id = `${provider}-${random()}`
  return id
}
