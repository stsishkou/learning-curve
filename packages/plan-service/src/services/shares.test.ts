import { sharedICS, type ShareWords } from '@lc/plan-domain/ics'
import { expect, test } from 'vitest'

import { LOCAL_ACTOR } from '../actor'
import { createMemoryPorts } from '../testing'
import { createPlanServices } from './create'

const words: ShareWords = {
  busy: 'Busy',
  study: 'Study',
  personal: 'Personal',
  kinds: { holiday: 'h', off: 'o', sick: 's', vacation: 'v', note: 'n', busy: 'b' },
}
const fresh = { name: 'Me', study: 'busy', personal: 'busy', locale: 'en' } as const

test('an address opens by its secret alone, until it is given a new one or removed', async () => {
  const { shares } = createPlanServices(createMemoryPorts())
  const added = await shares.save(LOCAL_ACTOR, fresh)
  const [share] = added.ok ? added.value : []
  if (!share) throw new Error('nothing was added')
  expect(share.key).toMatch(/^[0-9a-f]{32}$/)
  expect(await shares.open(share.id)).toMatchObject({ ok: false, error: { kind: 'not-found' } })

  const opened = await shares.open(share.key)
  if (!opened.ok) throw new Error('the address did not open')
  const { plan, uids, revisions } = opened.value
  const ics = sharedICS(plan, opened.value.share, words, uids, revisions)
  expect(ics).toContain('SUMMARY:Busy')
  for (const { uid } of plan.events) expect(ics).not.toContain(uid)

  const changed = await shares.save(LOCAL_ACTOR, { ...fresh, id: share.id, personal: 'none' })
  expect(changed).toMatchObject({ ok: true, value: [{ key: share.key, personal: 'none' }] })

  await shares.renew(LOCAL_ACTOR, share.id)
  expect(await shares.open(share.key)).toMatchObject({ ok: false, error: { kind: 'not-found' } })
  expect(await shares.remove(LOCAL_ACTOR, share.id)).toEqual({ ok: true, value: [] })
})

test('only the owner sees or changes the addresses', async () => {
  const { shares } = createPlanServices(createMemoryPorts())
  expect(await shares.list({ kind: 'anonymous' })).toMatchObject({ ok: false })
  expect(await shares.save({ kind: 'anonymous' }, fresh)).toMatchObject({ ok: false })
  const readOnly = createPlanServices(createMemoryPorts({ writable: false }))
  expect(await readOnly.shares.save(LOCAL_ACTOR, fresh)).toMatchObject({ ok: false, error: { kind: 'forbidden' } })
})
