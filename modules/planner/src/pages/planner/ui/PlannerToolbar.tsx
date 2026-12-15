import { m } from '@lc/i18n/messages'
import { parseLocal, ymd } from '@lc/plan-domain'
import {
  Briefcase,
  Button,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hint,
  Kbd,
  Menu,
  PanelRight,
  Plus,
  Redo2,
  Search,
  Segmented,
  SlidersHorizontal,
  stickyTop,
  Undo2,
  ZoomIn,
  ZoomOut,
  type MenuItem,
  Link2,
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
  onSearch: () => void
  /** Present when the plan can be edited */
  onNewEvent?: (() => void) | undefined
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
  /** The label and calendar filters: on the actions' line of the bar */
  children: ReactNode
  /**
   * Shown over the calendar filters of the line while it is given: they stay under it, unseen, so the height does not
   * change whatever the line holds, and the summary stays in sight beside it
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
  'grid size-9 place-items-center rounded-[10px] border border-line bg-surface whitespace-nowrap transition-[background-color,transform] duration-150 hover:bg-surface-2 motion-safe:active:scale-[0.96] disabled:opacity-40 disabled:hover:bg-surface motion-safe:disabled:active:scale-100'

/**
 * One bar that touches the calendar: which view and period, how it shows (zoom, work week, whole day), the calendars
 * shown, search and editing. Nothing else stands between the bar and the days it drives.
 */
export function PlannerToolbar({
  nav,
  mod,
  menu,
  onSearch,
  onNewEvent,
  history,
  children,
  selection,
  summary,
  pinned = false,
  fullscreen,
  panels,
  attention = false,
}: Props) {
  const timeGrid = nav.view === 'week' || nav.view === 'day'
  const selecting = selection !== undefined && selection !== null && selection !== false
  return (
    // The single column may not grow with its content: the calendar chips scroll inside their row instead.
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
            <button
              type="button"
              className={STEP}
              aria-label={m.previous_period()}
              data-tip={m.previous_period()}
              onClick={() => nav.step(-1)}
            >
              <ChevronLeft size={18} aria-hidden />
            </button>
            <h2 className="relative mx-0.5 flex-1 text-center md:min-w-[170px] md:flex-none">
              <MonthPicker
                className="w-full rounded-lg px-2 py-1.5 text-[14px]/[1.2] font-semibold whitespace-nowrap hover:bg-surface-2 md:text-[16px]/[1.2]"
                label={m.jump_to_date()}
                tip={m.jump_to_date()}
                value={ymd(nav.anchorDay)}
                onChange={(day) => nav.goTo(parseLocal(`${day}T00:00`))}
              >
                {nav.title}
              </MonthPicker>
            </h2>
            <button
              type="button"
              className={STEP}
              aria-label={m.next_period()}
              data-tip={m.next_period()}
              onClick={() => nav.step(1)}
            >
              <ChevronRight size={18} aria-hidden />
            </button>
            <Button onClick={nav.today}>{m.go_today()}</Button>
          </div>
        )}
        <div role="group" aria-label={m.view()} className="hidden items-center gap-1.5 md:flex">
          {timeGrid && (
            <div role="group" aria-label={m.time_scale()} className="flex gap-1.5">
              <button
                type="button"
                className={STEP}
                aria-label={m.zoom_out()}
                data-tip={m.zoom_out()}
                disabled={!nav.canZoomOut}
                onClick={nav.zoomOut}
              >
                <ZoomOut size={16} aria-hidden />
              </button>
              <button
                type="button"
                className={STEP}
                aria-label={m.zoom_in()}
                data-tip={m.zoom_in()}
                disabled={!nav.canZoomIn}
                onClick={nav.zoomIn}
              >
                <ZoomIn size={16} aria-hidden />
              </button>
            </div>
          )}
          {/* The switches of how the grid shows share one menu, so the week's bar keeps to one line and the calendar
              starts where it does in every other view. */}
          {(timeGrid || nav.view === 'month') && (
            <Menu
              label={m.calendar_display()}
              icon={<SlidersHorizontal size={16} aria-hidden />}
              items={[
                ...(nav.view === 'week'
                  ? [
                      {
                        id: 'work-week',
                        label: m.work_week(),
                        icon: <Briefcase size={15} aria-hidden />,
                        keys: '5',
                        checked: nav.workWeek,
                        run: nav.toggleWorkWeek,
                      },
                    ]
                  : []),
                ...(timeGrid
                  ? [
                      {
                        id: 'full-day',
                        label: m.full_day(),
                        icon: <Clock size={15} aria-hidden />,
                        keys: 'F',
                        checked: nav.fullDay,
                        run: nav.toggleFullDay,
                      },
                    ]
                  : []),
                {
                  id: 'threads',
                  label: m.show_threads(),
                  icon: <Link2 size={15} aria-hidden />,
                  keys: 'K',
                  checked: nav.threads,
                  run: nav.toggleThreads,
                },
              ]}
            />
          )}
        </div>
        {/* The calendars share the actions' line, never a row of their own over the calendar: from `lg` they take
            what the line has to spare and, with too little, wrap with the actions under the period. Narrower, where
            the page scrolls, they are the bar's first line. */}
        <div
          data-row="filters"
          className="flex min-w-0 basis-full items-center max-lg:order-first lg:order-none lg:flex-[1_1_420px]"
        >
          <div className="relative min-w-0 flex-1">
            <div
              inert={selecting}
              className={`flex [scrollbar-width:none] items-center gap-2 overflow-x-auto md:[scrollbar-width:thin] ${selecting ? 'invisible' : ''}`}
            >
              {children}
            </div>
            {/* Over the filters, not in their place: the line keeps its height, its labels and its scrollbar, and the
                calendar stays. The inset leaves room for the focus rings, which the sideways scroll would cut. */}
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
        <div className="ml-auto flex min-h-10 items-center gap-1.5">
          <Hint title={m.help_event_title()} text={m.help_event()} />
          <Button
            className={`hidden items-center gap-2 text-muted md:flex ${COMPACT}`}
            icon={<Search size={15} aria-hidden />}
            label={m.search()}
            data-tip={`${m.palette_title()} · ${mod} K`}
            onClick={onSearch}
          >
            <Kbd>{mod} K</Kbd>
          </Button>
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
          <Menu label={m.more_actions()} items={menu} dot={attention} />
          <Hint title={m.help_more_title()} text={m.help_more()} />
          <div className="hidden items-center gap-1.5 md:flex">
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
