import { m } from '@lc/i18n/messages'
import type { PlanCalendar } from '@lc/plan-domain'
import {
  Bell,
  CircleHelp,
  EyeOff,
  Briefcase,
  Calendar,
  CalendarClock,
  CalendarSync,
  Clock,
  FileText,
  Globe,
  GraduationCap,
  History,
  Keyboard,
  Maximize,
  Maximize2,
  Printer,
  MoveHorizontal,
  PanelRight,
  Redo2,
  Repeat,
  Search,
  Settings,
  Share2,
  Trash2,
  Type,
  Undo2,
  Coffee,
  Link2,
  NotebookPen,
  ZoomIn,
  ZoomOut,
} from '@lc/ui'

import type { PlannerAction } from './planner-actions'
import type { PlannerViewState } from './use-planner-view'
import type { WidePanel, WidePanels } from './use-wide-panels'

export type DialogName =
  | 'calendars'
  | 'trash'
  | 'history'
  | 'catchUp'
  | 'review'
  | 'palette'
  | 'shortcuts'
  | 'zone'
  | 'busy'
  | 'integrations'
  | 'planFile'
  | 'sync'
  | 'syncReview'
  | 'export'
  | 'share'
  | 'countdown'
  | 'settings'
  | 'daysOff'
  | 'course'
  | 'routine'
  | 'notes'
  | 'goalDrafts'

interface Context {
  nav: PlannerViewState
  canEdit: boolean
  calendars: PlanCalendar[]
  /** How many calendars are switched off */
  hiddenCount: number
  history: { cursor: number; total: number; canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void }
  /** Name of the second time zone of the hour column, when one is chosen */
  secondZone?: string | undefined
  /**
   * The calendar integrations: `waiting` edits made in calendar apps wait for the person; `attention` when those or
   * a problem only the person can fix do
   */
  integrations: { waiting: number; attention: boolean }
  /** The host can give others an address of the calendar */
  canShare: boolean
  /** Present where the browser can show notifications: `lead` is how many minutes before a start they come */
  reminders?: { on: boolean; lead: number; toggle: () => void } | undefined
  /** Present where the browser can fill the whole screen */
  fullscreen?: { on: boolean; toggle: () => void } | undefined
  /** Present in the wide layout: which side panels are shown next to the calendar */
  panels?: { shown: WidePanels; toggle: (panel: WidePanel) => void } | undefined
  /** The help marks next to the main features */
  help: { on: boolean; toggle: () => void }
  /** Buttons with an icon show only the icon */
  iconsOnly: { on: boolean; toggle: () => void }
  trashCount: number
  /** How many notes the person has; absent where the host keeps no notes */
  notesCount?: number | undefined
  overdueCount: number
  open: (dialog: DialogName) => void
  newEvent: () => void
  shift: () => void
  only: (calendarId: string) => void
  showAll: () => void
}

const ICON = { size: 16, 'aria-hidden': true } as const

/**
 * Every action of the planner page, in the order the command search and the menus list them. `⋮` holds what is done
 * to the plan, the display menu how the calendar looks, and the settings are the app's bar's (docs/specs/toolbar.md).
 */
