import { fmtDay, fmtDuration, fmtFactor, fmtRatio } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  applyChange,
  applyEdits,
  bookRest,
  emptyEdits,
  groupOf,
  hm,
  HOUR,
  isSession,
  likelyLength,
  parseLocal,
  toLocalString,
  toMinsk,
  type BusyBlock,
  type Plan,
  type PlanChange,
  type PlanEvent,
  ymd,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import {
  earlyOffer,
  focusSnapshot,
  EMPTY_FOCUS,
  reduceFocus,
  type FocusCommand,
  type FocusState,
} from '@lc/plan-domain/focus'
import { coursePace, forecastAccuracy } from '@lc/plan-domain/insights'
import { afterFinish, type NoteSection, type SessionNote } from '@lc/plan-domain/notes'
import { INPUT } from '@lc/ui'
import { asRead, clearIconsOnly, fakeFullscreen } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo, useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { planSummary } from '../../../shared/lib'
import { sittingLabel } from '../../../shared/ui'
import { DEBRIEF_SETTLED_KEY, type NotesSource } from '../../../widgets/session-notes'
import type { FocusSource } from '../model/use-shared-watch'
import { FocusPage } from './FocusPage'

/** Keeps `expanded` the way the app keeps it in the URL. */
function Host(props: ComponentProps<typeof FocusPage>) {
  const [expanded, setExpanded] = useState(props.expanded ?? false)
  return (
    <FocusPage
      {...props}
      expanded={expanded}
      onExpandedChange={(next) => {
        props.onExpandedChange?.(next)
        setExpanded(next)
      }}
    />
  )
}

const meta = {
  title: 'Planner/Page/FocusPage',
  component: FocusPage,
  parameters: { layout: 'fullscreen' },
  args: {
    plan: fixturePlan,
    canEdit: true,
    now: fixtureNow,
    onChange: fn(async (_change: PlanChange) => {}),
    onExpandedChange: fn(),
  },
  argTypes: { plan: { control: false } },
  render: (args) => <Host {...args} />,
} satisfies Meta<typeof FocusPage>

// The stand runs every story in Russian too.
const START = /Start|Resume|Начать|Продолжить/
const PAUSE = /Pause|Пауза/
const FINISH = /Finish|Готово/
const TAKE_BREAK = /Take a break|Сделать перерыв/
const BACK_TO_WORK = /Back to work|Вернуться к работе/

const open = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done))
const MINUTE = 60_000
const hiddenCalendar = fixturePlan.calendars.find((c) => fixturePlan.events.some((e) => e.calendar === c.id))
const hiddenCalendarPlan: Plan = {
  ...fixturePlan,
  calendars: fixturePlan.calendars.map((c) => (c.id === hiddenCalendar?.id ? { ...c, hidden: true } : c)),
}
const hiddenSummary = m.plan_summary({
  events: m.events_count({ count: fixturePlan.events.filter((e) => e.calendar !== hiddenCalendar?.id).length }),
  calendars: m.in_calendars({ count: fixturePlan.calendars.length - 1 }),
  date: fmtDay(parseLocal(fixturePlan.meta.planEnd)),
})
const planned = parseLocal(open.end) - parseLocal(open.start)

const FOCUS_KEYS = ['learning-curve:focus', 'learning-curve:focus-breaks', 'learning-curve:focus-glass']
const clearFocus = () => {
  for (const key of FOCUS_KEYS) localStorage.removeItem(key)
}
const fresh = () => {
  clearFocus()
  localStorage.removeItem(DEBRIEF_SETTLED_KEY)
  return clearFocus
}
/** The stopwatch of the open session, paused at `banked` ms */
const timing = (banked: number) =>
  localStorage.setItem('learning-curve:focus', JSON.stringify({ uid: open.uid, banked, startedAt: null }))
const stored = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null')
const two = (value: number) => String(value).padStart(2, '0')
/** `25:00`, or `1:05:00` from an hour on, as the page writes a time */
const stopwatch = (ms: number) => {
  const seconds = Math.round(ms / 1000)
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`
  return seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${rest}` : rest
}
const glassOf = (canvasElement: HTMLElement) => {
  const glass = canvasElement.querySelector('canvas')
  if (!glass) throw new Error('No hourglass')
  return glass
}
/** The one large number, whichever way it counts */
const timerOf = (canvasElement: HTMLElement) => {
  const digits = canvasElement.querySelector<HTMLElement>('[data-reading]')
  if (!digits) throw new Error('No digits')
  return digits
}
/** Opens the panel behind the hourglass button and presses the choice named `name` */
async function choose(canvasElement: HTMLElement, name: string) {
  const page = within(canvasElement)
  const choice = page.queryByRole('button', { name })
  if (!choice) await userEvent.click(await page.findByRole('button', { name: m.focus_settings() }))
  await userEvent.click(await page.findByRole('button', { name }))
}

export default meta
type Story = StoryObj<typeof meta>

/**
 * The session in progress, or the next one that is not done, with a stopwatch. `Start` runs it, `Finish` sends one
 * `session.finish` that marks the session done and logs the time in whole minutes, with the real start and pauses.
 */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await expect(canvas.getByRole('button', { name: PAUSE })).toBeVisible()
    // A stopwatch that has counted almost nothing logs the least a session may take.
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 20))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    await expect(args.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session.finish', actual: 5, paused: 0 }),
    )
  },
}

/**
 * After Finish the status line offers to leave the session open: it is marked not finished, nothing is booked, and
 * it waits in the Unfinished list for the next time.
 */
export const FinishedLeaveOpen: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    await userEvent.click(await canvas.findByRole('button', { name: m.focus_unfinished_open() }))
    await expect(args.onChange).toHaveBeenLastCalledWith({
      type: 'event.patch',
      uid: open.uid,
      patch: { unfinished: true },
    })
    await expect(await canvas.findByText(m.focus_unfinished_done())).toBeVisible()
  },
}

/** A stopwatch left running: three times the plan. */
const forgotten = () => {
  clearFocus()
  timing(3 * planned)
  return clearFocus
}
const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)

/**
 * A run longer than twice the plan, or past midnight, is not logged at once: Focus asks whether all of it was work.
 * A time chosen there is logged as recalled, without the stopwatch's record.
 */
export const LongRunAsks: Story = {
  beforeEach: forgotten,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    const body = bodyOf(canvasElement)
    await waitFor(() => expect(body.getByText(m.focus_check_title())).toBeVisible())
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.spent_as_planned() }))
    await userEvent.click(body.getByRole('button', { name: m.focus_log_time({ time: fmtDuration(planned) }) }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: open.uid,
      patch: { done: true, actual: planned / MINUTE },
    })
  },
}

/** Saying yes logs the whole run as the stopwatch measured it. */
export const LongRunAllOfIt: Story = {
  beforeEach: forgotten,
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: FINISH }))
    const all = m.focus_check_all({ time: fmtDuration(3 * planned) })
    await userEvent.click(await bodyOf(canvasElement).findByRole('button', { name: all }))
    await expect(args.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session.finish', uid: open.uid, actual: (3 * planned) / MINUTE }),
    )
  },
}

/** After Finish the logged time can be corrected; the new one is a time recalled, not measured. */
export const AdjustAfterFinish: Story = {
  beforeEach: fresh,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    await userEvent.click(await canvas.findByRole('button', { name: m.focus_adjust() }))
    const body = bodyOf(canvasElement)
    await waitFor(() => expect(body.getByText(m.focus_adjust_title())).toBeVisible())
    const field = body.getByRole('spinbutton', { name: m.focus_minutes_label() })
    await userEvent.clear(field)
    await userEvent.type(field, '50')
    await userEvent.click(body.getByRole('button', { name: m.focus_log_time({ time: fmtDuration(50 * MINUTE) }) }))
    await expect(args.onChange).toHaveBeenLastCalledWith({ type: 'event.patch', uid: open.uid, patch: { actual: 50 } })
    const logged = m.focus_logged({ title: open.title, time: fmtDuration(50 * MINUTE) })
    await expect(await canvas.findByText(asRead(logged))).toBeVisible()
  },
}

/** Finish pressed by mistake: Undo opens the session again and gives the stopwatch its time back. */
export const UndoFinish: Story = {
  beforeEach: fresh,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    await userEvent.click(await canvas.findByRole('button', { name: m.undo() }))
    await expect(args.onChange).toHaveBeenLastCalledWith({ type: 'event.patch', uid: open.uid, patch: { done: false } })
    await expect(await canvas.findByRole('button', { name: FINISH })).toBeEnabled()
    await expect(stored('learning-curve:focus')).toMatchObject({ uid: open.uid, startedAt: null })
  },
}

/** After Finish the status line says how long the stopwatch stood paused, apart from the time worked. */
export const FinishShowsPause: Story = {
  beforeEach: () => {
    clearFocus()
    const began = Date.now() - 30 * MINUTE
    localStorage.setItem(
      'learning-curve:focus',
      JSON.stringify({ uid: open.uid, banked: 20 * MINUTE, startedAt: null, began }),
    )
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    // Past midnight Finish asks first; all of it was work here.
    const all = bodyOf(canvasElement).queryByRole('button', {
      name: m.focus_check_all({ time: fmtDuration(20 * MINUTE) }),
    })
    if (all) await userEvent.click(all)
    await expect(await canvas.findByText(asRead(m.spent_paused({ time: fmtDuration(10 * MINUTE) })))).toBeVisible()
  },
}

