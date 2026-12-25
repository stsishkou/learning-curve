import { m } from '@lc/i18n/messages'
import { parseLocal, type EventPatch, type PlanEvent, type TrailStop } from '@lc/plan-domain'
import { Button } from '@lc/ui'

import { useNow } from '../../../shared/lib'
import { slotText } from '../../../shared/ui'

interface Props {
  event: PlanEvent
  /** The slots it left, each once */
  stops: readonly TrailStop[]
  /** How many times it was moved, back to a slot it had included */
  moves: number
  disabled: boolean
  /** Called with the patch and the day the event lands on */
  onMove: (patch: EventPatch, day: string) => void
}

/**
 * How often the event was moved, one line that opens to the slots it left, in the order of their dates. A slot still
 * ahead can be taken again; one already past is only listed.
 */
export function EventTrail({ event, stops, moves, disabled, onMove }: Props) {
  const now = useNow()
  const earlier = stops
    .filter((stop) => stop.start !== event.start || stop.end !== event.end)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  if (earlier.length === 0) return null
  // Moved back to a slot it had, it was moved more often than it has slots to go back to.
  const said =
    moves === earlier.length
      ? m.trail_moved({ count: moves })
      : `${m.trail_moved({ count: moves })} · ${m.trail_slots({ count: earlier.length })}`
  return (
    <details className="mt-2.5 text-[0.8125rem] text-muted" data-trail>
      <summary className="w-fit cursor-pointer rounded-md py-1 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        {said}
      </summary>
      {/* The buttons stand in one column; on a phone a long slot wraps rather than pushing its button out. */}
      <ul className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-1 md:grid-cols-[auto_minmax(0,1fr)]">
        {earlier.map((stop) => {
          const ahead = now !== null && parseLocal(stop.start) >= now
          return (
            <li
              key={`${stop.start} ${stop.end}`}
              className="col-span-2 grid min-h-8 grid-cols-subgrid items-center justify-items-start gap-x-3"
            >
              <span className="text-ink tabular-nums">{slotText({ ...event, start: stop.start, end: stop.end })}</span>
              {ahead ? (
                <Button
                  className="px-2.5 py-1 text-[0.8125rem] text-ink"
                  disabled={disabled}
                  onClick={() => onMove({ start: stop.start, end: stop.end }, stop.start.slice(0, 10))}
                >
                  {m.trail_back()}
                </Button>
              ) : (
                now !== null && <span>{m.trail_past()}</span>
              )}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