export function buildActions(ctx: Context): PlannerAction[] {
  const { nav, history } = ctx
  const go = m.palette_navigate()
  const view = m.view()
  const plan = m.palette_plan()
  const timeGrid = nav.view === 'week' || nav.view === 'day'
  // The app's bar holds the settings; where the calendar takes the whole window that bar is gone, and `⋮` has them.
  const settings = ctx.panels ? ('always' as const) : undefined

  const notes: PlannerAction[] =
    ctx.notesCount === undefined
      ? []
      : [
          {
            id: 'notes',
            group: plan,
            label: m.notes_dialog_title(),
            icon: <NotebookPen {...ICON} />,
            badge: ctx.notesCount || undefined,
            menu: 'always',
            run: () => ctx.open('notes'),
          },
        ]
  const editing: PlannerAction[] = [
    {
      id: 'undo',
      group: plan,
      label: m.undo(),
      icon: <Undo2 {...ICON} />,
      menu: 'narrow',
      disabled: !history.canUndo,
      run: history.undo,
    },
    {
      id: 'redo',
      group: plan,
      label: m.redo(),
      icon: <Redo2 {...ICON} />,
      menu: 'narrow',
      disabled: !history.canRedo,
      run: history.redo,
    },
    { id: 'new-event', group: plan, label: m.new_event(), keys: 'N', run: ctx.newEvent },
    {
      id: 'shift',
      group: plan,
      label: m.reschedule(),
      icon: <MoveHorizontal {...ICON} />,
      menu: 'narrow',
      run: ctx.shift,
    },
    {
      id: 'catch-up',
      group: plan,
      label: m.catchup(),
      icon: <CalendarClock {...ICON} />,
      badge: ctx.overdueCount || undefined,
      menu: 'always',
      run: () => ctx.open('catchUp'),
    },
    {
      id: 'days-off',
      group: plan,
      label: m.days_off(),
      icon: <Coffee {...ICON} />,
      menu: 'always',
      run: () => ctx.open('daysOff'),
    },
    {
      id: 'new-course',
      group: plan,
      label: m.new_course(),
      icon: <GraduationCap {...ICON} />,
      menu: 'always',
      run: () => ctx.open('course'),
    },
    {
      id: 'new-routine',
      group: plan,
      label: m.routine_new(),
      icon: <Repeat {...ICON} />,
      menu: 'always',
      run: () => ctx.open('routine'),
    },
    ...notes,
    {
      id: 'history',
      group: plan,
      label: m.history(),
      keys: 'H',
      icon: <History {...ICON} />,
      badge: history.total ? `${history.cursor}/${history.total}` : undefined,
      menu: 'always',
      run: () => ctx.open('history'),
    },
    {
      id: 'trash',
      group: plan,
      label: m.trash(),
      icon: <Trash2 {...ICON} />,
      badge: ctx.trashCount || undefined,
      menu: 'always',
      run: () => ctx.open('trash'),
    },
    {
      id: 'calendars',
      group: plan,
      label: m.manage_calendars(),
      keys: 'C',
      icon: <Calendar {...ICON} />,
      run: () => ctx.open('calendars'),
    },
  ]

  return [
    {
      id: 'search',
      group: plan,
      label: m.search(),
      icon: <Search {...ICON} />,
      menu: 'narrow',
      palette: false,
      run: () => ctx.open('palette'),
    },
    { id: 'today', group: go, label: m.go_today(), keys: 'T', run: nav.today },
    { id: 'previous', group: go, label: m.previous_period(), keys: '←', run: () => nav.step(-1) },
    { id: 'next', group: go, label: m.next_period(), keys: '→', run: () => nav.step(1) },
    { id: 'day', group: view, label: m.view_day(), keys: 'D', run: () => nav.show('day') },
    { id: 'week', group: view, label: m.view_week(), keys: 'W', run: () => nav.show('week') },
    { id: 'month', group: view, label: m.view_month(), keys: 'M', run: () => nav.show('month') },
    { id: 'year', group: view, label: m.view_year(), keys: 'Y', run: () => nav.show('year') },
    { id: 'list', group: view, label: m.view_list(), keys: 'L', run: () => nav.show('list') },
    {
      id: 'full-day',
      group: view,
      label: m.full_day_hint(),
      menuLabel: m.full_day(),
      keys: 'F',
      icon: <Clock {...ICON} />,
      checked: nav.fullDay,
      menu: timeGrid ? 'narrow' : undefined,
      display: timeGrid,
      run: nav.toggleFullDay,
    },
    {
      id: 'work-week',
      group: view,
      label: m.work_week_hint(),
      menuLabel: m.work_week(),
      keys: '5',
      icon: <Briefcase {...ICON} />,
      checked: nav.workWeek,
      menu: nav.view === 'week' ? 'narrow' : undefined,
      display: nav.view === 'week',
      run: nav.toggleWorkWeek,
    },
    {
      id: 'hide-done',
      group: view,
      label: m.hide_done_hint(),
      menuLabel: m.hide_done(),
      keys: 'X',
      icon: <EyeOff {...ICON} />,
      checked: nav.hideDone,
      menu: nav.view === 'list' || nav.view === 'year' ? undefined : 'narrow',
      display: nav.view !== 'list' && nav.view !== 'year',
      run: nav.toggleHideDone,
    },
    {
      id: 'threads',
      group: view,
      label: m.show_threads_hint(),
      menuLabel: m.show_threads(),
      keys: 'K',
      icon: <Link2 {...ICON} />,
      checked: nav.threads,
      menu: timeGrid || nav.view === 'month' ? 'narrow' : undefined,
      display: timeGrid || nav.view === 'month',
      run: nav.toggleThreads,
    },
    {
      id: 'zoom-in',
      group: view,
      label: m.zoom_in(),
      keys: '+',
      icon: <ZoomIn {...ICON} />,
      disabled: !nav.canZoomIn,
      display: timeGrid,
      divided: true,
      stays: true,
      run: nav.zoomIn,
    },
    {
      id: 'zoom-out',
      group: view,
      label: m.zoom_out(),
      keys: '-',
      icon: <ZoomOut {...ICON} />,
      disabled: !nav.canZoomOut,
      display: timeGrid,
      stays: true,
      run: nav.zoomOut,
    },
    {
      id: 'second-zone',
      group: view,
      label: m.second_zone(),
      icon: <Globe {...ICON} />,
      badge: ctx.secondZone,
      menu: 'narrow',
      display: timeGrid,
      divided: true,
      run: () => ctx.open('zone'),
    },
    {
      id: 'print',
      group: view,
      label: m.print_view_hint(),
      menuLabel: m.print_view(),
      icon: <Printer {...ICON} />,
      menu: 'narrow',
      display: true,
      divided: !timeGrid && nav.view === 'month',
      run: () => window.print(),
    },
    {
      id: 'expand',
      group: view,
      label: nav.expanded ? m.collapse() : m.expand_hint(),
      menuLabel: m.expand(),
      keys: 'E',
      icon: <Maximize2 {...ICON} />,
      checked: nav.expanded,
      menu: 'narrow',
      run: nav.toggleExpanded,
    },
    ...(ctx.fullscreen
      ? [
          {
            id: 'fullscreen',
            group: view,
            label: ctx.fullscreen.on ? m.fullscreen_exit() : m.fullscreen_hint(),
            menuLabel: m.fullscreen(),
            keys: 'Shift+F',
            icon: <Maximize {...ICON} />,
            checked: ctx.fullscreen.on,
            menu: 'narrow' as const,
            run: ctx.fullscreen.toggle,
          },
        ]
      : []),
    ...(ctx.panels
      ? [
          {
            id: 'panel-next',
            group: view,
            label: ctx.panels.shown.next ? m.panel_next_hide() : m.panel_next_show(),
            menuLabel: m.panel_next(),
            icon: <PanelRight {...ICON} />,
            checked: ctx.panels.shown.next,
            menu: 'narrow' as const,
            run: () => ctx.panels?.toggle('next'),
          },
          {
            id: 'panel-insights',
            group: view,
            label: ctx.panels.shown.insights ? m.panel_insights_hide() : m.panel_insights_show(),
            menuLabel: m.panel_insights(),
            icon: <PanelRight {...ICON} />,
            checked: ctx.panels.shown.insights,
            menu: 'narrow' as const,
            run: () => ctx.panels?.toggle('insights'),
          },
        ]
      : []),
    {
      id: 'plan-file',
      group: plan,
      label: m.open_plan_file(),
      icon: <FileText {...ICON} />,
      menu: settings,
      run: () => ctx.open('planFile'),
    },
    {
      id: 'integrations',
      group: plan,
      label: m.integrations_title(),
      icon: <CalendarSync {...ICON} />,
      badge: ctx.integrations.waiting ? (
        String(ctx.integrations.waiting)
      ) : ctx.integrations.attention ? (
        <span aria-hidden className="inline-block size-2 rounded-full bg-today" data-red="late" />
      ) : undefined,
      menu: ctx.integrations.waiting || ctx.integrations.attention ? ('always' as const) : settings,
      run: () => ctx.open('integrations'),
    },
    ...(ctx.canShare
      ? [
          {
            id: 'share',
            group: plan,
            label: m.share_calendar(),
            icon: <Share2 {...ICON} />,
            menu: settings,
            run: () => ctx.open('share'),
          },
        ]
      : []),
    ...(ctx.reminders
      ? [
          {
            id: 'reminders',
            group: plan,
            label: m.reminders({ count: ctx.reminders.lead }),
            menuLabel: m.reminders_short(),
            icon: <Bell {...ICON} />,
            checked: ctx.reminders.on,
            menu: settings,
            run: ctx.reminders.toggle,
          },
        ]
      : []),
    { id: 'review', group: view, label: m.review_open(), run: () => ctx.open('review') },
    ...(ctx.canEdit ? editing : []),
    {
      id: 'help',
      group: plan,
      label: m.help_toggle(),
      icon: <CircleHelp {...ICON} />,
      checked: ctx.help.on,
      menu: settings,
      run: ctx.help.toggle,
    },
    {
      id: 'icons-only',
      group: plan,
      label: m.icons_only(),
      icon: <Type {...ICON} />,
      checked: ctx.iconsOnly.on,
      menu: settings,
      run: ctx.iconsOnly.toggle,
    },
    {
      id: 'settings',
      group: plan,
      label: m.settings(),
      icon: <Settings {...ICON} />,
      menu: settings,
      run: () => ctx.open('settings'),
    },
    {
      id: 'shortcuts',
      group: plan,
      label: m.shortcuts(),
      keys: '?',
      icon: <Keyboard {...ICON} />,
      menu: settings,
      run: () => ctx.open('shortcuts'),
    },
    ...ctx.calendars.map((c) => ({
      id: `only-${c.id}`,
      group: m.calendars(),
      label: m.calendar_only({ name: c.name }),
      run: () => ctx.only(c.id),
    })),
    ...(ctx.hiddenCount
      ? [{ id: 'show-all', group: m.calendars(), label: m.calendars_show_all(), run: ctx.showAll }]
      : []),
  ]
}