/** The fixture with every done study session logged at `ratio` times its plan. */
const studyLoggedAt = (ratio: number): Plan => ({
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e.done && isSession(e) && e.kind === 'study'
      ? { ...e, actual: Math.round(((parseLocal(e.end) - parseLocal(e.start)) / MINUTE) * ratio) }
      : e,
  ),
})
const nextStudy = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && e.kind === 'study'))
const slower = studyLoggedAt(1.25)
/** The pace Progress shows for a course: the one Focus must tell its sessions (SC-pace-focus) */
const paceOf = (plan: Plan, calendar: string) => {
  const pace = coursePace(plan, fixtureNow, calendar)
  if (!pace) throw new Error(`too few logged for a pace of ${calendar}`)
  return pace
}
const alike = paceOf(slower, nextStudy.calendar).logged
const hiddenGlass = () => {
  clearFocus()
  localStorage.setItem('learning-curve:focus-breaks', JSON.stringify({ mode: 'session', face: 'none' }))
  return clearFocus
}

/**
 * Enough of the course's sessions are logged: under the time left the page says its pace and how long this one will
 * probably take at it, and a tick on the bar marks that length. The digits stand alone here, so the bar is drawn.
 */
export const SessionsLikeThis: Story = {
  args: { plan: slower, session: nextStudy.uid },
  beforeEach: hiddenGlass,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const line = m.focus_pace_course({ ratio: fmtRatio(1.25), count: alike, time: fmtDuration(75 * MINUTE) })
    await expect(await canvas.findByText(asRead(line))).toBeVisible()
    await expect(canvasElement.querySelector('[data-tick="typical"]')).not.toBeNull()
  },
}

/** Too few sessions like this one are logged to say anything: no line and no tick. */
export const TooFewLikeThis: Story = {
  args: { session: nextStudy.uid },
  beforeEach: hiddenGlass,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByRole('timer')).toBeVisible()
    await expect(canvasElement.querySelector('[data-tick="typical"]')).toBeNull()
  },
}

/** After Finish the status line puts the session's own ratio next to the course's pace. */
export const FinishedComparesWithTypical: Story = {
  args: { plan: slower, session: nextStudy.uid },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    const pace = m.focus_logged_pace_course({ factor: fmtFactor(1.25), count: alike })
    await expect(await canvas.findByText(pace)).toBeVisible()
  },
}

/** The certificates' study sessions logged at ×1 and ×2 in turn: their typical session and their pace part. */
const uneven: Plan = (() => {
  let i = 0
  return {
    ...fixturePlan,
    events: fixturePlan.events.map((e) => {
      if (!e.done || !isSession(e) || e.calendar !== nextStudy.calendar) return e
      const ratio = i++ % 2 ? 2 : 1
      return { ...e, actual: Math.round(((parseLocal(e.end) - parseLocal(e.start)) / MINUTE) * ratio) }
    }),
  }
})()

/**
 * Focus tells a session the pace Progress shows for its course, the hours spent ÷ the hours planned of its logged
 * sessions, and the same again after Finish: not the typical session of its kind, a second number beside the first
 * (SC-pace-focus).
 */
export const OnePaceWithProgress: Story = {
  args: { plan: uneven, session: nextStudy.uid },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const shown = forecastAccuracy(uneven, fixtureNow, nextStudy.calendar)
    const pace = paceOf(uneven, nextStudy.calendar)
    await expect(pace).toMatchObject({ pace: shown.pace, logged: shown.logged, basis: 'course' })
    const time = fmtDuration(likelyLength(parseLocal(nextStudy.end) - parseLocal(nextStudy.start), pace.pace))
    const line = m.focus_pace_course({ ratio: fmtRatio(pace.pace), count: pace.logged, time })
    await expect(await canvas.findByText(asRead(line))).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    const after = m.focus_logged_pace_course({ factor: fmtFactor(pace.pace), count: pace.logged })
    await expect(await canvas.findByText(after)).toBeVisible()
  },
}

const nextOfLlm = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && e.calendar === 'hfllm'))

/**
 * A course with too few logged sessions of its own: its session is told every course's pace, as its forecast on
 * Progress borrows it, and says so.
 */
export const EveryCoursesPaceWhileTooFew: Story = {
  args: { plan: slower, session: nextOfLlm.uid },
  beforeEach: hiddenGlass,
  play: async ({ canvasElement }) => {
    const pace = paceOf(slower, 'hfllm')
    await expect(pace.basis).toBe('all')
    const time = fmtDuration(likelyLength(parseLocal(nextOfLlm.end) - parseLocal(nextOfLlm.start), pace.pace))
    const line = m.focus_pace_all({ ratio: fmtRatio(pace.pace), count: pace.logged, time })
    await expect(await within(canvasElement).findByText(asRead(line))).toBeVisible()
  },
}

/** On a read-only host the time can be measured but not logged: there is no `Finish`. */
export const ReadOnly: Story = { args: { canEdit: false } }

/**
 * With breaks of 25 + 5 minutes, 26 minutes in: the break is due. Taking it pauses the stopwatch and counts the rest
 * down; going back to work before it ends runs the stopwatch again.
 */
export const Breaks: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    localStorage.setItem(
      'learning-curve:focus',
      JSON.stringify({ uid: open.uid, banked: 26 * 60_000, startedAt: null }),
    )
    localStorage.setItem('learning-curve:focus-breaks', 'short')
    return () => {
      localStorage.removeItem('learning-curve:focus')
      localStorage.removeItem('learning-curve:focus-breaks')
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: TAKE_BREAK }))
    // On a break the large number is the break, counting down.
    await waitFor(() => expect(timerOf(canvasElement)).toHaveTextContent(/^0?(5:00|4:5\d)$/))
    await expect(timerOf(canvasElement)).toHaveAccessibleName(m.focus_caption_break())
    await userEvent.click(canvas.getByRole('button', { name: BACK_TO_WORK }))
    await expect(canvas.getByRole('button', { name: PAUSE })).toBeVisible()
    await expect(canvas.queryByRole('button', { name: TAKE_BREAK })).toBeNull()
  },
}

// The browser's full screen as the story sees it; set up anew before each story that uses it.
let screen: ReturnType<typeof fakeFullscreen> | null = null
const withScreen = () => {
  screen = fakeFullscreen()
  return screen.restore
}

const stopwatchOf = (canvasElement: HTMLElement) => {
  const box = timerOf(canvasElement).closest('section')
  if (!box) throw new Error('The stopwatch is not in a section')
  return box
}

/**
 * The page has no header of its own: the app's bar names it and holds Expand and Full screen. It still says what it
 * is to a screen reader.
 */
export const NoHeaderOfItsOwn: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    stopwatchOf(canvasElement)
    await expect(page.queryByRole('banner')).toBeNull()
    await expect(page.getByRole('heading', { level: 1, name: m.nav_today() })).toBeInTheDocument()
    await expect(page.queryByRole('button', { name: m.expand() })).toBeNull()
    await expect(page.queryByRole('button', { name: m.fullscreen() })).toBeNull()
  },
}

/** The page starts with the plan's name and the line about it, as the other top pages do. */
export const ShowsThePlanHeading: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(page.getByRole('heading', { level: 2, name: fixturePlan.meta.title })).toBeVisible()
    await expect(page.getByText(planSummary(fixturePlan))).toBeVisible()
  },
}

/** The line counts what the plan shows: a calendar hidden from the list is not in it, as on the Plan page. */
export const SummaryLeavesHiddenCalendarsOut: Story = {
  args: { plan: hiddenCalendarPlan },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(page.getByText(hiddenSummary)).toBeVisible()
  },
}

/**
 * Expand gives the stopwatch the whole window: it reaches the bottom of the window, with the queue still beside it.
 * Collapse, at the top of the stopwatch, brings the page back.
 */
export const ExpandFillsTheWindow: Story = {
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement)
    stopwatchOf(canvasElement)
    await userEvent.keyboard('e')
    await expect(args.onExpandedChange).toHaveBeenCalledWith(true)
    await waitFor(() =>
      expect(window.innerHeight - stopwatchOf(canvasElement).getBoundingClientRect().bottom).toBeLessThan(40),
    )
    await expect(page.getByRole('heading', { name: m.focus_later() })).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: m.collapse() }))
    await expect(args.onExpandedChange).toHaveBeenLastCalledWith(false)
    await waitFor(() => expect(page.queryByRole('button', { name: m.collapse() })).toBeNull())
  },
}

/** A list of sessions longer than the window scrolls in its own card; the page beside it stays (SEC-list-scrolls). */
export const ALongDayScrollsInItsCard: Story = {
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  play: async ({ canvasElement }) => {
    const later = await within(canvasElement).findByRole('heading', { name: m.focus_later() })
    const list = later.closest('aside')
    if (!list) throw new Error('No list')
    const text = later.nextElementSibling
    if (!text) throw new Error('Nothing later')
    // As a day of many sessions would.
    for (let copy = 0; copy < 5; copy += 1) list.append(text.cloneNode(true))
    const root = canvasElement.ownerDocument.documentElement
    await waitFor(() => expect(list.scrollHeight).toBeGreaterThan(list.clientHeight))
    const watch = stopwatchOf(canvasElement).getBoundingClientRect().bottom
    await expect(list.getBoundingClientRect().bottom).toBeLessThanOrEqual(Math.max(watch, window.innerHeight))
    await expect(root.scrollHeight).toBeLessThanOrEqual(Math.max(watch + 17, window.innerHeight))
  },
}

