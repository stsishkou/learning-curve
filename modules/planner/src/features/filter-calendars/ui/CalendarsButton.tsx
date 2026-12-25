import { m } from '@lc/i18n/messages'
import { isSystemCalendar, planLabels, type PlanCalendar } from '@lc/plan-domain'
import { calendarColor, ChevronDown, Label, Lock, Popover, X } from '@lc/ui'
import { useRef, type ReactNode } from 'react'

import { CalendarRow } from '../../../shared/ui'

interface Props {
  /** The calendars on screen, in the plan's order */
  calendars: PlanCalendar[]
  /** Ids of the calendars filtered out */
  hidden: ReadonlySet<string>
  onToggle: (id: string) => void
  /** Shows only this calendar, or everything again when it is already the only one */
  onSolo: (id: string) => void
  /** Shows only these calendars, or everything again when they already are the only ones */
  onOnly: (ids: string[]) => void
  onShowAll: () => void
  /** Present when calendars can be added and renamed: the list's last line opens their dialog */
  onManage?: (() => void) | undefined
  /** Present where the calendar can be shared: the group outside study leads to what others see of it */
  onShare?: (() => void) | undefined
  /** How many calendars the plan itself hides: they are not in this list, and its last line says so */
  hiddenInPlan?: number
  /** The courses that are over, finished or set aside: they sit folded under the ones that count (LIFE-fold) */
  over?: ReadonlySet<string> | undefined
  /** Another app's calendars, a section of the list: the button's count, its ✕ and «Показать все» take them in */
  others?: { shown: number; total: number } | undefined
  /** More sections of the list, such as the calendars of a connected app */
  children?: ReactNode
}

const DOTS = 5
const PICK =
  'rounded-full border border-line px-2.5 py-0.5 text-[0.78125rem] hover:bg-surface-2 aria-pressed:border-focus aria-pressed:bg-surface-2 aria-pressed:font-medium pointer-coarse:min-h-11 pointer-coarse:px-3.5'
const ONLY =
  'mt-1 mr-1 flex-none rounded-md px-2 py-1 text-[0.75rem] font-medium text-muted opacity-0 group-hover/row:opacity-100 hover:bg-surface hover:text-ink focus-visible:opacity-100 aria-pressed:text-focus aria-pressed:opacity-100 pointer-coarse:mt-0 pointer-coarse:min-h-11 pointer-coarse:opacity-100'

/**
 * The calendars on screen behind one button. Its dots are the calendars shown; while any is filtered out it reads
 * how many are shown and a ✕ beside it brings every one back. It opens the list: a checkbox per calendar, «Только» to
 * leave one alone, the labels as quick picks at the top, the system calendar locked in a group of its own after the
 * courses, and the way to manage them at the bottom. The page owns the hidden set.
 */
