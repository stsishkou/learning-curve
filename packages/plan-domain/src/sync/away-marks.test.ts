import { describe, expect, test } from 'vitest'

import { awayUid } from '../core/away-events'
import { blockedDays } from '../core/blocked-days'
import { applyChange } from '../core/changes'
import type { DayDraft } from '../core/days'
import { applyEdits, emptyEdits } from '../core/edits'
import { PERSONAL_CALENDAR } from '../core/kinds'
import { isSession } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan, itemAt } from '../fixtures'
import { buildICS } from '../ics/ics'
import { readRemote, rowOf, writtenOf, type SyncState } from './calendar-sync'
import { googleBody, remoteOfGoogle } from './google-sync'
import { outlookBody, remoteOfOutlook } from './outlook-sync'

const TZ = fixturePlan.meta.timezone
const dacha: PlanEvent = {
  uid: 'dacha',
  calendar: PERSONAL_CALENDAR,
  title: 'Дача',
  start: '2026-12-19T00:00',
  end: '2026-12-20T00:00',
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
}
const session = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done))
const plan: Plan = { ...fixturePlan, events: [...fixturePlan.events, dacha] }
const personal = itemAt(fixturePlan.calendars.filter((c) => c.id === PERSONAL_CALENDAR))

describe('time away goes out as busy or free with a category; the switches stay private', () => {
  test('a calendar file gives it a category and the planner’s own properties; a session gets neither', () => {
    const out = buildICS(personal, [dacha, { ...dacha, uid: 'trip', dayOff: true }], TZ)
    expect(out).toContain('CATEGORIES:Занято\r\nX-LC-AWAY:busy\r\nX-LC-DAY-OFF:FALSE\r\nX-LC-STUDY:FALSE')
    expect(out).toContain('X-LC-DAY-OFF:TRUE')
    expect(out).toContain('TRANSP:OPAQUE')
    expect(buildICS(personal, [session], TZ)).not.toContain('X-LC-AWAY')
  })

  test('Google keeps the kind and the switches in private properties', () => {
    const body = googleBody(dacha.uid, writtenOf({ ...dacha, study: true }, plan), TZ)
    expect(body.transparency).toBe('opaque')
    expect(body.extendedProperties.private).toEqual({
      lcUid: 'dacha',
      lcAway: 'busy',
      lcDayOff: 'false',
      lcStudy: 'true',
    })
    expect(remoteOfGoogle({ ...body, etag: '"e"' })?.switches).toEqual({ dayOff: false, study: true })
    expect(googleBody(session.uid, writtenOf(session, plan), TZ).extendedProperties.private).toEqual({
      lcUid: session.uid,
    })
  })

  test('Outlook gets a category, busy or free only, and the switches in one property of its own', () => {
    const body = outlookBody(writtenOf(dacha, plan), TZ)
    expect(body).toMatchObject({ showAs: 'busy', categories: ['Занято'] })
    const [property] = body.singleValueExtendedProperties ?? []
    expect(property?.value).toBe('busy;dayOff=false;study=false')
    const read = remoteOfOutlook({ id: 'o1', ...body, subject: body.subject }, () => 'dacha')
    expect(read.switches).toEqual({ dayOff: false, study: false })
    expect(outlookBody(writtenOf(session, plan), TZ)).not.toHaveProperty('categories')
  })

  test('an entry goes out busy and a label free, whatever its switches say; the planner still reads them', () => {
    const days = [
      { id: 'trip', kind: 'vacation', from: '2026-12-16', study: true },
      { id: 'pay', kind: 'note', from: '2026-12-17', study: false },
    ] satisfies DayDraft[]
    const edits = days.reduce(
      (sofar, entry) => applyChange(fixturePlan, sofar, { type: 'day.save', entry }),
      emptyEdits(),
    )
    const shown = applyEdits(fixturePlan, edits).plan
    const trip = itemAt(shown.events.filter((e) => e.uid === awayUid('trip')))
    const pay = itemAt(shown.events.filter((e) => e.uid === awayUid('pay')))
    const ics = buildICS(personal, [trip, pay], TZ)
    expect(ics.match(/TRANSP:\w+/g)).toEqual(['TRANSP:OPAQUE', 'TRANSP:TRANSPARENT'])
    expect(ics).toContain('X-LC-STUDY:TRUE')
    expect(googleBody(trip.uid, writtenOf(trip, shown), TZ).transparency).toBe('opaque')
    expect(googleBody(pay.uid, writtenOf(pay, shown), TZ).transparency).toBe('transparent')
    expect(outlookBody(writtenOf(trip, shown), TZ).showAs).toBe('busy')
    expect(outlookBody(writtenOf(pay, shown), TZ).showAs).toBe('free')
    const blocked = blockedDays(shown)
    expect([blocked.has('2026-12-16'), blocked.has('2026-12-17')]).toEqual([false, true])
  })

  test('switches read back as written propose nothing; one changed in the app proposes it', () => {
    const state: SyncState = { calendars: {}, events: {} }
    state.events[dacha.uid] = rowOf(writtenOf(dacha, plan), 'c', 'id-dacha', 'v1')
    const written = writtenOf(dacha, plan)
    const back = { id: 'id-dacha', uid: dacha.uid, etag: 'v2', cancelled: false, ...written }
    const same = { ...back, switches: { dayOff: false, study: false } }
    expect(readRemote(same, plan, state).kind).toBe('seen')
    const reading = readRemote({ ...back, switches: { dayOff: true, study: false } }, plan, state)
    expect(reading).toMatchObject({
      kind: 'proposal',
      proposals: [{ change: { type: 'event.patch', uid: 'dacha', patch: { dayOff: true } } }],
    })
  })
})
