import { DAY, parseLocal } from '@lc/plan-domain'
import type { AccountCalendar, AccountEvent } from '@lc/plan-domain/sync'

import type { AccountReader } from '../ports'
import type { AccountWorld, SeededCalendar, SeededEvent } from './contracts/account-reader'

const msOf = (wall: string) => parseLocal(wall.length === 10 ? `${wall}T00:00` : wall)

/** Every occurrence of a seeded event: itself, or each week of its series. */
function occurrences(event: SeededEvent): AccountEvent[] {
  if (event.cancelled || event.invitation === 'declined') return []
  const allDay = event.start.length === 10
  const first: AccountEvent = { title: event.title, s: msOf(event.start), e: msOf(event.end) }
  if (allDay) first.allDay = true
  if (event.free) first.free = true
  if (!event.weeklyUntil) return [first]
  const last = msOf(event.weeklyUntil) + DAY
  const all: AccountEvent[] = []
  for (let shift = 0; first.s + shift < last; shift += 7 * DAY) {
    all.push({ ...first, s: first.s + shift, e: first.e + shift })
  }
  return all
}

/**
 * An account held in memory, as an `AccountWorld`: its calendars and their events as seeded, read back the way the
 * `AccountReader` contract says. For the contract's own tests and for use cases that read an account.
 */
export function createMemoryAccount(): AccountWorld & { readonly fail: (error: Error | null) => void } {
  const calendars = new Map<string, SeededCalendar>()
  let made = 0
  let failure: Error | null = null
  const answer = <T>(work: () => T): Promise<T> => (failure ? Promise.reject(failure) : Promise.resolve(work()))

  const reader: AccountReader = {
    calendars: () =>
      answer(() =>
        [...calendars]
          .filter(([, c]) => !c.shared)
          .map(([id, c]): AccountCalendar => ({ id, name: c.name, color: c.color ?? null, main: c.main === true })),
      ),
    events: (id, from, to) =>
      answer(() => {
        const calendar = calendars.get(id)
        if (!calendar) return 'missing'
        return (calendar.events ?? [])
          .flatMap(occurrences)
          .filter((e) => e.s < to && e.e > from)
          .toSorted((a, b) => a.s - b.s)
      }),
  }

  return {
    reader,
    seed: (seeded) =>
      Promise.resolve(
        seeded.map((calendar) => {
          made += 1
          const id = `calendar-${made}`
          calendars.set(id, structuredClone(calendar))
          return id
        }),
      ),
    drop: (id) => {
      calendars.delete(id)
      return Promise.resolve()
    },
    /** Makes every call reject with `error` until it is given null */
    fail: (error) => {
      failure = error
    },
  }
}