export function CalendarsButton({
  calendars,
  hidden,
  onToggle,
  onSolo,
  onOnly,
  onShowAll,
  onManage,
  onShare,
  hiddenInPlan = 0,
  over,
  others,
  children,
}: Props) {
  const switchable = calendars.filter((c) => !isSystemCalendar(c.id))
  const system = calendars.filter((c) => isSystemCalendar(c.id))
  const shown = calendars.filter((c) => !hidden.has(c.id))
  const planFiltered = switchable.some((c) => hidden.has(c.id))
  // Any switch of the list that is off, another app's calendar's too, is a filter that is on.
  const filtered = planFiltered || (others !== undefined && others.shown < others.total)
  const shownCount = shown.length + (others?.shown ?? 0)
  const totalCount = calendars.length + (others?.total ?? 0)
  // Only the calendars the filter can switch are matched: the system calendar is on screen whatever is picked.
  const onlyThese = (ids: readonly string[]) => switchable.every((c) => ids.includes(c.id) !== hidden.has(c.id))
  // Picks of the switchable calendars only: a label on the system calendar alone, or No label when that calendar is
  // the only one without, would leave every course off the screen.
  const labels = planLabels({ calendars: switchable })
  const unlabelled = switchable.filter((c) => !c.labels?.length).map((c) => c.id)
  const picks = [
    ...labels.map((label) => ({
      key: label.name,
      text: label.name,
      tip: m.label_only({ label: label.name }),
      ids: label.calendars,
    })),
    ...(labels.length && unlabelled.length
      ? [{ key: '', text: m.label_none(), tip: m.label_none_only(), ids: unlabelled }]
      : []),
  ]
  const row = (c: PlanCalendar) => (
    <CalendarRow
      key={c.id}
      name={c.name}
      style={calendarColor(c.color)}
      shown={!hidden.has(c.id)}
      onToggle={() => onToggle(c.id)}
      onSolo={() => onSolo(c.id)}
      action={
        <button
          type="button"
          className={ONLY}
          aria-label={m.calendar_only({ name: c.name })}
          aria-pressed={planFiltered && onlyThese([c.id])}
          data-tip={m.calendar_only({ name: c.name })}
          onClick={() => onSolo(c.id)}
        >
          {m.calendar_only_short()}
        </button>
      }
    />
  )
  const counting = switchable.filter((c) => !over?.has(c.id))
  const finished = switchable.filter((c) => over?.has(c.id))
  const box = useRef<HTMLDivElement>(null)

  const face = (
    <>
      <span className="flex gap-[3px]" aria-hidden>
        {shown.slice(0, DOTS).map((c) => (
          <i key={c.id} className="size-2 rounded-full bg-cal" style={calendarColor(c.color)} />
        ))}
      </span>
      <Label>{m.calendars()}</Label>
      {filtered && (
        <span className="rounded-full bg-surface-2 px-1.5 text-[0.75rem] font-medium text-focus tabular-nums">
          {m.calendars_shown_of({ shown: shownCount, total: totalCount })}
        </span>
      )}
      <ChevronDown size={14} aria-hidden className="text-muted" />
    </>
  )

  return (
    <div ref={box} className="flex flex-none items-center gap-1">
      <Popover
        label={m.calendars()}
        face={face}
        align="start"
        // A ring, not the border's colour, which the trigger's own border class would win over.
        className={`max-md:hit-44 ${filtered ? 'ring-1 ring-focus' : ''}`}
        panelClassName="w-[min(22rem,calc(100vw-1.5rem))] [--cap:520px]"
      >
        <div className="flex items-center justify-between gap-3 pb-1.5 pl-2">
          <h3 className="text-[0.8125rem] font-semibold">{m.calendars()}</h3>
          {/* The list stays open to show every calendar back on. aria-disabled rather than disabled: the button keeps the
              focus once there is nothing left to show, and the focus leaving the list would close it. */}
          <button
            type="button"
            data-keep-open
            className="rounded-md px-2 py-1 text-[0.78125rem] font-medium text-focus hover:bg-surface-2 aria-disabled:cursor-default aria-disabled:text-muted aria-disabled:opacity-60 aria-disabled:hover:bg-transparent pointer-coarse:min-h-11"
            aria-disabled={!filtered}
            onClick={() => {
              if (filtered) onShowAll()
            }}
          >
            {m.calendars_show_all()}
          </button>
        </div>
        {picks.length > 0 && (
          <div
            role="group"
            aria-label={m.labels_only_group()}
            className="flex flex-wrap items-center gap-1.5 px-2 pb-2"
          >
            <span className="text-[0.75rem] text-muted" aria-hidden>
              {m.labels_only()}
            </span>
            {picks.map((pick) => (
              <button
                key={pick.key}
                type="button"
                className={PICK}
                aria-pressed={planFiltered && onlyThese(pick.ids)}
                data-tip={pick.tip}
                onClick={() => onOnly(pick.ids)}
              >
                {pick.text}
              </button>
            ))}
          </div>
        )}
        <ul className="grid gap-px border-t border-line-soft pt-1.5" aria-label={m.calendars()}>
          {counting.map(row)}
        </ul>
        {finished.length > 0 && (
          <details className="mt-1.5 border-t border-line-soft pt-1.5" data-over>
            <summary className="hit cursor-pointer px-2 text-[0.75rem] font-semibold text-muted">
              {m.calendars_over({ count: finished.length })}
            </summary>
            <ul className="grid gap-px" aria-label={m.calendars_over({ count: finished.length })}>
              {finished.map(row)}
            </ul>
          </details>
        )}
        {system.length > 0 && (
          <section className="mt-1.5 border-t border-line-soft pt-1.5" aria-label={m.calendars_outside()}>
            <h4 className="px-2 text-[0.75rem] font-semibold text-muted">{m.calendars_outside()}</h4>
            <ul className="grid gap-px">
              {system.map((c) => (
                <li
                  key={c.id}
                  className="flex items-start gap-2.5 py-2 pr-2 pl-2 text-[0.8125rem]/[1.35]"
                  style={calendarColor(c.color)}
                >
                  <Lock size={15} aria-hidden className="mt-px flex-none text-cal" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {c.name} <span className="text-muted">· {m.calendar_always_shown()}</span>
                  </span>
                </li>
              ))}
            </ul>
            {onShare && (
              <button
                type="button"
                className="rounded-md px-2 py-1 text-[0.78125rem] font-medium text-focus hover:bg-surface-2 pointer-coarse:min-h-11"
                onClick={onShare}
              >
                {m.share_seen_by_others()}
              </button>
            )}
          </section>
        )}
        {children}
        {(onManage !== undefined || hiddenInPlan > 0) && (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line-soft pt-1.5 pl-2 text-[0.78125rem]">
            {onManage && (
              <button
                type="button"
                className="-ml-2 rounded-md px-2 py-1 font-medium hover:bg-surface-2 pointer-coarse:min-h-11"
                onClick={onManage}
              >
                {m.calendars_manage_link()}
              </button>
            )}
            {hiddenInPlan > 0 && (
              <span className="text-muted">{m.calendars_hidden_in_plan({ count: hiddenInPlan })}</span>
            )}
          </div>
        )}
      </Popover>
      {filtered && (
        <button
          type="button"
          className="hit grid size-9 place-items-center rounded-[10px] border border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink"
          aria-label={m.calendars_show_all()}
          data-tip={m.calendars_show_all()}
          onClick={() => {
            // The ✕ leaves with the filter: the focus goes to the button beside it, not to the page's start.
            box.current?.querySelector('button')?.focus()
            onShowAll()
          }}
        >
          <X size={15} aria-hidden />
        </button>
      )}
    </div>
  )
}
