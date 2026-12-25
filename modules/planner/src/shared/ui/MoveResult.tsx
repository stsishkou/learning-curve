import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { HOUR, hm } from '@lc/plan-domain'

import type { MovedTo } from '../lib'

/** What a one-click move did; `none` when no free time was found, null before any */
export type MoveOutcome = MovedTo | 'none' | null

/**
 * The line under a list of sessions after «Перенести в ближайшее свободное время»: where the session went, the hours
 * it adds past the week's budget (PL-next-says-over), and, for a session longer than the day limit, why its day goes
 * past the limit and by how much (PL-next-longer). Mounted empty, so a screen reader hears each move.
 */
export function MoveResult({
  outcome,
  size = 'text-[0.78125rem]',
}: {
  outcome: MoveOutcome
  size?: string | undefined
}) {
  return (
    <p
      className={outcome === null ? '' : `mt-2 ${size} ${outcome === 'none' ? 'text-today-ink' : 'text-muted'}`}
      role="status"
      data-red={outcome === 'none' ? 'late' : undefined}
    >
      {outcome === 'none'
        ? m.move_next_none()
        : outcome && (
            <>
              {m.moved_to({ when: `${fmtDay(outcome.s)}, ${hm(outcome.s)}–${hm(outcome.e)}` })}
              {outcome.overDay > 0 && (
                <>
                  {' · '}
                  {m.moved_longer_than_day({ hours: fmtHours((outcome.e - outcome.s) / HOUR - outcome.overDay) })}
                  {': '}
                  <b className="font-semibold whitespace-nowrap text-ink">
                    {m.moved_over_day({ hours: fmtHours(outcome.overDay) })}
                  </b>
                </>
              )}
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
