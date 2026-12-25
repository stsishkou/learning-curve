import { m } from '@lc/i18n/messages'
import { blocksStudy, entriesOn, type Plan } from '@lc/plan-domain'

import { dayKindName } from './day-kind'

interface Props {
  plan: Plan
  /** `YYYY-MM-DD` */
  day: string
  /** Present where the days can be changed: opens them at this day */
  onOpen?: ((day: string) => void) | undefined
  className?: string | undefined
}

/**
 * What a day is set apart for, one line an entry: its name, or its kind when it has none. A day off for every
 * course reads as a warning, a label and one course's pause as a note, the pause with the course it holds for.
 */
export function DayMarks({ plan, day, onOpen, className = '' }: Props) {
  const entries = entriesOn(plan, day)
  if (!entries.length) return null
  const lines = entries.map((entry) => {
    const courses = entry.calendars?.map((id) => {
      const calendar = plan.calendars.find((c) => c.id === id)
      return calendar?.short ?? calendar?.name ?? id
    })
    const text = entry.name ?? dayKindName(entry.kind)
    return {
      id: entry.id,
      text: courses && blocksStudy(entry) ? `${text} · ${courses.join(', ')}` : text,
      off: blocksStudy(entry) && !entry.calendars,
    }
  })
  const body = lines.map((line) => (
    <span
      key={line.id}
      data-day-mark
      data-red={line.off ? 'late' : undefined}
      className={`block truncate ${line.off ? 'text-today-ink' : 'text-muted'}`}
    >
      {line.text}
    </span>
  ))
  return onOpen ? (
    <button
      type="button"
      className={`hit block w-full min-w-0 rounded text-left text-[0.75rem] hover:underline focus-visible:outline-2 focus-visible:outline-focus ${className}`}
      data-tip={m.days_off()}
      onClick={() => onOpen(day)}
    >
      {body}
    </button>
  ) : (
    <small className={`block min-w-0 text-[0.75rem] ${className}`}>{body}</small>
  )
}
