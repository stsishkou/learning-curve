import { m } from '@lc/i18n/messages'
import {
  DAY,
  movePatch,
  parseLocal,
  startOfDay,
  toLocalString,
  ymd,
  type EventPatch,
  type PlanEvent,
} from '@lc/plan-domain'
import { Button } from '@lc/ui'
import { useState } from 'react'

const FIELD = 'flex items-center gap-1.5'
const INPUT = 'h-8 rounded-lg border border-line bg-surface px-2 text-[13px] text-ink disabled:opacity-40'

interface Props {
  event: PlanEvent
  /** For a repeating event: the day of the repeat that was opened, `YYYY-MM-DD` */
  day: string | null
  disabled: boolean
  /** Called with the patch and the day the event lands on */
  onMove: (patch: EventPatch, day: string) => void
}

/**
 * Sends the event to a date and a start time in one step; its length stays. Nothing is stored until Move or Enter:
 * a date typed by hand passes through other dates on the way.
 */
export function EventMoveTo({ event, day, disabled, onMove }: Props) {
  const startTime = event.start.slice(11, 16)
  const from = event.rrule && day ? parseLocal(`${day}T${startTime}`) : parseLocal(event.start)
  const length = parseLocal(event.end) - parseLocal(event.start)
  const own = { date: ymd(from), time: startTime }
  const [typed, setTyped] = useState(own)
  // Another event, or this one after a move, starts the fields from where it is now.
  const [seen, setSeen] = useState(own)
  if (seen.date !== own.date || seen.time !== own.time) {
    setSeen(own)
    setTyped(own)
  }

  const whole = typed.date !== '' && (event.allDay || typed.time !== '')
  const changed = whole && (typed.date !== own.date || typed.time !== own.time)
  const s = whole ? parseLocal(`${typed.date}T${event.allDay ? '00:00' : typed.time}`) : from
  const nextDay = !event.allDay && changed && startOfDay(s + length - 1) === startOfDay(s) + DAY

  function move() {
    if (!changed || disabled) return
    onMove(movePatch(event, from, s, s + length), ymd(s))
  }

  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-muted"
      onSubmit={(e) => {
        e.preventDefault()
        move()
      }}
    >
      {/* A series has no date of its own: its arrows change the weekday it repeats on. */}
      {!event.rrule && (
        <label className={FIELD}>
          {m.field_date()}
          <input
            className={INPUT}
            type="date"
            value={typed.date}
            disabled={disabled}
            onChange={(e) => setTyped({ ...typed, date: e.target.value })}
          />
        </label>
      )}
      {!event.allDay && (
        <label className={FIELD}>
          {m.field_start()}
          <input
            className={INPUT}
            type="time"
            step={900}
            value={typed.time}
            disabled={disabled}
            onChange={(e) => setTyped({ ...typed, time: e.target.value })}
          />
        </label>
      )}
      {changed && (
        <Button type="submit" disabled={disabled}>
          {m.move_to()}
        </Button>
      )}
      {nextDay && <span>{m.move_ends_next_day({ time: toLocalString(s + length).slice(11, 16) })}</span>}
    </form>
  )
}
