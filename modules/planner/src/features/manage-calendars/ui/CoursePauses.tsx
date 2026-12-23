import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type CoursePause, type PlanCalendar } from '@lc/plan-domain'
import { Button, Pause, X } from '@lc/ui'
import { useState } from 'react'

import { DateField } from '../../../shared/ui'

const dayText = (day: string) => fmtShort(parseLocal(`${day}T00:00`))
const rangeText = ({ from, to }: CoursePause) => (to === from ? dayText(from) : `${dayText(from)} – ${dayText(to)}`)

/**
 * A course's pauses under its name: each one a chip that ends it, and "Pause course" to add one. A pause keeps the
 * course's sessions off its days while the other courses go on; it is not time away.
 */
export function CoursePauses({
  calendar,
  onChange,
}: {
  calendar: PlanCalendar
  /** Called with the course's whole list of pauses */
  onChange: (pauses: CoursePause[]) => Promise<void>
}) {
  const pauses = calendar.pauses ?? []
  const [adding, setAdding] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const valid = Boolean(from) && (!to || to >= from)

  function add() {
    if (!valid) return
    setAdding(false)
    setFrom('')
    setTo('')
    void onChange([...pauses, { from, to: to || from }])
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      {pauses.map((pause) => (
        <span
          key={pause.from}
          className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-0.5 pr-1 pl-2 text-[0.78125rem] text-muted tabular-nums"
        >
          <Pause size={11} aria-hidden />
          {rangeText(pause)}
          <button
            type="button"
            className="grid size-5 place-items-center rounded-full hover:bg-line-soft hover:text-ink"
            aria-label={m.course_pause_end({ name: calendar.name, days: rangeText(pause) })}
            onClick={() => void onChange(pauses.filter((other) => other !== pause))}
          >
            <X size={11} aria-hidden />
          </button>
        </span>
      ))}
      {adding ? (
        <span className="flex flex-wrap items-end gap-2">
          <DateField label={m.course_pause_from()} required value={from} onChange={setFrom} />
          <DateField label={m.course_pause_to()} min={from} value={to} onChange={setTo} />
          <Button primary disabled={!valid} onClick={add}>
            {m.course_pause_add()}
          </Button>
          <Button onClick={() => setAdding(false)}>{m.cancel()}</Button>
        </span>
      ) : (
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.78125rem] text-muted hover:bg-surface-2 hover:text-ink"
          data-tip={m.course_pause_hint()}
          onClick={() => setAdding(true)}
        >
          <Pause size={11} aria-hidden />
          {m.course_pause()}
        </button>
      )}
    </div>
  )
}
