import { GOOGLE_READ_SIGN_IN_SCOPE } from '@lc/plan-domain/sync'
import { describeAccountReader, type SeededEvent } from '@lc/plan-service/testing'
import { afterEach, beforeEach, vi } from 'vitest'

import { FakeGoogle } from './fake-google'
import { googleConnector } from './index'

let google = new FakeGoogle()

beforeEach(() => {
  google = new FakeGoogle()
  google.granted = GOOGLE_READ_SIGN_IN_SCOPE
  vi.stubGlobal('fetch', google.fetch)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const time = (wall: string) => (wall.length === 10 ? { date: wall } : { dateTime: `${wall}:00+03:00` })

const ANSWERS = { accepted: 'accepted', tentative: 'tentative', declined: 'declined', unanswered: 'needsAction' }

/** Who an invitation from another person went to, each with an address, the owner marked `self`. */
function attendeesOf(answer: keyof typeof ANSWERS) {
  return {
    organizer: { email: 'boss@example.com' },
    attendees: [
      { email: 'boss@example.com', organizer: true, responseStatus: 'accepted' },
      { email: 'colleague@example.com', responseStatus: 'declined' },
      { email: 'me@example.com', self: true, responseStatus: ANSWERS[answer] },
    ],
  }
}

/** A seeded event as the person would have made it in Google, on the plan's clock (+03:00). */
function itemOf(event: SeededEvent): Record<string, unknown> {
  return {
    summary: event.title,
    start: time(event.start),
    end: time(event.end),
    ...(event.free ? { transparency: 'transparent' } : {}),
    ...(event.cancelled ? { status: 'cancelled' } : {}),
    ...(event.invitation ? attendeesOf(event.invitation) : {}),
    ...(event.weeklyUntil ? { recurrence: [`RRULE:FREQ=WEEKLY;UNTIL=${event.weeklyUntil.replaceAll('-', '')}`] } : {}),
  }
}

describeAccountReader('Google AccountReader', () =>
  Promise.resolve({
    reader: googleConnector.reader(() => Promise.resolve('access'), 'Europe/Minsk'),
    seed: (calendars) =>
      Promise.resolve(
        calendars.map((calendar) => {
          const id = google.addCalendar(calendar.name, {
            backgroundColor: calendar.color,
            primary: calendar.main,
            shared: calendar.shared,
          })
          for (const event of calendar.events ?? []) google.addEvent(id, itemOf(event))
          return id
        }),
      ),
    drop: (id) => {
      google.dropCalendar(id)
      return Promise.resolve()
    },
  }),
)
