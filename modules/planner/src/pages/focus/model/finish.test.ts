import { isSession } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { describe, expect, it } from 'vitest'

import { finishedIn } from './finish'

describe('finishedIn', () => {
  const session = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done))

  it('reads the session Finish logged as done in its minutes, before the host reads the plan again', () => {
    const after = finishedIn(fixturePlan, session.uid, 25)
    expect(after.events.find((e) => e.uid === session.uid)).toMatchObject({ done: true, actual: 25 })
    expect(after.events.filter((e) => e.uid !== session.uid)).toEqual(
      fixturePlan.events.filter((e) => e.uid !== session.uid),
    )
  })

  it('changes nothing once the host has read it again', () => {
    const after = finishedIn(fixturePlan, session.uid, 25)
    expect(finishedIn(after, session.uid, 25)).toEqual(after)
  })
})
