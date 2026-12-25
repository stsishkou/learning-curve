import { fmtDay, fmtDirection, fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { changedFields, hm, HOUR, parseLocal, type Plan, type PlanDiff, type PlanEvent } from '@lc/plan-domain'
import { calendarColor, Dot } from '@lc/ui'
import type { ReactNode } from 'react'

const SHOWN = 8

interface Props {
  diff: PlanDiff
  /** The plan the added and changed events are in, and the one the removed events were in: for their colors */
  after: Plan
  before: Plan
  /** Headings of the three groups, each given the number of events in it */
  labels: { added: (count: number) => string; removed: (count: number) => string; changed: (count: number) => string }
  /** Why a changed event changed, by uid, in the person's language: shown under its row */
  notes?: Record<string, string> | undefined
}

const colorOf = (p: Plan, id: string) => p.calendars.find((c) => c.id === id)?.color
/** The day and hours of an event, as a row of a change list shows them. */
export const slotText = (e: PlanEvent) =>
  e.allDay
    ? `${fmtDay(parseLocal(e.start))} ${m.all_day()}`
    : `${fmtDay(parseLocal(e.start))} ${hm(parseLocal(e.start))}–${hm(parseLocal(e.end))}`

/** The one thing worth saying about a change, the most visible first. */
export function changeText(was: PlanEvent, now: PlanEvent): string {
  const fields = changedFields(was, now)
  if (fields.includes('start') || fields.includes('end')) return `${slotText(was)} → ${slotText(now)}`
  if (fields.includes('title')) return was.title
  if (fields.includes('skipped')) return now.skipped ? m.diff_session_skipped() : m.diff_session_unskipped()
  if (fields.includes('done')) return now.done ? m.diff_done() : m.diff_not_done()
  if (fields.includes('unfinished') && now.unfinished) return m.diff_unfinished()
  if (fields.includes('actual') && now.actual !== undefined) {
    const real = (now.actual / 60) * HOUR
    return `${m.grid_took({ time: fmtDuration(real) })} ${fmtDirection(real / (parseLocal(now.end) - parseLocal(now.start)))}`.trim()
  }
  const skipped = (now.skip ?? []).filter((day) => !(was.skip ?? []).includes(day))
  if (skipped.length) return m.diff_skipped({ days: skipped.map((day) => fmtDay(parseLocal(day))).join(', ') })
  return m.diff_details()
}

/** The events one plan adds, removes and changes compared with another, as three folding groups. */
export function PlanDiffList({ diff, after, before, labels, notes }: Props) {
  return (
    // Every level may shrink below its longest title, which truncates: a phone never scrolls the list sideways.
    <div className="grid min-w-0 gap-2">
      <Group tone="text-done-ink" sign="+" label={labels.added(diff.added.length)} count={diff.added.length}>
        {diff.added.slice(0, SHOWN).map((e) => (
          <Row key={e.uid} color={colorOf(after, e.calendar)} title={e.title} detail={slotText(e)} />
        ))}
      </Group>
      <Group tone="text-today-ink" sign="−" label={labels.removed(diff.removed.length)} count={diff.removed.length}>
        {diff.removed.slice(0, SHOWN).map((e) => (
          <Row key={e.uid} color={colorOf(before, e.calendar)} title={e.title} detail={slotText(e)} />
        ))}
      </Group>
      <Group tone="text-focus" sign="~" label={labels.changed(diff.changed.length)} count={diff.changed.length}>
        {diff.changed.slice(0, SHOWN).map(({ before: was, after: now }) => (
          <Row
            key={now.uid}
            color={colorOf(after, now.calendar)}
            title={now.title}
            detail={changeText(was, now)}
            note={notes?.[now.uid]}
          />
        ))}
      </Group>
    </div>
  )
}

interface GroupProps {
  tone: string
  sign: string
  label: string
  count: number
  children: ReactNode
}

function Group({ tone, sign, label, count, children }: GroupProps) {
  if (!count) return null
  return (
    <details className="min-w-0 rounded-xl border border-line-soft px-3 py-2" open={count <= SHOWN}>
      <summary className="cursor-pointer text-[0.84375rem] font-medium">
        <b className={`mr-1.5 inline-block w-3 text-center ${tone}`}>{sign}</b>
        {label}
      </summary>
      <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-1 text-[0.8125rem]">{children}</ul>
      {count > SHOWN && <p className="mt-1.5 text-[0.78125rem] text-muted">{m.and_more({ count: count - SHOWN })}</p>}
    </details>
  )
}

interface RowProps {
  color: string | undefined
  title: string
  detail: string
  note?: string | undefined
}

function Row({ color, title, detail, note }: RowProps) {
  return (
    <li className="flex min-w-0 flex-wrap items-baseline gap-x-2" style={calendarColor(color)}>
      <Dot className="size-2 -translate-y-px" />
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <em className="min-w-0 flex-[0_1_auto] text-[0.78125rem] text-muted not-italic tabular-nums">{detail}</em>
      {note && <span className="w-full pl-4 text-[0.75rem] text-muted">{note}</span>}
    </li>
  )
}
