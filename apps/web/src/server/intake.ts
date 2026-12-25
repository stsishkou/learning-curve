import type { IntakeAnswer } from '@lc/plan-domain/intake'
import { parseIntakeAddress } from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** Reads the course page at the address into a draft for New course; stores nothing. */
export const readCourse = createServerFn({ method: 'GET' })
  .validator(parseIntakeAddress)
  .handler(async ({ data }): Promise<IntakeAnswer> => unwrap(await services.intake.read(actorOf(), data)))
