import { isConnectionId } from '@lc/plan-domain'

import { SIGN_IN_ENDS, type SignInEnd } from '../../../features/calendar-sync'

export type PlannerView = 'day' | 'week' | 'month' | 'year' | 'list'
export type PlannerZoom = 'compact' | 'large'
/** The dialogs another page, or the app's settings, may ask the planner to open */
export type PlannerDialog = 'catchUp' | 'settings' | 'integrations' | 'share' | 'planFile' | 'shortcuts' | 'notes'

/** What the planner keeps in the URL, so a week, a view or an event can be linked and survives a reload. */
export interface PlannerSearch {
  /** Monday of the visible week, YYYY-MM-DD */
  week?: string | undefined
  /** The day of the day view, YYYY-MM-DD; without it the day view shows today */
  day?: string | undefined
  view?: PlannerView | undefined
  /** The week grid shows Monday to Friday only */
  workWeek?: true | undefined
  /** The time scale of the day and week grids; without it an hour has its usual height */
  zoom?: PlannerZoom | undefined
  /** The week grid shows all 24 hours instead of only the hours that have events */
  fullDay?: true | undefined
  /**
   * The calendar takes the whole window: the header and the runway are hidden, the side panels show only when
   * turned on
   */
  expanded?: true | undefined
  /** Sessions marked done are left out of the day, week and month views */
  hideDone?: true | undefined
  /** The week and month grids draw no thread between the parts of a topic or the sittings of a session */
  threads?: false | undefined
  /** uid of the event whose dialog is open */
  event?: string | undefined
  /** A notification of a meeting on a session opened the planner: the row of what waits shows its offer */
  conflict?: string | undefined
  /** The done sessions without a time open in a list, to fill in how long each took */
  fill?: true | undefined
  /** The calendar connection a sign-in just came back for (`isConnectionId`); its dialog opens to say how it went */
  link?: string | undefined
  /** How that sign-in went */
  signin?: SignInEnd | undefined
  /** A dialog to open on arrival: another page links here to fix what it shows */
  open?: PlannerDialog | undefined
  /** The review of the week of this Monday opens, YYYY-MM-DD */
  review?: string | undefined
  /** Reschedule opens from this day, YYYY-MM-DD */
  reschedule?: string | undefined
  /** The way back recommended after missed sessions is shown on arrival, as the Today page asks */
  startAgain?: true | undefined
  /** The sessions outside the study hours are shown moved into them on arrival, as the Settings page asks */
  intoHours?: true | undefined
  /** The shares Today chose for the weeks back from sick leave, `0.5,0.75`: the plan is shown on arrival, once */
  returnWeeks?: string | undefined
  /** With `reschedule`: the calendar to re-balance */
  calendar?: string | undefined
}

const VIEWS: readonly unknown[] = ['day', 'week', 'month', 'year', 'list'] satisfies PlannerView[]
const DATE = /^\d{4}-\d{2}-\d{2}$/
const isView = (value: unknown): value is PlannerView => VIEWS.includes(value)
const DIALOGS: readonly unknown[] = [
  'catchUp',
  'settings',
  'integrations',
  'share',
  'planFile',
  'shortcuts',
  'notes',
] satisfies PlannerDialog[]
const isDialog = (value: unknown): value is PlannerDialog => DIALOGS.includes(value)
const SIGN_INS: readonly unknown[] = SIGN_IN_ENDS
const isSignInEnd = (value: unknown): value is SignInEnd => SIGN_INS.includes(value)

const SHARES = /^(?:0\.\d{1,2}|1)(?:,(?:0\.\d{1,2}|1))*$/

export const parsePlannerSearch = (search: Record<string, unknown>): PlannerSearch => ({
  week: typeof search.week === 'string' && DATE.test(search.week) ? search.week : undefined,
  day: typeof search.day === 'string' && DATE.test(search.day) ? search.day : undefined,
  view: isView(search.view) ? search.view : undefined,
  workWeek: search.workWeek === true ? true : undefined,
  zoom: search.zoom === 'compact' || search.zoom === 'large' ? search.zoom : undefined,
  fullDay: search.fullDay === true ? true : undefined,
  expanded: search.expanded === true ? true : undefined,
  hideDone: search.hideDone === true ? true : undefined,
  threads: search.threads === false ? false : undefined,
  event: typeof search.event === 'string' && search.event ? search.event : undefined,
  conflict: typeof search.conflict === 'string' && search.conflict ? search.conflict : undefined,
  fill: search.fill === true ? true : undefined,
  link: isConnectionId(search.link) ? search.link : undefined,
  signin: isSignInEnd(search.signin) ? search.signin : undefined,
  open: isDialog(search.open) ? search.open : undefined,
  review: typeof search.review === 'string' && DATE.test(search.review) ? search.review : undefined,
  reschedule: typeof search.reschedule === 'string' && DATE.test(search.reschedule) ? search.reschedule : undefined,
  startAgain: search.startAgain === true ? true : undefined,
  intoHours: search.intoHours === true ? true : undefined,
  returnWeeks:
    typeof search.returnWeeks === 'string' && SHARES.test(search.returnWeeks) ? search.returnWeeks : undefined,
  calendar: typeof search.calendar === 'string' && search.calendar ? search.calendar : undefined,
})