/** Full screen lays the page out as Expand does, across the whole screen; leaving it brings the page back. */
export const FullScreen: Story = {
  beforeEach: withScreen,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    stopwatchOf(canvasElement)
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
    await expect(page.queryByRole('button', { name: m.expand() })).toBeNull()
    await userEvent.click(await page.findByRole('button', { name: m.fullscreen_exit() }))
    await expect(screen?.calls.exits).toBe(1)
    await waitFor(() => expect(page.queryByRole('button', { name: m.fullscreen_exit() })).toBeNull())
  },
}

/** How the page works is a help mark on the stopwatch, shown with the other marks. */
export const HowItWorksIsAHelpMark: Story = {
  parameters: { help: true },
  play: async ({ canvasElement }) => {
    const box = within(stopwatchOf(canvasElement))
    await expect(box.getByRole('button', { name: m.help_focus_title() })).toBeVisible()
  },
}

/** The planner's keys work here too: E expands, Shift + F fills the screen. */
export const ExpandAndFullScreenByKeys: Story = {
  beforeEach: withScreen,
  play: async ({ args, canvasElement }) => {
    stopwatchOf(canvasElement)
    await userEvent.keyboard('e')
    await expect(args.onExpandedChange).toHaveBeenCalledWith(true)
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
  },
}

/** In the icons-only mode the stopwatch's buttons show only their icons; their names stay for a screen reader. */
export const IconsOnly: Story = {
  // As the app's head script sets it.
  beforeEach: () => {
    document.documentElement.setAttribute('data-icons', 'only')
    return clearIconsOnly
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const start = page.getByRole('button', { name: START })
    await expect(within(start).getByText(START).getBoundingClientRect().width).toBeLessThanOrEqual(1)
  },
}

/**
 * The hourglass stands beside the digits, above them on a phone, and holds the planned session: the sand in the
 * top is the time left.
 */
export const TheGlassBesideTheDigits: Story = {
  args: { session: open.uid },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const glass = await waitFor(() => glassOf(canvasElement))
    await waitFor(() => expect(glass.getBoundingClientRect().height).toBeGreaterThan(100))
    const box = glass.getBoundingClientRect()
    const digits = timerOf(canvasElement).getBoundingClientRect()
    if (window.innerWidth >= 701) await expect(box.right).toBeLessThanOrEqual(digits.left)
    else await expect(box.bottom).toBeLessThanOrEqual(digits.top)
  },
}

/** A break being taken is kept: a reload finds it counting down by the wall clock, with the stopwatch paused. */
export const ABreakSurvivesAReload: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    timing(25 * MINUTE)
    localStorage.setItem('learning-curve:focus-breaks', 'short')
    localStorage.setItem(
      'learning-curve:focus-glass',
      JSON.stringify({ uid: open.uid, from: 25 * MINUTE, restUntil: Date.now() + 3 * MINUTE, rest: 5 * MINUTE }),
    )
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(/^0?(3:00|2:5\d)$/)).toBeVisible()
    await expect(canvas.getByRole('button', { name: BACK_TO_WORK })).toBeVisible()
    await expect(canvas.queryByRole('button', { name: TAKE_BREAK })).toBeNull()
  },
}

/** "Later" is kept too: after a reload the skipped break is not due again, and the next one is a whole block on. */
export const ASkippedBreakStaysSkipped: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    timing(30 * MINUTE)
    localStorage.setItem('learning-curve:focus-breaks', 'short')
    localStorage.setItem(
      'learning-curve:focus-glass',
      JSON.stringify({ uid: open.uid, from: 27 * MINUTE, restUntil: null, rest: 0 }),
    )
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('timer', { name: m.focus_caption_to_break() })).toHaveTextContent('22:00')
    await expect(canvas.queryByRole('button', { name: TAKE_BREAK })).toBeNull()
  },
}

/** A rhythm of your own. The minutes are stored when a field is left or Enter is pressed, not while typing. */
export const ACustomRhythm: Story = {
  args: { session: open.uid },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await choose(canvasElement, m.focus_glass_custom())
    const work = page.getByLabelText(m.focus_glass_work())
    await expect(work).toHaveValue(30)
    await userEvent.clear(work)
    await userEvent.type(work, '40')
    await expect(stored('learning-curve:focus-breaks')).toMatchObject({ work: 30 })
    await userEvent.keyboard('{Enter}')
    await expect(page.getByRole('timer', { name: m.focus_caption_to_break() })).toHaveTextContent('40:00')
    await expect(stored('learning-curve:focus-breaks')).toMatchObject({ mode: 'custom', work: 40, rest: 5 })
  },
}

/** The heights of the rhythm's minute fields, work and rest, with the custom rhythm chosen */
async function rhythmFieldHeights(canvasElement: HTMLElement): Promise<number[]> {
  await choose(canvasElement, m.focus_glass_custom())
  const page = within(canvasElement)
  // The laid-out height: the panel may still be scaling in as it opens.
  return [m.focus_glass_work(), m.focus_glass_rest()].map((label) => page.getByLabelText(label).offsetHeight)
}

/** On a phone each minute field of the rhythm takes a finger: at least 44 px tall. */
export const ACustomRhythmOnAPhone: Story = {
  args: { session: open.uid },
  beforeEach: fresh,
  globals: { viewport: { value: 'phone375', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(Math.min(...(await rhythmFieldHeights(canvasElement)))).toBeGreaterThanOrEqual(44)
  },
}

/** With a pointer the minute fields stay as compact as the panel's other lines. */
export const ACustomRhythmWithAPointer: Story = {
  args: { session: open.uid },
  beforeEach: fresh,
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(Math.max(...(await rhythmFieldHeights(canvasElement)))).toBeLessThan(36)
  },
}

/**
 * The picture beside the digits is chosen behind the hourglass button, and the choice is kept: the hourglass, a grid
 * of minutes, a strip of sand, a ring, or the digits alone over the bar of the session.
 */
export const ChooseAFace: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    timing(20 * MINUTE)
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => glassOf(canvasElement))
    await choose(canvasElement, m.focus_face_grid())
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-minute="done"]')).toHaveLength(20))
    await expect(stored('learning-curve:focus-breaks')).toMatchObject({ face: 'grid' })
    await choose(canvasElement, m.focus_face_strip())
    await waitFor(() => expect(glassOf(canvasElement).width).toBe(84))
    await choose(canvasElement, m.focus_face_ring())
    await waitFor(() => expect(canvasElement.querySelector('[data-arc="block"]')).not.toBeNull())
    await choose(canvasElement, m.focus_face_none())
    await expect(canvasElement.querySelector('canvas, [data-arc], [data-minute]')).toBeNull()
    await expect(stored('learning-curve:focus-breaks')).toMatchObject({ face: 'none' })
    await choose(canvasElement, m.focus_glass())
    await waitFor(() => expect(glassOf(canvasElement).width).toBe(31))
  },
}

/**
 * The large number is what the picture shows. A face that runs out, the hourglass or the ring, is read as a
 * countdown, with the time worked small under it; a face that fills up is read as the stopwatch.
 */
export const TheNumberSaysWhatThePictureShows: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    timing(20 * MINUTE)
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const left = stopwatch(planned - 20 * MINUTE)
    await expect(await page.findByRole('timer', { name: m.focus_caption_left() })).toHaveTextContent(left)
    await expect(page.getByText(m.focus_worked_time({ time: '20:00' }))).toBeVisible()
    await choose(canvasElement, m.focus_face_ring())
    await expect(page.getByRole('timer', { name: m.focus_caption_left() })).toHaveTextContent(left)
    for (const face of [m.focus_face_grid(), m.focus_face_strip(), m.focus_face_none()]) {
      // oxlint-disable-next-line no-await-in-loop -- one face after another, as a person tries them
      await choose(canvasElement, face)
      await expect(page.getByRole('timer', { name: m.focus_elapsed() })).toHaveTextContent('20:00')
    }
  },
}

/** Past the plan a countdown counts what is over it, with a plus, and the number turns the colour of today's line. */
export const OverThePlanTheNumberTurns: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    timing(planned + 5 * MINUTE)
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const digits = await page.findByRole('timer', { name: m.focus_caption_over() })
    await expect(digits).toHaveTextContent('+05:00')
    const calm = getComputedStyle(page.getByRole('heading', { level: 2, name: open.title })).color
    await expect(getComputedStyle(digits).color).not.toBe(calm)
  },
}

/** A press on the hourglass is a press on Start, and the next one on Pause. */
export const APressOnTheGlassStartsAndPauses: Story = {
  args: { session: open.uid },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const glass = await waitFor(() => glassOf(canvasElement))
    await userEvent.click(glass)
    await expect(await page.findByRole('button', { name: PAUSE })).toBeVisible()
    await userEvent.click(glassOf(canvasElement))
    await expect(await page.findByRole('button', { name: m.focus_resume() })).toBeVisible()
  },
}

/** The ring holds the digits: they are inside it, on a phone as on a desktop. */
export const TheRingHoldsTheDigits: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    localStorage.setItem('learning-curve:focus-breaks', JSON.stringify({ mode: 'short', face: 'ring' }))
    timing(10 * MINUTE)
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const digits = await page.findByRole('timer', { name: m.focus_caption_to_break() })
    await expect(digits).toHaveTextContent('15:00')
    const ring = canvasElement.querySelector('[data-arc="block"]')?.closest('svg')?.getBoundingClientRect()
    const box = digits.getBoundingClientRect()
    await expect(box.left).toBeGreaterThan(ring?.left ?? 0)
    await expect(box.right).toBeLessThan(ring?.right ?? 0)
    await expect(box.width).toBeGreaterThan((ring?.width ?? 0) * 0.5)
  },
}

