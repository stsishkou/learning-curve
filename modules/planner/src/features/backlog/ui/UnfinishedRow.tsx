import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { groupBar, hm, parseLocal, type Plan, type PlanEvent, type SessionGroup } from '@lc/plan-domain'
import { calendarColor, Dot, Hint } from '@lc/ui'

import { SittingBar, sittingLabel } from '../../../shared/ui'
import { restCarry } from '../model/rest'
import type { UnfinishedActions } from '../model/use-unfinished'

interface Props {
  /** The whole plan, hidden calendars included: gives the calendars' colors, and the pace that sizes the rest */
  plan: Plan
  /** The sessions started and not finished, the one worked on last first */
  groups: SessionGroup[]
  /** Opens a sitting: the next one, or the latest while nothing is booked */
  onSelect: (event: PlanEvent) => void
  /** Called with what a chip picked up carries, and with null when it is let go: the grid takes the drop */
  onCarry: (event: PlanEvent | null) => void
  /** What the chips offer; absent where the plan cannot be changed */
  actions?: UnfinishedActions | undefined
  /** `list` inside a card as wide as a column: a heading and full-width rows in place of the row of chips */
  variant?: 'row' | 'list' | undefined
}

/** What the drag carries: a drop outside the page, into a text field or another app, gets the title. */
const TEXT = 'text/plain'
const ACTION = 'font-semibold hover:underline'
// The dot names the course, as on the grid: the chip keeps the room for the topic.
const topic = (group: SessionGroup) => group.title.replace(/^[^—]+— /, '')

const nextAt = (t: number) => m.unfinished_next({ time: `${fmtDay(t)} ${hm(t)}` })

/** How far the session got, in how many sittings, and when the next one is. */
function summary(group: SessionGroup): string {
  const when = group.next ? nextAt(parseLocal(group.next.start)) : m.unfinished_nothing_booked()
  return [sittingLabel(group), m.unfinished_sittings({ count: group.sittings.length }), when].join(' · ')
}

/**
 * The sessions started and not finished, beside the missed ones and in their chip style. A chip opens the next
 * sitting; dragged onto the grid it moves that sitting there, or books the rest there while nothing is booked.
 * As a list it is a section of the side panel: the hint moves behind a mark and each session takes a full row.
 */
export function UnfinishedRow({ plan, groups, onSelect, onCarry, actions, variant = 'row' }: Props) {
  if (!groups.length) return null
  const colorOf = (id: string) => plan.calendars.find((c) => c.id === id)?.color
  const { book, continueNow, goalMet } = actions ?? {}
  const list = variant === 'list'
  return (
    <section aria-label={m.unfinished_row()} className={list ? 'grid gap-1.5' : 'mb-3 grid gap-1.5'}>
      {list ? (
        <h3 className="flex items-center gap-2 text-[11.5px] font-semibold tracking-wide text-muted uppercase">
          {m.unfinished_row()}
          <Hint title={m.unfinished_row()} text={m.unfinished_row_hint()} />
        </h3>
      ) : (
        <p className="text-[12.5px] text-muted">{m.unfinished_row_hint()}</p>
      )}
      <ul className={list ? 'grid grid-cols-[minmax(0,1fr)] gap-1.5' : 'flex gap-1.5 overflow-x-auto pb-1'}>
        {groups.map((group) => {
          const shown = group.next ?? group.sittings.at(-1)
          return (
            <li
              key={group.key}
              className={`grid content-start gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12.5px] ${list ? 'min-w-0' : 'w-64 flex-none'}`}
              style={calendarColor(colorOf(group.calendar))}
            >
              <button
                type="button"
                draggable={actions !== undefined}
                data-tip={group.title}
                className={`-mx-1 grid gap-1 rounded px-1 py-0.5 text-left hover:bg-surface-2 ${actions ? 'cursor-grab active:cursor-grabbing' : ''}`}
                onClick={() => {
                  if (shown) onSelect(shown)
                }}
                onDragStart={(ev) => {
                  ev.dataTransfer.effectAllowed = 'move'
                  ev.dataTransfer.setData(TEXT, group.title)
                  onCarry(group.next ?? restCarry(plan, group))
                }}
                onDragEnd={() => onCarry(null)}
              >
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <Dot className="size-2 flex-none -translate-y-px" />
                  <span className="min-w-0 truncate font-medium">{topic(group)}</span>
                </span>
                <SittingBar bar={groupBar(group)} size="bar" label={sittingLabel(group)} />
                <span className="text-muted tabular-nums">{summary(group)}</span>
              </button>
              {actions && (
                <span className="flex flex-wrap gap-x-3 gap-y-0.5">
                  {book && !group.next && (
                    <button type="button" className={`${ACTION} text-focus`} onClick={() => book(group)}>
                      {m.sitting_book_rest()}
                    </button>
                  )}
                  {continueNow && (
                    <button type="button" className={`${ACTION} text-focus`} onClick={() => continueNow(group)}>
                      {m.sitting_continue_now()}
                    </button>
                  )}
                  {goalMet && !group.next && (
                    <button type="button" className={`${ACTION} text-done-ink`} onClick={() => goalMet(group)}>
                      {m.sitting_goal_met()}
                    </button>
                  )}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
