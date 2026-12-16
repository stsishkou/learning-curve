import { m } from '@lc/i18n/messages'
import { parseLocal, type EventPatch, type PlanEvent, type TrailStop } from '@lc/plan-domain'
import { Button } from '@lc/ui'

import { useNow } from '../../../shared/lib'
import { slotText } from '../../../shared/ui'

interface Props {
  event: PlanEvent
  /** The slots it left, newest first, each once */
  stops: readonly TrailStop[]
  /** How many times it was moved, back to a slot it had included */
  moves: number
  disabled: boolean
  /** Called with the patch and the day the event lands on */
  onMove: (patch: EventPatch, day: string) => void
}

/**
 * How often the event was moved, one line that opens to the slots it left, newest first. A slot still ahead can be
 * taken again; one already past is only listed.
 */
export function EventTrail({ event, stops, moves, disabled, onMove }: Props) {
  const now = useNow()
  const earlier = stops.filter((stop) => stop.start !== event.start || stop.end !== event.end)
  if (earlier.length === 0) return null
  return (
    <details className="mt-2.5 text-[13px] text-muted" data-trail>
      <summary className="w-fit cursor-pointer rounded-md py-1 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        {m.trail_moved({ count: moves })}
      </summary>
      {/* The buttons stand in one column where the card is wide enough; on a phone a row wraps instead. */}
      <ul className="mt-1 grid gap-1 md:grid-cols-[auto_minmax(0,1fr)]">
        {earlier.map((stop) => {
          const ahead = now !== null && parseLocal(stop.start) >= now
          return (
            <li
              key={`${stop.start} ${stop.end}`}
              className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 md:col-span-2 md:grid md:grid-cols-subgrid md:justify-items-start"
            >
              <span className="text-ink tabular-nums">{slotText({ ...event, start: stop.start, end: stop.end })}</span>
              {ahead ? (
                <Button
                  className="px-2.5 py-1 text-[13px] text-ink"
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
