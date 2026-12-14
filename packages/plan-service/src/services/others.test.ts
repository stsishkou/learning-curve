import { DAY, parseLocal } from '@lc/plan-domain'
import { fixtureBase } from '@lc/plan-domain/fixtures'
import * as rebalancing from '@lc/plan-domain/rebalance'
import { parseCalendarSync, type AccountRead } from '@lc/plan-domain/sync'
import { expect, test, vi } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR } from '../actor'
import type { PlanPorts } from '../ports'
import { createMemoryPorts } from '../testing'
import { createPlanServices } from './create'
import { otherBlocks } from './others'

vi.mock('@lc/plan-domain/rebalance', { spy: true })

const at = (wall: string) => parseLocal(wall)

const READ: AccountRead = {
  calendars: [{ id: 'main', name: 'Calendar', color: '#0078d4', main: true }],
  events: {
    main: [
      { title: 'Standup', s: at('2027-06-02T10:00'), e: at('2027-06-02T10:30') },
      { title: 'Lunch', s: at('2027-06-02T13:00'), e: at('2027-06-02T14:00'), free: true },
      { title: 'Conference', s: at('2027-06-03T00:00'), e: at('2027-06-04T00:00'), allDay: true },
    ],
  },
  readAt: 1,
  failed: [],
  gone: [],
}

/** The owner's Outlook shows its default calendar, read as `READ`; `writable: false` makes the plan read-only. */
async function shown(writable = true) {
  const memory = createMemoryPorts({ writable })
  const ports: PlanPorts = {
    ...memory,
    calendarSignIn: {
      ...memory.calendarSignIn,
      connections: () =>
        Promise.resolve([
          { id: 'outlook', provider: 'outlook', account: 'me@work.example', connectedAt: 1, reads: true },
        ]),
    },
  }
  await memory.syncState.saveCalendarSync(DEFAULT_PLAN, 'outlook', {
    ...parseCalendarSync(null),
    choices: { calendars: {}, sendNew: true, saved: true, shown: ['main'] },
  })
  await memory.syncState.saveAccountRead(DEFAULT_PLAN, 'outlook', READ)
  return ports
}

test('placement on the server gets the busy time of the shown calendars untitled; a free event takes none', async () => {
  const ports = await shown()
  expect(await otherBlocks(ports, DEFAULT_PLAN, at('2027-06-01T00:00'), at('2027-06-08T00:00'))).toEqual([
    { title: '', s: at('2027-06-02T10:00'), e: at('2027-06-02T10:30') },
    { title: '', s: at('2027-06-03T00:00'), e: at('2027-06-04T00:00'), allDay: true },
  ])
})

test('a re-balance places around the shown calendars, the owner’s only; a reader’s does not learn of them', async () => {
  const request = rebalancing.parseRebalanceRequest(
    { calendar: 'certs', from: '2027-06-01', target: { mode: 'rhythm', perDay: 1 } },
    fixtureBase,
  )
  const plan = vi.mocked(rebalancing.planRebalance)
  value(await createPlanServices(await shown()).rebalance.rebalance(LOCAL_ACTOR, fixtureBase, request))
  const [, , , busy = []] = plan.mock.lastCall ?? []
  expect(busy.map((b) => b.title)).toEqual(['', ''])
  expect(busy.every((b) => b.s >= at('2027-06-01T00:00') && b.e <= at('2027-06-01T00:00') + 367 * DAY)).toBe(true)

  plan.mockClear()
  value(await createPlanServices(await shown(false)).rebalance.rebalance(LOCAL_ACTOR, fixtureBase, request))
  expect(plan.mock.lastCall?.[3]).toEqual([])
})

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`The call failed: ${JSON.stringify(result.error)}`)
  return result.value
}