/** With a rhythm, the grid and the strip mark the next break where it falls on the session. */
export const TheNextBreakOnTheGridAndTheStrip: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    localStorage.setItem('learning-curve:focus-breaks', JSON.stringify({ mode: 'short', face: 'grid' }))
    timing(10 * MINUTE)
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('[data-break]')).not.toBeNull())
    const squares = [...canvasElement.querySelectorAll('[data-minute]')]
    await expect(squares.findIndex((el) => el.hasAttribute('data-break'))).toBe(24)
    await expect(within(canvasElement).getByText(asRead(m.focus_break_in({ minutes: 15 })))).toBeVisible()
    await choose(canvasElement, m.focus_face_strip())
    await waitFor(() => expect(canvasElement.querySelector('[data-tick="break"]')).not.toBeNull())
  },
}

/** The settings stand behind one button, not under Pause and Finish. */
export const SettingsBehindOneButton: Story = {
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const trigger = await page.findByRole('button', { name: m.focus_settings() })
    await expect(page.queryByRole('button', { name: m.focus_breaks_short() })).toBeNull()
    await userEvent.click(trigger)
    // The panel fades in.
    await waitFor(() => expect(page.getByRole('group', { name: m.focus_face() })).toBeVisible())
    await userEvent.click(page.getByRole('button', { name: m.focus_breaks_short() }))
    // A choice leaves the panel open, to try the next.
    await expect(page.getByRole('group', { name: m.focus_breaks() })).toBeVisible()
    await expect(stored('learning-curve:focus-breaks')).toMatchObject({ mode: 'short' })
  },
}

/** While the sand falls, the tab's title starts with the minutes left; a pause gives the title back. */
export const TheTitleCountsDown: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    const title = document.title
    return () => {
      clearFocus()
      document.title = title
    }
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const base = document.title
    await userEvent.click(await page.findByRole('button', { name: START }))
    await waitFor(() => expect(document.title).toBe(`${m.focus_title_left({ minutes: planned / MINUTE })} · ${base}`))
    await userEvent.click(page.getByRole('button', { name: PAUSE }))
    await waitFor(() => expect(document.title).toBe(base))
  },
}

/** Expand makes the watch the centre of the screen: the glass takes the height and the digits grow with it. */
export const ExpandGrowsTheWatch: Story = {
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const glass = await waitFor(() => glassOf(canvasElement))
    await waitFor(() => expect(glass.getBoundingClientRect().height).toBeGreaterThan(0))
    const before = {
      glass: glass.getBoundingClientRect().height,
      digits: Number.parseFloat(getComputedStyle(timerOf(canvasElement)).fontSize),
    }
    await userEvent.keyboard('e')
    await waitFor(() => expect(glassOf(canvasElement).getBoundingClientRect().height).toBeGreaterThan(before.glass))
    if (window.innerWidth >= 701) {
      await expect(Number.parseFloat(getComputedStyle(timerOf(canvasElement)).fontSize)).toBeGreaterThan(before.digits)
    }
  },
}

/** In Expand the strip and the grid grow with the digits they stand under. */
export const ExpandGrowsTheStripAndTheGrid: Story = {
  args: { session: open.uid },
  beforeEach: () => {
    clearFocus()
    localStorage.setItem('learning-curve:focus-breaks', JSON.stringify({ mode: 'session', face: 'strip' }))
    timing(10 * MINUTE)
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const widthOf = (selector: string) => canvasElement.querySelector(selector)?.getBoundingClientRect().width ?? 0
    await waitFor(() => expect(widthOf('canvas')).toBeGreaterThan(0))
    const strip = widthOf('canvas')
    await userEvent.keyboard('e')
    if (window.innerWidth >= 961) await waitFor(() => expect(widthOf('canvas')).toBeGreaterThan(strip * 1.4))
    await userEvent.keyboard('e')
    await choose(canvasElement, m.focus_face_grid())
    await waitFor(() => expect(widthOf('[data-minute]')).toBeGreaterThan(0))
    const square = widthOf('[data-minute]')
    await userEvent.keyboard('e')
    if (window.innerWidth >= 961) await waitFor(() => expect(widthOf('[data-minute]')).toBeGreaterThan(square + 4))
  },
}

/** The stopwatch of `uid`, paused at `banked` ms */
const timingOf = (uid: string, banked: number) => () => {
  clearFocus()
  localStorage.setItem('learning-curve:focus', JSON.stringify({ uid, banked, startedAt: null }))
  return clearFocus
}
/** Finish, and past midnight say that all of the run was work. */
async function finishAll(canvasElement: HTMLElement, ms: number) {
  const button = within(canvasElement).getByRole('button', { name: FINISH })
  await waitFor(() => expect(button).toBeEnabled())
  await userEvent.click(button)
  const all = bodyOf(canvasElement).queryByRole('button', { name: m.focus_check_all({ time: fmtDuration(ms) }) })
  if (all) await userEvent.click(all)
}
const dayTime = (t: number) => `${fmtDay(t)} ${hm(t)}`
const changesOf = (onChange: { mock: { calls: [PlanChange][] } }) => onChange.mock.calls.map(([change]) => change)

/**
 * A session of 60 minutes stopped after 25: "book the rest" sends one `session.continue` of the 35 minutes left,
 * after the session, which also marks it not finished; the line then says when the rest is.
 */
export const FinishedBookRest: Story = {
  args: { session: nextStudy.uid },
  beforeEach: timingOf(nextStudy.uid, 25 * MINUTE),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await finishAll(canvasElement, 25 * MINUTE)
    await expect(args.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session.finish', uid: nextStudy.uid, actual: 25 }),
    )
    await userEvent.click(await canvas.findByRole('button', { name: m.focus_unfinished_book() }))
    await waitFor(() => expect(changesOf(args.onChange)).toHaveLength(2))
    const change = changesOf(args.onChange).at(-1)
    if (change?.type !== 'session.continue') throw new Error('The rest was not booked with session.continue')
    await expect(change.uid).toBe(nextStudy.uid)
    await expect(parseLocal(change.end) - parseLocal(change.start)).toBe(35 * MINUTE)
    await expect(parseLocal(change.start)).toBeGreaterThanOrEqual(parseLocal(nextStudy.end))
    const booked = m.focus_rest_booked({ time: dayTime(parseLocal(change.start)), minutes: 35 })
    await expect(await canvas.findByText(asRead(booked))).toBeVisible()
    await expect(canvas.queryByRole('button', { name: m.focus_unfinished_open() })).toBeNull()
  },
}

/**
 * A session stopped 35 minutes before its end says what the freed time can take, once: the next session of the day,
 * else one of a later day taken ahead; nothing moves before the press, and the take ahead is one `session.pull`
 * (PL-early-offer).
 */
export const FinishedEarlyOffersTheTime: Story = {
  args: { session: nextStudy.uid },
  beforeEach: timingOf(nextStudy.uid, 25 * MINUTE),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await finishAll(canvasElement, 25 * MINUTE)
    const done = {
      ...fixturePlan,
      events: fixturePlan.events.map((e) => (e.uid === nextStudy.uid ? { ...e, done: true, actual: 25 } : e)),
    }
    const offer = earlyOffer(done, nextStudy.uid, fixtureNow)
    if (offer?.kind === 'rest' || !offer) throw new Error('The fixture day has something to offer')
    const press = offer.kind === 'next' ? m.focus_early_next_start() : m.focus_early_ahead_do()
    await userEvent.click(await canvas.findByRole('button', { name: press }))
    if (offer.kind === 'ahead') {
      await waitFor(() => expect(changesOf(args.onChange).at(-1)).toEqual(offer.change))
    } else {
      await expect(changesOf(args.onChange).map((c) => c.type)).toEqual(['session.finish'])
    }
    await waitFor(() => expect(canvas.queryByRole('button', { name: press })).toBeNull())
  },
}

/**
 * Undo takes back a Finish, not what was decided after it: once the rest is booked it is no longer offered, as it
 * would open the session again beside the sitting just booked.
 */
export const BookRestEndsUndo: Story = {
  args: { session: nextStudy.uid },
  beforeEach: timingOf(nextStudy.uid, 25 * MINUTE),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await finishAll(canvasElement, 25 * MINUTE)
    await expect(await canvas.findByRole('button', { name: m.undo() })).toBeVisible()
    await userEvent.click(await canvas.findByRole('button', { name: m.focus_unfinished_book() }))
    await waitFor(() => expect(changesOf(args.onChange)).toHaveLength(2))
    const change = changesOf(args.onChange).at(-1)
    if (change?.type !== 'session.continue') throw new Error('The rest was not booked with session.continue')
    const booked = m.focus_rest_booked({ time: dayTime(parseLocal(change.start)), minutes: 35 })
    await expect(await canvas.findByText(asRead(booked))).toBeVisible()
    await expect(canvas.queryByRole('button', { name: m.undo() })).toBeNull()
  },
}

/** The slot the rest of the next study session takes when the person's own calendar is not read */
function plainRest(): { start: number; end: number } {
  const done: Plan = {
    ...fixturePlan,
    events: fixturePlan.events.map((e) => (e.uid === nextStudy.uid ? { ...e, done: true, actual: 25 } : e)),
  }
  const group = groupOf(done, nextStudy.uid)
  const offer = group && bookRest(done, group, { now: fixtureNow, ratio: 1 })
  if (!offer) throw new Error('No slot for the rest of the next study session')
  return { start: parseLocal(offer.start), end: parseLocal(offer.start) + 35 * MINUTE }
}
/** The person's own calendar, busy over that slot */
const meeting: BusyBlock = { title: 'Встреча', s: plainRest().start, e: plainRest().end }

