import { m } from '@lc/i18n/messages'
import { parseLocal, ymd } from '@lc/plan-domain'
import {
  Button,
  ChevronLeft,
  ChevronRight,
  Hint,
  Kbd,
  Menu,
  MoveHorizontal,
  PanelRight,
  Plus,
  Redo2,
  Search,
  Segmented,
  SlidersHorizontal,
  stickyTop,
  Undo2,
  type MenuItem,
} from '@lc/ui'
import type { ReactNode } from 'react'

import { MonthPicker, ScreenButtons } from '../../../shared/ui'
import type { PlannerViewState } from '../model/use-planner-view'

interface Props {
  nav: PlannerViewState
  /** The `⌘` or `Ctrl` of this keyboard, for the search hint */
  mod: string
  /** The rows of the `⋮` menu */
  menu: MenuItem[]
  /** The rows of the display menu: how the calendar looks */
  display: MenuItem[]
  onSearch: () => void
  /** Present when the plan can be edited */
  onNewEvent?: (() => void) | undefined
  /**
   * Present when the plan can be edited: opens Reschedule from today. It waits, dimmed, while a change is shown: the
   * focus comes back to it when that change is dropped
   */
  reschedule?: { open: () => void; disabled: boolean } | undefined
  /** Present when the plan can be edited: `can` says whether there is a step to take */
  history?:
    | {
        canUndo: boolean
        canRedo: boolean
        undo: () => void
        redo: () => void
        /** The change each would act on, named in its hint */
        undoLabel?: string | undefined
        redoLabel?: string | undefined
      }
    | undefined
  /** The calendars shown: on the actions' line of the bar */
  children: ReactNode
  /**
   * Shown over the calendars' button while it is given: it stays under it, unseen, so the height does not change
   * whatever the line holds, and the summary stays in sight beside it
   */
  selection?: ReactNode
  /** Shown at the end of the calendars' line, on a phone too */
  summary?: ReactNode
  /**
   * Keeps the bar at the top while the page scrolls. For the expanded calendar, where the page header is gone and
   * the bar is the only way to another view or period.
   */
  pinned?: boolean
  /** Present where the browser can fill the whole screen */
  fullscreen?: { on: boolean; toggle: () => void } | undefined
  /** Present in the wide layout: the switches of the side panels */
  panels?: MenuItem[] | undefined
  /** What comes next: at the end of the bar where the app's own bar, which says it, is gone */
  next?: ReactNode
  /** Something in the `⋮` menu waits for the person, such as a calendar app to sign in to again */
  attention?: boolean | undefined
}

// The negative margins take the bar to the edges of the page padding while it sticks; from `lg` the page does not
// scroll and the bar stays where it is, on the calendar.
const PINNED =
  'z-20 max-lg:sticky max-lg:top-0 max-lg:-mx-3 max-lg:border-b max-lg:border-line-soft max-lg:bg-bg/90 max-lg:px-3 max-lg:py-2.5 max-lg:backdrop-blur-md md:max-lg:-mx-5 md:max-lg:px-5'
// Below the widest screens the bar keeps to one row: these buttons show their icon and keep their word for readers
// and the tooltip, the way the icons-only mode does, shortcut keys included.
const COMPACT =
  'relative max-2xl:px-2.5 max-2xl:[&>.lc-label]:sr-only max-2xl:[&>.lc-label]:top-0 max-2xl:[&>.lc-label]:left-0 max-2xl:[&>kbd]:hidden'
const STEP =
  'hit grid size-9 place-items-center rounded-[10px] border border-line bg-surface whitespace-nowrap transition-[background-color,transform] duration-150 hover:bg-surface-2 motion-safe:active:scale-[0.96] disabled:opacity-40 disabled:hover:bg-surface motion-safe:disabled:active:scale-100'

/**
 * One bar that touches the calendar: what is looked at first (the view, the period, the calendars and how they
 * look), then what is done (search, undo, re-balance, a new event). Nothing else stands between the bar and the days
 * it drives.
 */
