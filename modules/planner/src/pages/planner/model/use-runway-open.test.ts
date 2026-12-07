import { describe, expect, it } from 'vitest'

import { parseRunwayOpen } from './use-runway-open'

describe('parseRunwayOpen', () => {
  it('opens the runway only for the stored word', () => {
    expect(parseRunwayOpen('full')).toBe(true)
  })
  it('keeps the line when nothing or anything else is stored', () => {
    for (const raw of [null, '', 'line', '["full"]', 'true']) {
      expect(parseRunwayOpen(raw)).toBe(false)
    }
  })
})