/** The rest is booked clear of the person's own calendar, read when the button is pressed. */
export const FinishedBookRestAroundOwnCalendar: Story = {
  args: {
    session: nextStudy.uid,
    busy: { host: 'calendar.example.com', load: fn(async (_from: number, _to: number) => [meeting]) },
  },
  beforeEach: timingOf(nextStudy.uid, 25 * MINUTE),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await finishAll(canvasElement, 25 * MINUTE)
    await userEvent.click(await canvas.findByRole('button', { name: m.focus_unfinished_book() }))
    await waitFor(() => expect(changesOf(args.onChange)).toHaveLength(2))
    const change = changesOf(args.onChange).at(-1)
    if (change?.type !== 'session.continue') throw new Error('The rest was not booked with session.continue')
    await expect(args.busy?.load).toHaveBeenCalled()
    await expect(parseLocal(change.start)).toBeGreaterThanOrEqual(meeting.e)
  },
}

/** A calendar that cannot be read does not stop the booking, as on the planner: the rest is booked and it says why. */
export const FinishedBookRestCalendarUnread: Story = {
  args: {
    session: nextStudy.uid,
    busy: {
      host: 'calendar.example.com',
      load: fn(async (_from: number, _to: number): Promise<BusyBlock[]> => {
        throw new Error('timeout')
      }),
    },
  },
  beforeEach: timingOf(nextStudy.uid, 25 * MINUTE),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await finishAll(canvasElement, 25 * MINUTE)
    await userEvent.click(await canvas.findByRole('button', { name: m.focus_unfinished_book() }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(m.busy_failed({ reason: 'timeout' }))
    const change = changesOf(args.onChange).at(-1)
    if (change?.type !== 'session.continue') throw new Error('The rest was not booked with session.continue')
    await expect(parseLocal(change.start)).toBe(plainRest().start)
  },
}

/** Tuesday's session of 60 minutes, stopped after 45 */
const STOPPED = 'certs-014@learning-curve'
const stoppedRoot = itemAt(fixturePlan.events.filter((e) => e.uid === STOPPED))
/** A sitting that continues `root` */
const sittingOf = (root: PlanEvent, uid: string, start: string, end: string): PlanEvent => ({
  ...root,
  uid,
  start,
  end,
  done: false,
  from: root.uid,
})
const restOfStopped = sittingOf(stoppedRoot, 'sitting-rest@learning-curve', '2026-12-02T16:00', '2026-12-02T16:15')
const inHand: Plan = {
  ...fixturePlan,
  events: [
    ...fixturePlan.events.map((e) => (e.uid === STOPPED ? { ...e, actual: 45, unfinished: true } : e)),
    restOfStopped,
  ],
}

/**
 * The rest of a session in hand: under its title the strip of its sittings and the minutes done before this one,
 * with the hourglass and with the digits alone. Alone, the bar under the digits starts with those minutes.
 */
export const SittingInHand: Story = {
  args: { plan: inHand, session: restOfStopped.uid },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const group = groupOf(inHand, restOfStopped.uid)
    if (!group) throw new Error('The sitting has no group')
    await waitFor(() => glassOf(canvasElement))
    const before = asRead(m.focus_before_sitting({ done: 45, total: 60 }))
    await expect(canvas.getByText(before)).toBeVisible()
    await expect(canvas.getByRole('img', { name: sittingLabel(group) })).toBeVisible()
    await choose(canvasElement, m.focus_face_none())
    await expect(canvasElement.querySelector('canvas')).toBeNull()
    await expect(canvas.getByText(before)).toBeVisible()
    await expect(canvas.getByRole('img', { name: sittingLabel(group) })).toBeVisible()
    // 45 of the bar's 45 + 15 minutes
    await expect(canvasElement.querySelector<HTMLElement>('[data-segment="before"]')?.style.width).toBe('75%')
  },
}

/** Tuesday's other session of 60 minutes, stopped after 40 and left open: nothing is booked */
const LEFT_OPEN = 'certs-013@learning-curve'
const leftOpen: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => (e.uid === LEFT_OPEN ? { ...e, actual: 40, unfinished: true } : e)),
}
const leftOpenRoot = itemAt(leftOpen.events.filter((e) => e.uid === LEFT_OPEN))

/** Applies what the page stores to the plan it shows, as the app does when it reads the plan again. */
function Applying(props: ComponentProps<typeof FocusPage>) {
  const { plan: base, onChange } = props
  const [edits, setEdits] = useState(emptyEdits)
  const plan = useMemo(() => applyEdits(base, edits).plan, [base, edits])
  return (
    <Host
      {...props}
      plan={plan}
      onChange={async (change) => {
        await onChange(change)
        setEdits((prev) => applyChange(base, prev, change))
      }}
    />
  )
}

/**
 * Coming back to a session left open: the list after the queue offers "Continue now", which books a sitting from
 * now for the 20 minutes left, picks it and starts the stopwatch. The session in hand before was an ordinary one,
 * without a strip.
 */
export const ContinueOpen: Story = {
  args: { plan: leftOpen },
  beforeEach: fresh,
  render: (args) => <Applying {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const ordinary = canvas.getByRole('heading', { level: 2, name: open.title }).parentElement
    if (!ordinary) throw new Error('The title has no block')
    await expect(within(ordinary).queryByRole('img')).toBeNull()
    const list = canvas.getByRole('list', { name: m.unfinished_row() })
    await expect(within(list).getByText(leftOpenRoot.title)).toBeVisible()
    await userEvent.click(within(list).getByRole('button', { name: m.sitting_continue_now() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'session.continue',
      uid: LEFT_OPEN,
      start: '2026-12-02T12:40',
      end: '2026-12-02T13:00',
    })
    await expect(await canvas.findByRole('button', { name: PAUSE })).toBeVisible()
    await expect(canvas.getByRole('heading', { level: 2, name: leftOpenRoot.title })).toBeVisible()
    await expect(canvas.getByText(asRead(m.focus_before_sitting({ done: 40, total: 60 })))).toBeVisible()
    await expect(canvas.queryByRole('list', { name: m.unfinished_row() })).toBeNull()
  },
}

const fridayRest = sittingOf(nextStudy, 'sitting-friday@learning-curve', '2026-12-04T16:00', '2026-12-04T16:30')
const saturdayRest = sittingOf(nextStudy, 'sitting-saturday@learning-curve', '2026-12-05T16:00', '2026-12-05T16:30')
const split: Plan = { ...fixturePlan, events: [...fixturePlan.events, fridayRest, saturdayRest] }

/**
 * A session whose rest is already booked, twice: Finish does not offer to book it again but says when the next
 * sitting is, and "goal met" moves both booked sittings to the trash, one change each.
 */
export const GoalMetDropRest: Story = {
  args: { plan: split, session: nextStudy.uid },
  beforeEach: timingOf(nextStudy.uid, 25 * MINUTE),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await finishAll(canvasElement, 25 * MINUTE)
    const next = m.unfinished_next({ time: dayTime(parseLocal(fridayRest.start)) })
    await expect(await canvas.findByText(next)).toBeVisible()
    await expect(canvas.queryByRole('button', { name: m.focus_unfinished_book() })).toBeNull()
    await expect(canvas.queryByRole('button', { name: m.focus_unfinished_open() })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: m.focus_goal_met_drop() }))
    await waitFor(() =>
      expect(changesOf(args.onChange).filter((c) => c.type === 'event.remove')).toEqual([
        { type: 'event.remove', uid: fridayRest.uid },
        { type: 'event.remove', uid: saturdayRest.uid },
      ]),
    )
    await expect(canvas.queryByRole('button', { name: m.focus_goal_met_drop() })).toBeNull()
  },
}

/** The rest of Tuesday's stopped session, missed and moved to now by Continue now on the planner */
const movedRest = sittingOf(stoppedRoot, 'sitting-moved@learning-curve', '2026-12-02T12:40', '2026-12-02T12:55')
const moved: Plan = {
  ...fixturePlan,
  events: [
    ...fixturePlan.events.map((e) => (e.uid === STOPPED ? { ...e, actual: 45, unfinished: true } : e)),
    movedRest,
  ],
}

/**
 * Continue now on the planner opens the sitting it moved to now and asks the page to start it: the stopwatch runs on
 * it, and the host is told to drop the ask so a reload does not start it again.
 */
export const ContinuedFromThePlanner: Story = {
  args: { plan: moved, session: movedRest.uid, startNow: true, onStartHandled: fn() },
  beforeEach: fresh,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('button', { name: PAUSE })).toBeVisible()
    await expect(canvas.getByRole('heading', { level: 2, name: movedRest.title })).toBeVisible()
    await expect(stored('learning-curve:focus')).toMatchObject({ uid: movedRest.uid })
    await expect(args.onStartHandled).toHaveBeenCalledOnce()
  },
}

/**
 * Continue in a done session's card opens the page asking to take the session up again: it is marked open in the
 * plan and the stopwatch holds its logged time, stopped.
 */
