import { parseLocal, toMinsk, type PushDevice } from '@lc/plan-domain'
import { fixtureBase, fixtureNow } from '@lc/plan-domain/fixtures'
import { expect, test } from 'vitest'

import { LOCAL_ACTOR, LOCAL_OWNER } from '../actor'
import { createMemoryPorts, createMemoryPusher } from '../testing'
import { createPlanServices } from './create'

const device = (name: string): Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth' | 'locale' | 'lead'> => ({
  endpoint: `https://push.example/${name}`,
  p256dh: 'p',
  auth: 'a',
  locale: 'en',
  lead: 10,
})

test('a due session sends one push to each device, once, and a device the push service lost is dropped', async () => {
  const start = fixtureBase.events
    .filter((e) => !e.allDay && e.reminder === undefined)
    .map((e) => parseLocal(e.start))
    .find((wall) => wall > fixtureNow)
  if (start === undefined) throw new Error('the fixture has no later session')
  const clock = { wall: start - 11 * 60_000 }
  const pusher = createMemoryPusher()
  const ports = { ...createMemoryPorts({ pusher }), clock: { now: () => clock.wall - toMinsk(0) } }
  const { push } = createPlanServices(ports)

  const saved = await Promise.all(['phone', 'laptop', 'lost/gone'].map((name) => push.save(LOCAL_ACTOR, device(name))))
  expect(saved.every((one) => one.ok)).toBe(true)
  expect(await push.remind(LOCAL_ACTOR)).toEqual({ ok: true, value: 0 })

  clock.wall = start - 9 * 60_000
  expect(await push.remind(LOCAL_ACTOR)).toMatchObject({ ok: true, value: 2 })
  expect(await push.remind(LOCAL_ACTOR)).toEqual({ ok: true, value: 0 })
  expect(pusher.sent.map((one) => one.endpoint).toSorted()).toEqual([
    'https://push.example/laptop',
    'https://push.example/phone',
  ])
  expect(pusher.sent[0]?.body).toMatch(/"time":"\d\d:\d\d".*"locale":"en"/)
  expect(await ports.push.list(LOCAL_OWNER)).toHaveLength(2)

  const bare = createPlanServices(createMemoryPorts())
  expect(await bare.push.status(LOCAL_ACTOR, null)).toEqual({ ok: true, value: { publicKey: null, stored: false } })
  expect(await bare.push.save(LOCAL_ACTOR, device('phone'))).toMatchObject({ ok: false })
  expect(await bare.push.remind(LOCAL_ACTOR)).toEqual({ ok: true, value: 0 })

  const readOnly = createPlanServices(createMemoryPorts({ pusher, writable: false }))
  expect(await readOnly.push.save(LOCAL_ACTOR, device('viewer'))).toMatchObject({
    ok: false,
    error: { kind: 'forbidden' },
  })
})
