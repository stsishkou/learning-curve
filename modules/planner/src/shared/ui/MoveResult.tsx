import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm } from '@lc/plan-domain'

import type { MovedTo } from '../lib'

/** What a one-click move did; `none` when no free time was found, null before any */
export type MoveOutcome = MovedTo | 'none' | null

/**
 * The line under a list of sessions after «Перенести в ближайшее свободное время»: where the session went, and the
 * hours it takes its week over the budget (PL-next-says-over). Mounted empty, so a screen reader hears each move.
 */
export function MoveResult({ outcome }: { outcome: MoveOutcome }) {
  return (
    <p
      className={outcome === null ? '' : `mt-2 text-[12.5px] ${outcome === 'none' ? 'text-today-ink' : 'text-muted'}`}
      role="status"
      data-red={outcome === 'none' ? 'late' : undefined}
    >
      {outcome === 'none'
        ? m.move_next_none()
        : outcome && (
            <>
              {m.moved_to({ when: `${fmtDay(outcome.s)}, ${hm(outcome.s)}–${hm(outcome.e)}` })}
              {outcome.over > 0 && (
                <>
                  {' · '}
                  <b className="font-semibold whitespace-nowrap text-ink">
                    {m.moved_over_week({ hours: fmtHours(outcome.over) })}
                  </b>
                </>
              )}
            </>
          )}
    </p>
  )
}