export const ContinuedAfterFinish: Story = {
  args: {
    plan: {
      ...fixturePlan,
      events: fixturePlan.events.map((e) => (e.uid === open.uid ? { ...e, done: true, actual: 40 } : e)),
    },
    session: open.uid,
    reopenNow: true,
    onStartHandled: fn(),
  },
  beforeEach: fresh,
  play: async ({ args }) => {
    await waitFor(() =>
      expect(args.onChange).toHaveBeenCalledWith({ type: 'event.patch', uid: open.uid, patch: { done: false } }),
    )
    await waitFor(() =>
      expect(stored('learning-curve:focus')).toMatchObject({ uid: open.uid, banked: 40 * MINUTE, startedAt: null }),
    )
    await expect(args.onStartHandled).toHaveBeenCalledOnce()
  },
}

/**
 * The same ask while the stopwatch times another session: starting would drop that time, so the page leaves it
 * running and says why, and the ask is dropped all the same.
 */
export const ContinuedWhileAnotherIsTimed: Story = {
  args: { plan: moved, session: movedRest.uid, startNow: true, onStartHandled: fn() },
  beforeEach: () => {
    clearFocus()
    const startedAt = Date.now() - 5 * MINUTE
    localStorage.setItem('learning-curve:focus', JSON.stringify({ uid: open.uid, banked: 0, startedAt }))
    return clearFocus
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(m.focus_start_held({ title: open.title }))).toBeVisible()
    await expect(canvas.getByRole('heading', { level: 2, name: open.title })).toBeVisible()
    await expect(stored('learning-curve:focus')).toMatchObject({ uid: open.uid })
    await expect(args.onStartHandled).toHaveBeenCalledOnce()
  },
}

/** Monday's session of 60 minutes in the plan of sessions logged at ×1.25, stopped after 25 */
const PACED_ROOT = 'certs-011@learning-curve'
const pacedRoot = itemAt(slower.events.filter((e) => e.uid === PACED_ROOT))
/** Its rest at that pace, booked 75 − 25 = 50 minutes long */
const pacedRest = sittingOf(pacedRoot, 'sitting-paced@learning-curve', '2026-12-03T18:00', '2026-12-03T18:50')
const pacedPlan: Plan = {
  ...slower,
  events: [...slower.events.map((e) => (e.uid === PACED_ROOT ? { ...e, actual: 25, unfinished: true } : e)), pacedRest],
}

/**
 * The rest of a session was booked at the course's pace already: it is expected to take its own 50 minutes, not
 * that again times ×1.25, and the tick for it is at the end of the bar of the 25 done and the 50 of this sitting.
 */
export const SittingOfTheRestAtThePace: Story = {
  args: { plan: pacedPlan, session: pacedRest.uid },
  beforeEach: hiddenGlass,
  play: async ({ canvasElement }) => {
    const { logged } = paceOf(pacedPlan, pacedRest.calendar)
    const line = m.focus_pace_course({ ratio: fmtRatio(1.25), count: logged, time: fmtDuration(50 * MINUTE) })
    await expect(await within(canvasElement).findByText(asRead(line))).toBeVisible()
    await expect(canvasElement.querySelector<HTMLElement>('[data-tick="typical"]')?.style.left).toBe('100%')
  },
}

/**
 * A server's stopwatch for a story: it answers a press from the domain's own reducer. `answers: false` never
 * answers, `online: false` reports the stream as down and cannot be reached, `failures` is how many presses are
 * lost on the way first while the stream stays up.
 */
function fakeFocus(
  options: {
    answers?: boolean
    online?: boolean
    failures?: number
    /** Only this many presses are answered; the rest hang */
    answered?: number
    /** A press of this kind never reaches the server */
    failing?: FocusCommand['type']
  } = {},
): FocusSource & { sent: string[] } {
  const { answers = true, online = true, failing } = options
  let failures = options.failures ?? 0
  let answered = options.answered ?? Number.POSITIVE_INFINITY
  let state: FocusState = EMPTY_FOCUS
  const snapshot = () => focusSnapshot(fixturePlan, state, Date.now(), true)
  const sent: string[] = []
  return {
    sent,
    initial: snapshot(),
    send: (command) => {
      sent.push(command.type)
      if (!online) return Promise.reject(new Error('offline'))
      if (failures > 0) {
        failures -= 1
        return Promise.reject(new Error('offline'))
      }
      if (command.type === failing) return Promise.reject(new Error('offline'))
      if (!answers || answered <= 0) return new Promise(() => {})
      answered -= 1
      if (command.type !== 'finish') state = reduceFocus(state, command, command.at)
      return Promise.resolve({ snapshot: snapshot() })
    },
    subscribe: (_onSnapshot, onOnline) => {
      onOnline(online)
      return () => {}
    },
  }
}

/**
 * With a source from the host the stopwatch is the server's: a press is sent to it and shows at once, and nothing
 * is kept in the browser.
 */
export const SharedStopwatch: Story = {
  args: { focus: fakeFocus() },
  beforeEach: fresh,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: START }))
    await expect(await canvas.findByRole('button', { name: PAUSE })).toBeEnabled()
    await expect(stored('learning-curve:focus')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await expect(await canvas.findByRole('button', { name: START })).toBeEnabled()
    await expect(args.onChange).not.toHaveBeenCalled()
  },
}

/** Until the server answers, the press shows and the stopwatch's buttons take no other. */
export const SharedStopwatchWaits: Story = {
  args: { focus: fakeFocus({ answers: false }) },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: START }))
    await expect(await canvas.findByRole('button', { name: PAUSE })).toBeDisabled()
    await expect(canvas.getByText(m.focus_waiting())).toBeVisible()
  },
}

/** With the server out of reach the timer keeps counting, the press waits, and the page says so. */
export const SharedStopwatchOffline: Story = {
  args: { focus: fakeFocus({ online: false }) },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: START }))
    await expect(await canvas.findByText(m.focus_offline())).toBeVisible()
    await expect(canvas.getByRole('button', { name: PAUSE })).toBeDisabled()
  },
}

/** A stopwatch the page kept in the browser before it was shared is handed to the server once, and forgotten here. */
export const SharedStopwatchTakesOverTheBrowsers: Story = {
  args: { focus: fakeFocus() },
  beforeEach: () => {
    // The digits stand alone, so they count up.
    const clear = hiddenGlass()
    timing(25 * MINUTE)
    return clear
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(timerOf(canvasElement)).toHaveTextContent(stopwatch(25 * MINUTE)))
    await expect(stored('learning-curve:focus')).toBeNull()
  },
}

/**
 * A press lost on the way while the stream stayed up is sent again by itself: the page does not wait for the stream
 * to drop and come back.
 */
export const SharedStopwatchSendsALostPressAgain: Story = {
  args: { focus: fakeFocus({ failures: 1 }) },
  beforeEach: fresh,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: START }))
    await expect(await canvas.findByRole('button', { name: PAUSE })).toBeDisabled()
    await waitFor(() => expect(canvas.getByRole('button', { name: PAUSE })).toBeEnabled(), { timeout: 6000 })
    await expect(canvas.queryByText(m.focus_offline())).toBeNull()
    await expect(args.focus && 'sent' in args.focus ? args.focus.sent : []).toEqual(['start', 'start'])
  },
}

/** While a press waits no other is taken, so nothing that would send one can be pressed: it would vanish unsaid. */
export const SharedStopwatchWaitingTakesNoOtherPress: Story = {
  args: { focus: fakeFocus({ answered: 1 }) },
  beforeEach: () => {
    const clear = hiddenGlass()
    timing(25 * MINUTE)
    return clear
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => expect(timerOf(canvasElement)).toHaveTextContent(stopwatch(25 * MINUTE)))
    const reset = canvas.getByRole('button', { name: m.focus_reset() })
    await waitFor(() => expect(reset).toBeEnabled())
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await expect(await canvas.findByText(m.focus_waiting())).toBeVisible()
    await expect(reset).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: m.focus_settings() }))
    await expect(await canvas.findByRole('button', { name: m.focus_breaks_short() })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: m.focus_face_ring() })).toBeEnabled()
  },
}

/** The rhythm chosen in this browser before the stopwatch was shared goes to a server that was never told one. */
const rhythmless = fakeFocus()
export const SharedStopwatchTakesOverTheRhythm: Story = {
  args: { focus: rhythmless },
  beforeEach: () => {
    clearFocus()
    localStorage.setItem('learning-curve:focus-breaks', JSON.stringify({ mode: 'short', face: 'none' }))
    return clearFocus
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => expect(rhythmless.sent).toEqual(['rhythm']))
    await userEvent.click(canvas.getByRole('button', { name: m.focus_settings() }))
    await expect(await canvas.findByRole('button', { name: m.focus_breaks_short() })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

/** A Finish that did not reach the server is not sent again by itself, and the page says that, not the opposite. */
export const SharedStopwatchFinishThatDidNotArrive: Story = {
  args: { focus: fakeFocus({ failing: 'finish' }) },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: START }))
    const finish = await canvas.findByRole('button', { name: FINISH })
    // Nothing can be finished until a second has been timed.
    await waitFor(() => expect(finish).toBeEnabled(), { timeout: 3000 })
    await userEvent.click(finish)
    await expect(await canvas.findByText(m.save_failed({ reason: m.focus_finish_unsent() }))).toBeVisible()
    await expect(canvas.queryByText(m.focus_offline())).toBeNull()
    await expect(canvas.getByRole('button', { name: PAUSE })).toBeEnabled()
  },
}

