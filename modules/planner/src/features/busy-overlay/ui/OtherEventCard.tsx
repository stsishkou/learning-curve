import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { AWAY_CATEGORIES, DAY, hm, type BusyBlock } from '@lc/plan-domain'
import type { OtherCalendar, OtherEvent } from '@lc/plan-domain/sync'
import { Button, Modal } from '@lc/ui'
import { useId, useState } from 'react'

import { appName } from '../../../shared/lib'
import { OTHER_GREY, otherStyle, otherTitle } from '../../../shared/ui'
import { otherOrigin } from './OtherCalendarRows'

interface Props {
  /** The event whose card is open; null while it is closed */
  event: OtherEvent | null
  /** Its calendar, as the planner lists the other calendars */
  calendar: OtherCalendar | null
  /** The element the card opens beside */
  anchor?: (() => Element | null) | undefined
  /** Present where the plan can be changed: keeps a busy whole day as time away from study */
  onKeepAway?: ((block: BusyBlock) => void) | undefined
  onClose: () => void
}

/** When an event of an other calendar is, in a line. */
export function otherWhen(event: OtherEvent): string {
  if (!event.allDay) return `${fmtDay(event.s)} · ${hm(event.s)}–${hm(event.e)}`
  const last = event.e - DAY
  return last > event.s
    ? m.others_whole_days({ from: fmtDay(event.s), to: fmtDay(last) })
    : `${fmtDay(event.s)} · ${m.all_day()}`
}

/**
 * The card of an event of an other calendar: read-only, since it lives in the person's own app. It says where it comes
 * from and what it does to the plan. A busy whole day can be kept as time away from study where the plan can be
 * changed, as the busy calendar's whole days can: under its kind's name, or under its own when the person ticks that,
 * told first who then sees the name.
 */
export function OtherEventCard({ event, ...rest }: Props) {
  return event ? <OpenCard key={`${event.calendar}|${event.s}|${event.title}`} event={event} {...rest} /> : null
}

function OpenCard({ event, calendar, anchor, onKeepAway, onClose }: Props & { event: OtherEvent }) {
  const [named, setNamed] = useState(false)
  const noteId = useId()
  const app = calendar ? appName(calendar.provider) : ''
  const title = otherTitle(event, m.others_untitled())
  const keep = onKeepAway && event.allDay && !event.free ? onKeepAway : undefined
  return (
    <Modal
      open
      title={title}
      closeLabel={m.close()}
      anchor={anchor}
      meta={otherWhen(event)}
      footer={
        keep && (
          <Button
            primary
            type="button"
            onClick={() => {
              keep({ title: named ? event.title : '', s: event.s, e: event.e, allDay: true })
              onClose()
            }}
          >
            {m.others_keep_away()}
          </Button>
        )
      }
      onClose={onClose}
    >
      <div className="mt-3 grid gap-2 text-[0.875rem]/[1.45]">
        {calendar && (
          <p className="flex min-w-0 items-start gap-2" style={otherStyle(calendar.color ?? OTHER_GREY)}>
            <i aria-hidden className="mt-[5px] size-2.5 flex-none rounded-full bg-(--other)" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{otherOrigin(calendar)}</span>
          </p>
        )}
        <p className="text-[0.8125rem] text-pretty text-muted">{m.others_note({ app })}</p>
        {event.free && <p className="text-[0.8125rem] text-pretty text-muted">{m.others_free()}</p>}
        {keep && event.title && (
          <div className="grid gap-0.5">
            <label className="flex items-start gap-2 text-[0.84375rem] max-md:min-h-11">
              <input
                type="checkbox"
                className="mt-[3px] flex-none"
                checked={named}
                aria-describedby={noteId}
                onChange={(e) => setNamed(e.target.checked)}
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {m.others_keep_named({ title: event.title, kind: AWAY_CATEGORIES.busy })}
              </span>
            </label>
            <p id={noteId} className="pl-6 text-[0.78125rem] text-pretty text-muted">
              {m.others_keep_named_note()}
            </p>
          </div>
        )}
      </div>
    </Modal>
  )
}
