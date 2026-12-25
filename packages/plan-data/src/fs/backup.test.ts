import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { isSession } from '@lc/plan-domain'
import { EMPTY_FOCUS } from '@lc/plan-domain/focus'
import { noteKeyOf } from '@lc/plan-domain/notes'
import { DEFAULT_PLAN, LOCAL_ACTOR, LOCAL_OWNER, createPlanServices, type PlanPorts } from '@lc/plan-service'
import { createMemoryPorts } from '@lc/plan-service/testing'
import { expect, test } from 'vitest'

import { googleConnector } from '../google'
import { outlookConnector } from '../outlook'
import { bundledPlan, createFsPorts } from './index'

/** The services over the files of `dir`, and over nothing else of the plan's outside world. */
function servicesIn(dir: string, writable = true) {
  const fs = createFsPorts({
    dir,
    busyFeedFromHost: null,
    calendarIds: {},
    connectors: { google: googleConnector, outlook: outlookConnector },
    clientsFromHost: {},
  })
  const memory = createMemoryPorts()
  const ports: PlanPorts = {
    ...memory,
    plans: fs.plans,
    library: fs.library,
    notes: fs.notes,
    focus: fs.focus,
    backup: fs.backup,
    host: { writable: () => writable, publicPlan: null, build: 'abc1234' },
  }
  return { ports, services: createPlanServices(ports) }
}

/** What a person sees of their data: the plan, its history, their notes, plan files and stopwatch. */
async function stateOf({ ports, services }: ReturnType<typeof servicesIn>) {
  const plan = await services.plans.read(LOCAL_ACTOR)
  const notes = await services.notes.list(LOCAL_ACTOR)
  const files = await services.library.list(LOCAL_ACTOR)
  const stored = await ports.plans.get(DEFAULT_PLAN)
  return { plan, notes, files, history: stored?.history, focus: await ports.focus.read(LOCAL_OWNER) }
}

test('a backup taken, the data wiped and the backup restored leaves the same data; a broken one changes nothing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lc-backup-'))
  writeFileSync(join(dir, 'plan.json'), `${JSON.stringify(bundledPlan, null, 2)}\n`)
  // Secrets that sit beside the data: never read, never replaced.
  writeFileSync(join(dir, 'local.json'), '{"google":{"refreshToken":"secret"}}')
  const mine = servicesIn(dir)
  const { services, ports } = mine

  expect(await services.plans.apply(LOCAL_ACTOR, [{ type: 'plan.rename', title: 'Backed up' }])).toMatchObject({
    ok: true,
  })
  const plan = await services.plans.read(LOCAL_ACTOR)
  if (!plan.ok) throw new Error('no plan')
  const first = plan.value.events.find(isSession)
  if (!first) throw new Error('the plan has no session')
  expect(await services.notes.save(LOCAL_ACTOR, noteKeyOf(first), '## Done\n\n- a line', 0)).toMatchObject({ ok: true })
  expect(await services.library.save(LOCAL_ACTOR, { name: 'Kept', plan: plan.value })).toMatchObject({ ok: true })
  expect(await ports.focus.write(LOCAL_OWNER, { ...EMPTY_FOCUS, revision: 1 }, 0)).toMatchObject({ ok: true })
  const before = await stateOf(mine)

  const exported = await services.backup.export(LOCAL_ACTOR)
  if (!exported.ok) throw new Error('export failed')
  const { manifest, files } = exported.value
  expect(manifest).toMatchObject({ format: 1, app: 'abc1234' })
  expect(Object.keys(files)).toContain('edits.json')
  expect(Object.keys(files)).not.toContain('local.json')

  for (const name of readdirSync(dir))
    if (name !== 'local.json') rmSync(join(dir, name), { recursive: true, force: true })
  expect(await stateOf(servicesIn(dir))).not.toEqual(before)

  // A broken backup is refused whole: nothing of it is written.
  const broken = { manifest, files: { ...files, 'edits.json': '{not json' } }
  expect(await servicesIn(dir).services.backup.restore(LOCAL_ACTOR, broken)).toMatchObject({
    ok: false,
    error: { kind: 'invalid' },
  })
  expect(existsSync(join(dir, 'notes.json'))).toBe(false)

  // A reader may not restore.
  expect(await servicesIn(dir, false).services.backup.restore(LOCAL_ACTOR, { manifest, files })).toMatchObject({
    ok: false,
    error: { kind: 'forbidden' },
  })

  const restored = await servicesIn(dir).services.backup.restore(LOCAL_ACTOR, { manifest, files })
  expect(restored).toMatchObject({ ok: true })
  expect(await stateOf(servicesIn(dir))).toEqual(before)
  expect(readFileSync(join(dir, 'local.json'), 'utf8')).toContain('secret')
  expect(readdirSync(dir).filter((name) => name.startsWith('.restore-'))).toEqual([])
})