export function PlannerToolbar({
  nav,
  mod,
  menu,
  display,
  onSearch,
  onNewEvent,
  reschedule,
  history,
  children,
  selection,
  summary,
  pinned = false,
  fullscreen,
  panels,
  next,
  attention = false,
}: Props) {
  const selecting = selection !== undefined && selection !== null && selection !== false
  return (
    // The single column may not grow with its content.
    <div className="mb-3 grid grid-cols-[minmax(0,1fr)] print:hidden">
      <div
        ref={pinned ? stickyTop : undefined}
        data-row="controls"
        className={`flex flex-wrap items-center gap-x-2.5 gap-y-2 ${pinned ? PINNED : ''}`}
      >
        <Segmented
          label={m.view()}
          value={nav.view}
          options={[
            { value: 'day', label: m.view_day() },
            { value: 'week', label: m.view_week() },
            { value: 'month', label: m.view_month() },
            { value: 'year', label: m.view_year() },
            { value: 'list', label: m.view_list() },
          ]}
          onChange={nav.show}
        />
        <Hint title={m.help_views_title()} text={m.help_views()} />
        {nav.view !== 'list' && (
          <div
            role="group"
            aria-label={m.palette_navigate()}
            className="order-last flex w-full items-center gap-1.5 md:order-none md:w-auto"
          >
            <Button onClick={nav.today}>{m.go_today()}</Button>
            <button
              type="button"
              className={STEP}
              aria-label={m.previous_period()}
              data-tip={m.previous_period()}
              onClick={() => nav.step(-1)}
            >
              <ChevronLeft size={18} aria-hidden />
            </button>
            <button
              type="button"
              className={STEP}
              aria-label={m.next_period()}
              data-tip={m.next_period()}
              onClick={() => nav.step(1)}
            >
              <ChevronRight size={18} aria-hidden />
            </button>
            <h2 className="relative mx-0.5 min-w-0 flex-1 text-center md:min-w-[170px] md:flex-none">
              <MonthPicker
                className="hit w-full rounded-lg px-2 py-1.5 text-[0.875rem]/[1.2] font-semibold hover:bg-surface-2 md:text-[1rem]/[1.2]"
                label={m.jump_to_date()}
                tip={m.jump_to_date()}
                value={ymd(nav.anchorDay)}
                onChange={(day) => nav.goTo(parseLocal(`${day}T00:00`))}
              >
                <span className="block text-balance md:truncate">{nav.title}</span>
              </MonthPicker>
            </h2>
          </div>
        )}
        {/* How the calendar looks is one menu, so the bar keeps to its lines and the calendar starts where it does in
            every other view. */}
        <div className="hidden md:block">
          <Menu label={m.calendar_display()} icon={<SlidersHorizontal size={16} aria-hidden />} items={display} />
        </div>
        {/* The slot asks room enough for a selection's bar, which lies over it: from `md` it shares a line
            with the period, or with the actions under it when that line has too little; on a phone, where the actions
            leave too little beside them, it is a line of its own. */}
        <div
          data-row="filters"
          className="flex min-w-0 basis-full items-center md:flex-[1_1_260px] lg:flex-[1_1_420px]"
        >
          <div className="relative min-w-0 flex-1">
            <div inert={selecting} className={`flex items-center gap-1.5 ${selecting ? 'invisible' : ''}`}>
              {children}
            </div>
            {/* Over the button, not in its place: the line keeps its height and the calendar stays. The inset leaves
                room for the focus rings, which the sideways scroll would cut. */}
            {selecting && (
              <div className="absolute -inset-1 flex [scrollbar-width:none] items-center overflow-x-auto p-1">
                {selection}
              </div>
            )}
          </div>
          {/* Beside the bar too: the week's hours are what a moved group changes. */}
          {summary !== undefined && summary !== false && (
            <div data-summary className="flex-none pl-2">
              {summary}
            </div>
          )}
        </div>
        {/* As tall with New event as without it, so the calendar stays put while a change is shown. */}
        <div data-row="actions" className="ml-auto flex min-h-10 items-center gap-1.5 md:flex-[1_1_auto]">
          {/* The search takes what the actions leave of their line, as a field; short of room it is its icon. */}
          <div className="@container mr-auto hidden max-w-[420px] min-w-10 flex-[1_1_40px] md:block">
            <Button
              className="flex w-full items-center gap-2 px-3! text-muted @max-[6rem]:[&>.lc-label]:sr-only [&>kbd]:ml-auto @max-[9.5rem]:[&>kbd]:hidden"
              icon={<Search size={15} aria-hidden className="flex-none" />}
              label={m.search()}
              data-tip={`${m.palette_title()} · ${mod} K`}
              onClick={onSearch}
            >
              <Kbd>{mod} K</Kbd>
            </Button>
          </div>
          <Hint title={m.help_event_title()} text={m.help_event()} />
          {history && (
            <div role="group" aria-label={m.history()} className="hidden gap-1.5 md:flex">
              <button
                type="button"
                className={STEP}
                aria-label={m.undo()}
                data-tip={history.undoLabel ? m.undo_named({ change: history.undoLabel }) : m.undo()}
                disabled={!history.canUndo}
                onClick={history.undo}
              >
                <Undo2 size={17} aria-hidden />
              </button>
              <button
                type="button"
                className={STEP}
                aria-label={m.redo()}
                data-tip={history.redoLabel ? m.redo_named({ change: history.redoLabel }) : m.redo()}
                disabled={!history.canRedo}
                onClick={history.redo}
              >
                <Redo2 size={17} aria-hidden />
              </button>
            </div>
          )}
          {reschedule && (
            <Button
              className="hidden items-center gap-1.5 max-lg:px-2.5 md:flex max-lg:[&>.lc-label]:sr-only"
              icon={<MoveHorizontal size={16} aria-hidden />}
              label={m.reschedule()}
              data-tip={m.reschedule_hint()}
              disabled={reschedule.disabled}
              onClick={reschedule.open}
            />
          )}
          {onNewEvent && (
            <Button
              primary
              className="flex items-center gap-1.5"
              icon={<Plus size={16} aria-hidden />}
              label={m.event()}
              data-tip={m.new_event_hint()}
              onClick={onNewEvent}
            />
          )}
          {history && <Hint title={m.help_history_title()} text={m.help_history()} className="max-md:hidden" />}
          {/* A reader changes nothing: with no row for a wide screen the button goes there too. */}
          <Menu
            label={m.more_actions()}
            items={menu}
            dot={attention}
            className={menu.some((item) => item.className === undefined) ? '' : 'md:hidden'}
          />
          <Hint title={m.help_more_title()} text={m.help_more()} />
          <div className="hidden items-center gap-1.5 md:not-empty:flex">
            {next}
            {panels && <Menu label={m.side_panels()} icon={<PanelRight size={17} aria-hidden />} items={panels} />}
            {/* The app's bar has Expand and Full screen; where it is gone the pinned bar has them. */}
            {pinned && (
              <ScreenButtons
                expanded={nav.expanded}
                expandHint={m.expand_hint()}
                onToggleExpanded={nav.toggleExpanded}
                fullscreen={fullscreen}
                className={COMPACT}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
