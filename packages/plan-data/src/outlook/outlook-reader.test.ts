import { describeAccountReader, type SeededEvent } from '@lc/plan-service/testing'
import { afterEach, beforeEach, vi } from 'vitest'

import { FakeOutlook } from './fake-outlook'
import { outlookConnector } from './index'

const ZONE = 'Belarus Standard Time'
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

let outlook = new FakeOutlook()

beforeEach(() => {
  outlook = new FakeOutlook()
  vi.stubGlobal('fetch', outlook.fetch)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const ANSWERS = {
  accepted: 'accepted',
  tentative: 'tentativelyAccepted',
  declined: 'declined',
  unanswered: 'notResponded',
}

/** Who an invitation from another person went to, each with an address and an answer. */
function attendeesOf(answer: keyof typeof ANSWERS) {
  return {
    isOrganizer: false,
    organizer: { emailAddress: { address: 'boss@example.com' } },
    responseStatus: { response: ANSWERS[answer], time: '2026-12-10T09:00:00Z' },
    attendees: [
      { emailAddress: { address: 'colleague@example.com' }, status: { response: 'declined' } },
      { emailAddress: { address: 'me@example.com' }, status: { response: ANSWERS[answer] } },
    ],
  }
}

/** A seeded event as the person would have made it in Outlook, on the plan's clock. */
function itemOf(event: SeededEvent): Record<string, unknown> {
  const allDay = event.start.length === 10
  const time = (wall: string) => ({ dateTime: `${allDay ? `${wall}T00:00` : wall}:00.0000000`, timeZone: ZONE })
  const weekday = WEEKDAYS[new Date(`${event.start.slice(0, 10)}T00:00:00Z`).getUTCDay()]
  return {
    subject: event.title,
    start: time(event.start),
    end: time(event.end),
    isAllDay: allDay,
    isCancelled: event.cancelled === true,
    showAs: event.free ? 'free' : 'busy',
    ...(event.invitation
      ? attendeesOf(event.invitation)
      : { isOrganizer: true, responseStatus: { response: 'organizer', time: '0001-01-01T00:00:00Z' } }),
    ...(event.weeklyUntil
      ? {
          recurrence: {
            pattern: { type: 'weekly', interval: 1, daysOfWeek: [weekday] },
            range: { type: 'endDate', startDate: event.start.slice(0, 10), endDate: event.weeklyUntil },
          },
        }
      : {}),
  }
}

describeAccountReader('Outlook AccountReader', () =>
  Promise.resolve({
    reader: outlookConnector.reader(() => Promise.resolve('access'), 'Europe/Minsk'),
    seed: (calendars) =>
      Promise.resolve(
        calendars.map((calendar) => {
          const id = outlook.addCalendar(calendar.name, {
            color: calendar.color,
            main: calendar.main,
            shared: calendar.shared === true,
          })
          for (const event of calendar.events ?? []) outlook.addEvent(id, itemOf(event))
          return id
        }),
      ),
    drop: (id) => {
      outlook.removeCalendar(id)
      return Promise.resolve()
    },
  }),
)
