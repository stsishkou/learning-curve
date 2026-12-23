import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, hm, parseLocal, type Plan, type PlanEvent } from '@lc/plan-domain'
import type { MoveCause } from '@lc/plan-domain/rebalance'
import { calendarColor, Dot } from '@lc/ui'
import { useEffect, useId, useRef } from 'react'

import { moveCauseNote } from '../move-cause'
import { changeText, slotText } from '../PlanDiffList'
import type { ChangeGroup, ChangeRow } from './rows'

interface Props {
  groups: ChangeGroup[]
  /** The plan as it is, and as the change would make it: for the colours of removed and kept events */
  before: Plan
  after: Plan
  /** Why each moved session left its slot, by uid: a cause other than pace is said under its row */
  causes?: Record<string, MoveCause> | undefined
  /** The uid of the session lit on the grid too: its row is marked and scrolled into view */
  lit?: string | null | undefined
  /** Called with the uid a row is pointed at or focused, and null when it is left */
  onLight?: ((uid: string | null) => void) | undefined
  /** Present where a row can be chosen: the calendar turns to it */
  onChoose?: ((row: ChangeRow) => void) | undefined
  /** The Monday of the week on screen, `YYYY-MM-DD`: its heading is marked */
  current?: string | null | undefined
  /** The level of the week headings, one below the heading the list stands under */
  level?: 3 | 4 | undefined
}

/** `8 дек. – 14 дек.`: a week by its Monday. */
export const weekText = (monday: string) => {
  const t = parseLocal(`${monday}T00:00`)
  return `${fmtShort(t)} – ${fmtShort(t + 6 * DAY)}`
}
const colorOf = (p: Plan, id: string) => p.calendars.find((c) => c.id === id)?.color

const ROW =
  'grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 rounded-lg px-2 py-1 text-left text-[0.8125rem] data-lit:bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))] data-lit:shadow-[inset_3px_0_0_var(--focus)]'
const BUTTON_ROW = `${ROW} cursor-pointer hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-focus`
const SIGN = { added: '+', removed: '−', moved: '', changed: '' } as const

/** The slot a row leaves and the one it takes, or the one slot of an event added or removed. */
function describe(row: ChangeRow): string {
  if (row.kind === 'moved' || row.kind === 'changed') return row.was ? changeText(row.was, row.event) : ''
  return `${slotText(row.event)} · ${row.kind === 'added' ? m.preview_added() : m.preview_removed()}`
}

const sameDay = (a: PlanEvent, b: PlanEvent) => a.start.slice(0, 10) === b.start.slice(0, 10)

/** The old slot quiet and the new one in ink, the day said once when it stays; to a screen reader, one sentence. */
function Move({ was, now }: { was: PlanEvent; now: PlanEvent }) {
  return (
    <span className="col-start-2 min-w-0 text-[0.78125rem] tabular-nums">
      <span className="sr-only">{changeText(was, now)}</span>
      <span aria-hidden>
        <span data-was className="whitespace-nowrap text-muted">
          {slotText(was)}
        </span>
        <span className="text-muted"> → </span>
        <span data-now className="font-semibold whitespace-nowrap text-ink">
          {sameDay(was, now) && !now.allDay ? `${hm(parseLocal(now.start))}–${hm(parseLocal(now.end))}` : slotText(now)}
        </span>
      </span>
    </span>
  )
}

/**
 * Every event a change adds, removes or moves, under the heading of its week, each row saying the slot it leaves and
 * the slot it takes, and why when the cause is not pace. With `onChoose` a row is a button that turns the calendar to
 * it; pointing at it or focusing it lights it on the grid.
 */
export function ChangeList({ groups, before, after, causes, lit, onLight, onChoose, current, level = 4 }: Props) {
  const Heading = level === 3 ? 'h3' : 'h4'
  const ids = useId()
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!lit) return
    const row = list.current?.querySelector<HTMLElement>(`[data-change-row="${CSS.escape(lit)}"]`)
    row?.scrollIntoView({ block: 'nearest' })
  }, [lit])

  return (
    <div ref={list} className="grid min-w-0 gap-2.5">
      {groups.map((group, g) => (
        <section key={group.week} aria-labelledby={`${ids}-${g}`} className="grid min-w-0 gap-0.5">
          <Heading
            id={`${ids}-${g}`}
            className={`px-2 text-[0.75rem] font-semibold tracking-wide uppercase tabular-nums ${group.week === current ? 'text-ink' : 'text-muted'}`}
            {...(group.week === current ? { 'aria-current': 'date' as const } : {})}
          >
            {weekText(group.week)}
          </Heading>
          <ul className="grid min-w-0 gap-0.5">
            {group.rows.map((row) => {
              const cause = causes?.[row.uid]
              const why = moveCauseNote(cause)
              const body = (
                <>
                  <Dot className="size-2 -translate-y-px" />
                  <span className="min-w-0 truncate text-ink">
                    {SIGN[row.kind] && (
                      <b className={`mr-1 ${row.kind === 'added' ? 'text-done-ink' : 'text-muted'}`} aria-hidden>
                        {SIGN[row.kind]}
                      </b>
                    )}
                    {row.event.title}
                  </span>
                  {row.kind === 'moved' && row.was ? (
                    <Move was={row.was} now={row.event} />
                  ) : (
                    <span className="col-start-2 min-w-0 text-[0.78125rem] text-muted tabular-nums">
                      {describe(row)}
                    </span>
                  )}
                  {why && <span className="col-start-2 min-w-0 text-[0.75rem] text-muted italic">{why}</span>}
                </>
              )
              const style = calendarColor(colorOf(row.kind === 'removed' ? before : after, row.event.calendar))
              const marks = { 'data-change-row': row.uid, ...(lit === row.uid ? { 'data-lit': true } : {}) }
              return (
                <li key={row.uid} className="min-w-0" style={style}>
                  {onChoose ? (
                    <button
                      type="button"
                      className={BUTTON_ROW}
                      {...marks}
                      onPointerEnter={() => onLight?.(row.uid)}
                      onPointerLeave={() => onLight?.(null)}
                      onFocus={() => onLight?.(row.uid)}
                      onBlur={() => onLight?.(null)}
                      onClick={() => onChoose(row)}
                    >
                      {body}
                    </button>
                  ) : (
                    <div className={ROW} {...marks}>
                      {body}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
