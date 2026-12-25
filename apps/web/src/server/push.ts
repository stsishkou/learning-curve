import { parsePushEndpoint, parsePushInput, type PushStatus } from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

const optionalEndpoint = (input: unknown): string | null => (input === null ? null : parsePushEndpoint(input))

/** Whether this host offers reminders with the app closed to the caller, and whether the device is kept. */
export const getPushStatus = createServerFn({ method: 'GET' })
  .validator(optionalEndpoint)
  .handler(async ({ data }): Promise<PushStatus> => unwrap(await services.push.status(actorOf(), data)))

/** Keeps this device, or changes the language and lead of its reminders. */
export const savePush = createServerFn({ method: 'POST' })
  .validator(parsePushInput)
  .handler(async ({ data }): Promise<void> => unwrap(await services.push.save(actorOf(), data)))

export const removePush = createServerFn({ method: 'POST' })
  .validator(parsePushEndpoint)
  .handler(async ({ data }): Promise<void> => unwrap(await services.push.remove(actorOf(), data)))