/** Two parts of one module: the first done, the second still to come */
const FIRST_PART = 'certs-014@learning-curve'
const SECOND_PART = 'certs-016@learning-curve'
const noteOf = (key: string, markdown: string): SessionNote => ({
  key,
  markdown,
  created: '2026-12-01T10:00:00.000Z',
  updated: '2026-12-01T11:00:00.000Z',
  revision: 1,
})
/** The owner's notes as the host passes them; a line appended comes back as the server answers it */
const notesSource = (written: SessionNote[] = []): NotesSource => ({
  notes: written,
  canWrite: true,
  save: async (key, markdown) => Promise.resolve({ ok: true, note: noteOf(key, markdown) }),
  append: fn(async (uid: string, _section: NoteSection, text: string) => Promise.resolve(noteOf(uid, `- ${text}\n`))),
  recall: fn(async (_uid: string, key: string) => Promise.resolve(noteOf(key, ''))),
  previewImport: async () => Promise.resolve([]),
  applyImport: async () => Promise.resolve([]),
})

/** The background of a form field that says nothing of its own */
function fieldBackground(): string {
  const probe = document.createElement('input')
  probe.className = INPUT
  document.body.append(probe)
  const colour = getComputedStyle(probe).backgroundColor
  probe.remove()
  return colour
}
/** The colour around `element`: the background of the nearest box behind it that paints one */
function backdropOf(element: HTMLElement): string {
  for (let box = element.parentElement; box; box = box.parentElement) {
    const colour = getComputedStyle(box).backgroundColor
    if (colour !== 'rgba(0, 0, 0, 0)') return colour
  }
  return getComputedStyle(document.body).backgroundColor
}

/** Under the session's title: where the part before it said to start. */
export const NotesFromLastTime: Story = {
  args: {
    session: SECOND_PART,
    notes: notesSource([noteOf(FIRST_PART, '## Дальше\n\n- начать с деплоя в Cloud Run, §3\n')]),
  },
  beforeEach: fresh,
  play: async ({ canvasElement }) => {
    const last = within(canvasElement).getByRole('region', { name: m.notes_from_last_time() })
    await expect(last).toHaveTextContent('Cloud Run')
  },
}

/** While the session is timed, a line typed and Enter go under Done in its note; the field is ready for the next. */
export const NoteLineWhileTimed: Story = {
  args: { session: SECOND_PART, notes: notesSource() },
  beforeEach: fresh,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('textbox', { name: m.notes_line_label() })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: START }))
    const line = canvas.getByRole('textbox', { name: m.notes_line_label() })
    // A field like every other, which stands out from the card it is on.
    await expect(getComputedStyle(line).backgroundColor).toBe(fieldBackground())
    await expect(getComputedStyle(line).backgroundColor).not.toBe(backdropOf(line))
    await userEvent.type(line, 'прочитал §2{Enter}')
    await expect(args.notes?.append).toHaveBeenCalledWith(SECOND_PART, 'done', 'прочитал §2', expect.any(String))
    await expect(await canvas.findByText(m.notes_line_added())).toBeVisible()
    await expect(line).toHaveValue('')
  },
}

/**
 * Finish long before the planned end is a session that stopped: it asks where, and Enter keeps the line under Next
 * (NOTE-debrief-one, NOTE-debrief-filed).
 */
export const AfterFinishAsksWhereToStart: Story = {
  args: { session: SECOND_PART, notes: notesSource() },
  beforeEach: fresh,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    const line = await canvas.findByRole('textbox', { name: m.debrief_stopped() })
    await expect(line).toHaveFocus()
    // The question's card has the field's own colour, so the field takes the card's surround.
    await expect(getComputedStyle(line).backgroundColor).not.toBe(backdropOf(line))
    await userEvent.keyboard('начать с §4{Enter}')
    await expect(args.notes?.append).toHaveBeenCalledWith(SECOND_PART, 'next', 'начать с §4', expect.any(String))
    await waitFor(() => expect(canvas.queryByRole('textbox', { name: m.debrief_stopped() })).toBeNull())
  },
}

/**
 * A session timed to its planned end, at a module's last part, asks what could be explained; Esc leaves the note as
 * it is and the session is not asked again (NOTE-debrief-once).
 */
export const AfterTheLastPartEscSkips: Story = {
  args: { session: open.uid, notes: notesSource() },
  beforeEach: () => {
    const cleanup = fresh()
    timing(parseLocal(open.end) - parseLocal(open.start))
    // A run that began before midnight and ends after it is asked about its time first, not about the module, so the
    // hour of the real clock must not decide this story: it runs at noon.
    const real = Date.now.bind(Date)
    const offset = parseLocal(`${open.start.slice(0, 10)}T12:00`) - toMinsk(real())
    Date.now = () => real() + offset
    return () => {
      Date.now = real
      cleanup()
    }
  },
  play: async ({ canvasElement, args }) => {
    await expect(afterFinish(fixturePlan, open.uid)).toBe('key')
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: START }))
    await userEvent.click(canvas.getByRole('button', { name: PAUSE }))
    await userEvent.click(canvas.getByRole('button', { name: FINISH }))
    await expect(await canvas.findByRole('textbox', { name: m.debrief_explain() })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.queryByRole('textbox', { name: m.debrief_explain() })).toBeNull()
    await expect(args.notes?.append).not.toHaveBeenCalled()
    await expect(localStorage.getItem(DEBRIEF_SETTLED_KEY)).toContain(open.uid)
  },
}

const briefed: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e.uid === open.uid
      ? {
          ...e,
          description:
            'Course: https://huggingface.co/learn/llm-course\nModule: https://huggingface.co/learn/llm-course/chapter2/1\nPipeline изнутри.\nDone: модель загружена и сохранена.',
        }
      : e,
  ),
}

/** The session's brief sits under its title: the goal, its lines, and Open module before Open course. */
export const BriefUnderTheTitle: Story = {
  args: { plan: briefed, session: open.uid },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const brief = await canvas.findByRole('region', { name: m.brief_title() })
    await expect(within(brief).getByText('модель загружена и сохранена.')).toBeVisible()
    const links = within(brief)
      .getAllByRole('link')
      .map((a) => a.textContent.trim())
    await expect(links).toEqual([m.open_module(), m.open_course()])
    // The links are the brief's: no second Open course under the stopwatch.
    await expect(canvas.getAllByRole('link', { name: m.open_course() })).toHaveLength(1)
  },
}

/** An agent's draft is answered in Focus as in the card: Drop sends one goal.decide that drops it. */
export const DraftDroppedInFocus: Story = {
  args: {
    plan: {
      ...fixturePlan,
      events: fixturePlan.events.map((e) => (e.uid === open.uid ? { ...e, goalDraft: 'доступ есть' } : e)),
    },
    session: open.uid,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: m.brief_drop() }))
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'goal.decide', keep: [], drop: [open.uid] })
  },
}

/** Two sessions left today and the evening free: today by the clock, with one press that makes it lighter. */
const twoLeft: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.flatMap((e) =>
    e.uid === open.uid
      ? [
          { ...e, start: toLocalString(fixtureNow + 2 * HOUR), end: toLocalString(fixtureNow + 3 * HOUR) },
          {
            ...e,
            uid: 'evening',
            title: 'Evening',
            start: toLocalString(fixtureNow + 5 * HOUR),
            end: toLocalString(fixtureNow + 6 * HOUR),
          },
        ]
      : e.start.slice(0, 10) === toLocalString(fixtureNow).slice(0, 10)
        ? []
        : [e],
  ),
}

export const TheDayStandsBesideTheStopwatch: Story = {
  args: { plan: twoLeft },
  render: function Kept(args) {
    const [plan, setPlan] = useState(args.plan)
    const onChange = async (change: PlanChange) => {
      await args.onChange(change)
      setPlan((was) => ({
        ...was,
        events: was.events.map((e) =>
          change.type === 'event.patch' && change.patch && e.uid === change.uid
            ? {
                ...e,
                start: change.patch.start ?? e.start,
                end: change.patch.end ?? e.end,
                ...(change.patch.done ? { done: true } : {}),
              }
            : e,
        ),
      }))
    }
    return <Host {...args} plan={plan} onChange={onChange} />
  },
  play: async ({ canvasElement, args }) => {
    const day = within(within(canvasElement).getByRole('region', { name: m.today_title() }))
    await expect(day.getAllByText(asRead(m.day_free({ time: fmtDuration(2 * HOUR) })))[0]).toBeVisible()
    await userEvent.click(day.getByRole('button', { name: m.day_lighten() }))
    await waitFor(() => expect(day.queryByRole('button', { name: /Evening/ })).toBeNull())
    await expect(args.onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'event.patch', uid: 'evening' }),
    )
    await userEvent.click(day.getByRole('button', { name: m.undo() }))
    await expect(await day.findByRole('button', { name: m.tick_done({ title: 'Evening' }) })).toBeVisible()
  },
}

/**
 * A tick on the day's list goes the way a tick does on the Plan page: the time dialog with the planned length chosen,
 * then a bar with Undo that takes the step back (LOOP-tick-today).
 */
export const ATickOnTheDayAsksTheTime: Story = {
  args: { plan: twoLeft, onTravel: fn(async () => {}) },
  render: function Kept(args) {
    return (
      <Host
        {...args}
        history={{
          cursor: 3,
          steps: ['one', 'two', 'three'].map((at) => ({ at, change: { type: 'plan.budget', hours: 12 }, subject: '' })),
        }}
      />
    )
  },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement)
    const day = within(page.getByRole('region', { name: m.today_title() }))
    await userEvent.click(await day.findByRole('button', { name: m.tick_done({ title: 'Evening' }) }))
    await expect(args.onChange).not.toHaveBeenCalled()
    const dialog = within(await within(document.body).findByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: m.mark_done() }))
    await waitFor(() =>
      expect(args.onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: 'events.done', uids: ['evening'], done: true }),
      ),
    )
    await expect(await within(document.body).findByText(m.tick_marked({ title: 'Evening' }))).toBeVisible()
    await userEvent.click(within(document.body).getByRole('button', { name: m.undo() }))
    await expect(args.onTravel).toHaveBeenCalledWith(2)
  },
}

const MIN = 60_000
/** A session that should have begun 25 minutes ago, with another right behind it and one in the evening. */
const running: Plan = {
  ...twoLeft,
  events: twoLeft.events.flatMap((e) => {
    if (e.uid !== open.uid) return [e]
    const s = Math.floor(fixtureNow / (5 * MIN)) * 5 * MIN - 25 * MIN
    const next = { ...e, uid: 'next', title: 'Right after' }
    return [
      { ...e, start: toLocalString(s), end: toLocalString(s + HOUR) },
      { ...next, start: toLocalString(s + HOUR), end: toLocalString(s + 2 * HOUR) },
    ]
  }),
}

/**
 * A day that runs late says by how much. The new hours are shown first; one press stores them as one step, and Undo
 * goes back to the step before it. What the late session does not reach stays.
 */
export const ALateStartMovesTheRest: Story = {
  args: { plan: running, onTravel: fn(async () => {}) },
  beforeEach: () => localStorage.removeItem('learning-curve:focus'),
  render: function Kept(args) {
    const [plan, setPlan] = useState(args.plan)
    // A history at its limit: each new step drops the oldest, so its length never tells.
    const [keys, setKeys] = useState(['one', 'two', 'three'])
    return (
      <Host
        {...args}
        plan={plan}
        history={{
          cursor: 3,
          steps: keys.map((at) => ({ at, change: { type: 'plan.budget', hours: 12 }, subject: '' })),
        }}
        onChange={async (change) => {
          await args.onChange(change)
          setPlan((was) => applyEdits(was, applyChange(was, emptyEdits(), change)).plan)
          setKeys(['two', 'three', 'move'])
        }}
        onTravel={async (to) => {
          await args.onTravel?.(to)
          setPlan(args.plan)
          setKeys(['one', 'two', 'three'])
        }}
      />
    )
  },
  play: async ({ canvasElement, args }) => {
    const day = within(within(canvasElement).getByRole('region', { name: m.today_title() }))
    await userEvent.click(day.getByRole('button', { name: m.day_slide() }))
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(day.getByRole('button', { name: m.day_slide_apply() }))
    await waitFor(() => expect(day.getByText(m.day_slid())).toBeVisible())
    const change = args.onChange.mock.lastCall?.[0]
    await expect(change).toMatchObject({ type: 'events.move', moves: [{ uid: open.uid }, { uid: 'next' }] })
    await userEvent.click(day.getByRole('button', { name: m.undo() }))
    await expect(args.onTravel).toHaveBeenCalledWith(2)
    await expect(await day.findByRole('button', { name: m.day_slide() })).toBeVisible()
  },
}

/**
 * A lighter day, in one press (CAP-light-step): a light day keeps the first session still to come and shows where the
 * rest goes before it is stored; a day off moves all of it. Nothing is called missed, and Undo goes back a step.
 */
export const ALighterDayMovesItsRest: Story = {
  args: { plan: twoLeft, onTravel: fn(async () => {}) },
  beforeEach: () => localStorage.removeItem('learning-curve:focus'),
  render: function Kept(args) {
    const [plan, setPlan] = useState(args.plan)
    const [keys, setKeys] = useState(['one', 'two', 'three'])
    return (
      <Host
        {...args}
        plan={plan}
        history={{
          cursor: 3,
          steps: keys.map((at) => ({ at, change: { type: 'plan.budget', hours: 12 }, subject: '' })),
        }}
        onChange={async (change) => {
          await args.onChange(change)
          setPlan((was) => applyEdits(was, applyChange(was, emptyEdits(), change)).plan)
          setKeys(['two', 'three', 'move'])
        }}
        onTravel={async (to) => {
          await args.onTravel?.(to)
          setPlan(args.plan)
          setKeys(['one', 'two', 'three'])
        }}
      />
    )
  },
  play: async ({ canvasElement, args }) => {
    const day = within(within(canvasElement).getByRole('region', { name: m.today_title() }))
    await userEvent.click(day.getByRole('button', { name: m.day_ease() }))
    await userEvent.click(day.getByRole('button', { name: m.day_ease_light() }))
    await expect(await day.findByText(asRead(m.day_ease_stays({ title: open.title })))).toBeVisible()
    await expect(day.getByText(m.day_ease_note())).toBeVisible()
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(day.getByRole('button', { name: m.day_ease_off() }))
    await waitFor(() => expect(day.queryByText(asRead(m.day_ease_stays({ title: open.title })))).toBeNull())
    await userEvent.click(day.getByRole('button', { name: m.day_ease_light() }))
    await userEvent.click(await day.findByRole('button', { name: m.day_ease_apply() }))
    await waitFor(() => expect(day.getByText(m.day_eased())).toBeVisible())
    await expect(args.onChange.mock.lastCall?.[0]).toMatchObject({ type: 'events.move', moves: [{ uid: 'evening' }] })
    await userEvent.click(day.getByRole('button', { name: m.undo() }))
    await expect(args.onTravel).toHaveBeenCalledWith(2)
    await expect(await day.findByRole('button', { name: m.day_ease() })).toBeVisible()
  },
}

/**
 * Three days after a sick leave ended, Today offers the next two weeks at a lowered share above the day, with no red.
 * Set hands the chosen shares to the planner, which shows the plan there; keeping the usual hours is remembered.
 */
export const BackFromSickLeaveOffersAnEasierStart: Story = {
  beforeEach: () => {
    try {
      localStorage.removeItem('learning-curve:return-offer')
    } catch {
      // storage unavailable: the card is shown anyway
    }
  },
  args: {
    onReturn: fn(),
    plan: {
      ...fixturePlan,
      meta: {
        ...fixturePlan.meta,
        days: [
          { id: 'flu', kind: 'sick', from: ymd(fixtureNow - 5 * 86_400_000), to: ymd(fixtureNow - 3 * 86_400_000) },
        ],
      },
    },
  },
  play: async ({ canvasElement, args }) => {
    const card = canvasElement.querySelector<HTMLElement>('[data-return]')
    if (!card) throw new Error('no card')
    await expect(card).toBeVisible()
    await expect(card.querySelector('[data-return-cost]')).toHaveTextContent('Gemini Certs')
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    await userEvent.click(within(card).getByRole('button', { name: m.return_set() }))
    await expect(args.onReturn).toHaveBeenCalledWith([
      expect.objectContaining({ share: 0.5 }),
      expect.objectContaining({ share: 0.75 }),
    ])
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(within(card).getByRole('button', { name: m.return_keep() }))
    await waitFor(() => expect(canvasElement.querySelector('[data-return]')).toBeNull())
  },
}

/**
 * A fortnight with nothing marked: Today offers one calm way back above the day, with no count and no red. It hands
 * the new plan to the planner to be shown there, and Other ways opens Catch-up; the page stores nothing itself.
 */
export const StartAgainAfterAMissedStretch: Story = {
  args: { now: fixtureNow + 13 * 86_400_000, onStartAgain: fn(), onCatchUp: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const card = canvasElement.querySelector<HTMLElement>('[data-way-back]')
    if (!card) throw new Error('no card')
    await expect(card).toBeVisible()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    await userEvent.click(within(card).getByRole('button', { name: m.start_again_go() }))
    await expect(args.onStartAgain).toHaveBeenCalledTimes(1)
    await userEvent.click(within(card).getByRole('button', { name: m.start_again_other() }))
    await expect(args.onCatchUp).toHaveBeenCalledTimes(1)
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(within(card).getByRole('button', { name: m.close() }))
    await expect(canvas.queryByRole('button', { name: m.start_again_go() })).toBeNull()
  },
}

/**
 * Yesterday's session left unmarked is not what comes next: it stands under its own heading, with one card that says
 * what the way back does to the deadline, and the day above keeps its place.
 */
export const OneMissedSessionStandsApart: Story = {
  args: {
    onStartAgain: fn(),
    onCatchUp: fn(),
    plan: (() => {
      const last = fixturePlan.events
        .filter((e) => e.done && e.end < `${ymd(fixtureNow)}T00:00`)
        .toSorted((a, b) => a.start.localeCompare(b.start))
        .at(-1)
      return {
        ...fixturePlan,
        events: fixturePlan.events.map((e) => {
          if (e.uid !== last?.uid) return e
          const { done: _done, ...unmarked } = e
          return unmarked
        }),
      }
    })(),
  },
  play: async ({ canvasElement, args }) => {
    const group = canvasElement.querySelector<HTMLElement>('[data-unmarked]')
    if (!group) throw new Error('no list of the unmarked')
    await expect(group.querySelectorAll('li')).toHaveLength(1)
    const card = group.querySelector<HTMLElement>('[data-way-back]')
    if (!card) throw new Error('no card')
    await expect(card).toHaveTextContent('Gemini Certs')
    await userEvent.click(within(card).getByRole('button', { name: m.start_again_go() }))
    await expect(args.onStartAgain).toHaveBeenCalledTimes(1)
    await userEvent.click(within(card).getByRole('button', { name: m.start_again_mark() }))
    await waitFor(() => expect(within(document.body).getByRole('dialog')).toBeVisible())
  },
}
