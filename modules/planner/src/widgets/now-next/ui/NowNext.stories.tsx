import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, HOUR, hm, isSession, occurrences, parseLocal, startOfDay, type Occurrence } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { dayClose } from '@lc/plan-domain/insights'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { MovedTo } from '../../../shared/lib'
import { NowNext } from './NowNext'

const today = startOfDay(fixtureNow)
const upcoming = occurrences(fixturePlan, today, today + 21 * DAY, new Set()).filter((o) => !o.allDay)

const meta = {
  title: 'Planner/Widgets/NowNext',
  component: NowNext,
  args: {
    plan: fixturePlan,
    upcoming,
    now: fixtureNow,
    onSelect: fn(),
    onFocus: fn(),
    actions: { done: fn(), skip: fn(), unskip: fn(), move: fn(() => null) },
  },
  argTypes: { plan: { control: false }, upcoming: { control: false } },
} satisfies Meta<typeof NowNext>

export default meta
type Story = StoryObj<typeof meta>

/** The fixed "now" falls inside a session: the card counts down to its end. */
export const SessionRunning: Story = {}

/**
 * Nine in the morning of the same day: the card counts down to the start of the next session and lists the rest
 * of today under it. Each session that is not done has a timer button that opens it in the focus page.
 */
export const BeforeTheFirstSession: Story = { args: { now: today + 9 * HOUR } }

/** With nothing ahead only the heading is left. */
export const NothingAhead: Story = { args: { upcoming: [] } }

/** Without `onFocus` there is no focus page to go to: the card only opens events. */
export const WithoutFocus: StoryObj<typeof NowNext> = { args: { onFocus: undefined, now: today + 9 * HOUR } }

const running = upcoming.find((o) => o.s <= fixtureNow && fixtureNow < o.e)

/** A session finished before its end is over: the card goes on to the next one instead of counting it down. */
export const RunningSessionDone: Story = {
  args: { upcoming: upcoming.map((o) => (o === running ? { ...o, done: true } : o)) },
  play: async ({ canvas }) => {
    if (!running) throw new Error('no session at the fixed now')
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveTextContent(m.next_label())
    await expect(canvas.getAllByText(running.title)).toHaveLength(1)
  },
}

const long = 'Build Enterprise Agents with Code Execution on Gemini platform'
const busyDay = upcoming
  .map((o) => startOfDay(o.s))
  .find((day) => upcoming.filter((o) => startOfDay(o.s) === day).length > 1)
const todays = upcoming.filter((o) => startOfDay(o.s) === busyDay)

/**
 * Parts of one topic that follow each other stand under its name, said once, each with its number and its time; the
 * number is never cut, and each keeps the whole title for a screen reader (LOOK-parts-fold).
 */
export const LongTopicsKeepTheirPart: Story = {
  args: {
    now: (busyDay ?? today) + 9 * HOUR,
    upcoming: upcoming.map((o) => {
      const i = todays.indexOf(o)
      return i < 0
        ? o
        : { ...o, calendar: todays[0]?.calendar ?? o.calendar, title: `${long} (${i + 1}/${todays.length})` }
    }),
  },
  decorators: [
    (Story) => (
      <div className="w-[280px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector<HTMLElement>('[data-topic-run]')
    if (!list) throw new Error('no run of parts')
    await expect(within(list).getByText(long, { selector: 'p' })).toBeVisible()
    await expect(todays.length).toBeGreaterThan(1)
    for (const [i] of todays.entries()) {
      const counter = within(list).getByText(`${i + 1}/${todays.length}`)
      const row = counter.closest('li')?.getBoundingClientRect()
      const at = counter.getBoundingClientRect()
      if (!row) throw new Error('no row')
      await expect(at.width).toBeGreaterThan(0)
      await expect(at.right).toBeLessThanOrEqual(row.right)
      await expect(counter.parentElement).toHaveTextContent(`${long}${i + 1}/${todays.length}`)
    }
  },
}

const GOAL = 'модель загружена, сохранена и перезагружена с диска, а токенизатор разобран по шагам на своём примере'

/** The session shown says its goal under its time, cut at two lines. */
export const TheSessionShowsItsGoal: Story = {
  args: {
    upcoming: upcoming.map((o) =>
      o.uid === running?.uid ? { ...o, description: `Course: https://example.com\nDone: ${GOAL}` } : o,
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByText(m.brief_goal_line({ goal: GOAL }))
    await expect(line).toHaveClass('line-clamp-2')
    await expect(canvas.queryByRole('link')).toBeNull()
  },
}

/** The timed events from the day of `now` on, as the page passes them. */
const from = (now: number): Occurrence[] =>
  occurrences(fixturePlan, startOfDay(now), startOfDay(now) + 21 * DAY, new Set()).filter((o) => !o.allDay)

const PHONE_375 = { viewport: { value: 'phone375', isRotated: false } }
const PHONE_390 = { viewport: { value: 'phone390', isRotated: false } }
const home: { layout: 'home'; calendarId: string } = { layout: 'home', calendarId: 'plan-calendar' }
/** A tick's accessible name, whatever the session */
const isTick = (name: string) => name.startsWith(m.tick_done({ title: '' }))

/** Every control a thumb can reach in the card is at least 44 × 44 px (PH-touch), at the phone's width. */
async function touchTargets(canvasElement: HTMLElement, width: number) {
  await expect(window.innerWidth).toBe(width)
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)
  const card = canvasElement.querySelector<HTMLElement>('[data-layout="home"]')
  if (!card) throw new Error('no home card')
  const shown = [...card.querySelectorAll<HTMLElement>('button, a')].filter((el) => el.getClientRects().length > 0)
  await expect(shown.length).toBeGreaterThan(2)
  const small = shown
    .map((el) => ({ el, box: el.getBoundingClientRect() }))
    .filter(({ box }) => box.width < 43.5 || box.height < 43.5)
    .map(({ el, box }) => `${el.getAttribute('aria-label') ?? el.textContent}: ${box.width}×${box.height}`)
  await expect(small).toEqual([])
}

/**
 * The home a phone opens on, a session going on: **Начать в фокусе** starts the stopwatch as Focus opens, and
 * **Выполнено** asks for its time (PH-now-actions). Every open session of today has a tick (PH-tick).
 */
export const HomeSessionNow: Story = {
  args: home,
  globals: PHONE_375,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    if (!running) throw new Error('no session at the fixed now')
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveTextContent(m.now_label())
    await userEvent.click(canvas.getByRole('button', { name: m.focus_start_this() }))
    await expect(args.onFocus).toHaveBeenCalledWith(running.uid, true)
    await userEvent.click(canvas.getByRole('button', { name: m.mark_done() }))
    await expect(args.actions?.done).toHaveBeenCalledWith(running.uid)
    const open = upcoming.filter((o) => startOfDay(o.s) === today && isSession(o) && !o.done && !o.skipped)
    await expect(canvas.getAllByRole('button', { name: isTick })).toHaveLength(open.length)
    await expect(canvas.getByRole('link', { name: m.to_calendar() })).toHaveAttribute('href', '#plan-calendar')
    await touchTargets(canvasElement, 375)
  },
}

/**
 * Help mode on at 375 px: the mark beside **Сейчас** is a 44 px target like every other control of the home, around
 * the same 22 px circle as elsewhere (PH-touch).
 */
export const HomeWithHelpOn: Story = {
  args: home,
  globals: PHONE_375,
  parameters: { help: true },
  play: async ({ canvasElement }) => {
    const mark = within(canvasElement).getByRole('button', { name: m.help_next_title() })
    await expect(mark).toBeVisible()
    await expect(mark.firstElementChild?.getBoundingClientRect().width).toBe(22)
    await touchTargets(canvasElement, 375)
  },
}

/** Nine in the morning at 390 px: **Дальше** counts down to the first session, and the row's tick asks for its time. */
export const HomeNextLaterToday: Story = {
  args: { ...home, now: today + 9 * HOUR },
  globals: PHONE_390,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveTextContent(m.next_label())
    const first = upcoming.find((o) => startOfDay(o.s) === today && isSession(o) && !o.done)
    if (!first) throw new Error('no session today')
    await userEvent.click(canvas.getByRole('button', { name: m.tick_done({ title: first.title }) }))
    await expect(args.actions?.done).toHaveBeenCalledWith(first.uid)
    await touchTargets(canvasElement, 390)
  },
}

/** The first day of the fixture with no timed event while one comes later. */
const quiet = Array.from({ length: 14 }, (_, i) => today + i * DAY).find(
  (day) => !from(day).some((o) => startOfDay(o.s) === day) && from(day).length > 0,
)
const quietNow = (quiet ?? today) + 10 * HOUR

/**
 * A day with nothing on it: **Дальше** names the next session's day, offers no **Выполнено** for a day ahead, and
 * **Сегодня** says the day is empty (PH-day-empty).
 */
export const HomeNothingToday: Story = {
  args: { ...home, now: quietNow, upcoming: from(quietNow) },
  globals: PHONE_375,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(quiet).toBeDefined()
    await expect(canvas.getByText(m.today_none())).toBeVisible()
    await expect(canvas.queryByRole('button', { name: m.mark_done() })).toBeNull()
    await expect(canvas.getByRole('button', { name: m.focus_start_this() })).toBeVisible()
    await touchTargets(canvasElement, 375)
  },
}

/** The fixture with every session of today done, and its rows from today on */
const todayDone = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    isSession(e) && startOfDay(parseLocal(e.start)) === today ? { ...e, done: true } : e,
  ),
}
const closedUpcoming = occurrences(todayDone, today, today + 21 * DAY, new Set()).filter((o) => !o.allDay)

/**
 * Late in the evening with every session of today ticked: **Сегодня** says so in the close under its rows, and no row
 * keeps a tick (PH-day-done, REW-close-says).
 */
const night = today + 23 * HOUR
export const HomeAllDone: Story = {
  args: {
    ...home,
    now: night,
    plan: todayDone,
    upcoming: closedUpcoming,
  },
  globals: PHONE_390,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvasElement.querySelector('[data-close="closed"]')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: isTick })).toBeNull()
    await touchTargets(canvasElement, 390)
  },
}

/** In the side panel the same rows keep a pointer's size, with the tick in front and the focus button behind. */
export const PanelTick: Story = {
  args: { now: today + 9 * HOUR },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const first = upcoming.find((o) => startOfDay(o.s) === today && isSession(o) && !o.done)
    if (!first) throw new Error('no session today')
    await userEvent.click(canvas.getByRole('button', { name: m.tick_done({ title: first.title }) }))
    await expect(args.actions?.done).toHaveBeenCalledWith(first.uid)
    await userEvent.click(canvas.getByRole('button', { name: m.focus_on({ title: first.title }) }))
    await expect(args.onFocus).toHaveBeenCalledWith(first.uid)
  },
}

/** A CSS colour as sRGB channels, read back through a canvas so `color-mix()` and `light-dark()` resolve. */
function rgbOf(color: string): [number, number, number] {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('no canvas')
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

const linear = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)

/** WCAG relative luminance of sRGB channels */
function luminance([red, green, blue]: [number, number, number]): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

function contrast(one: string, other: string): number {
  const [high = 0, low = 0] = [luminance(rgbOf(one)), luminance(rgbOf(other))].toSorted((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/**
 * The tick's ring is a mark in its course's derived colour, so it keeps 3:1 against the card whatever colour the
 * course has: a dark red that would vanish on the dark card and a pale blue on the light one (PH-tick-mark).
 */
export const TickKeepsItsContrast: Story = {
  args: {
    ...home,
    now: today + 9 * HOUR,
    plan: {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c, i) => ({ ...c, color: i % 2 === 0 ? '#740f06' : '#66b8db' })),
    },
  },
  globals: PHONE_390,
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector<HTMLElement>('[data-layout="home"]')
    if (!card) throw new Error('no home card')
    const surface = getComputedStyle(card).backgroundColor
    const rings = [...card.querySelectorAll<HTMLElement>('[data-tick] > span')]
    await expect(rings.length).toBeGreaterThan(0)
    const low = rings
      .map((ring) => contrast(getComputedStyle(ring).borderTopColor, surface))
      .filter((ratio) => ratio < 3)
    await expect(low).toEqual([])
  },
}

const base = upcoming.find((o) => isSession(o) && startOfDay(o.s) === today)
const at = (hour: number, title: string, done: boolean, skipped: boolean): Occurrence[] =>
  base
    ? [{ ...base, uid: `${title}@story`, title, s: today + hour * HOUR, e: today + (hour + 1) * HOUR, done, skipped }]
    : []
const evening = [...at(8, 'Kept', true, false), ...at(10, 'Passed', true, true), ...at(12, 'Forgotten', false, false)]

/**
 * Late in the day the list under Сегодня reads the outcomes apart: ✓ for done, the word for skipped in grey, and for a
 * session ended unticked «ждёт отметки» in grey: its study day is not over, so it is not red yet. Done and skipped
 * titles are grey, none struck through.
 */
export const TodayKeptSkippedAndWaiting: Story = {
  args: { upcoming: evening, now: today + 23 * HOUR },
  play: async ({ canvas }) => {
    if (!base) throw new Error('no session today')
    const row = (title: string) => {
      const found = canvas.getByText(title).closest('button')
      if (!found) throw new Error(`no row of ${title}`)
      return found
    }
    for (const title of ['Kept', 'Passed', 'Forgotten']) {
      await expect(getComputedStyle(canvas.getByText(title)).textDecorationLine).toBe('none')
    }
    await expect(row('Kept')).toHaveTextContent('✓')
    const skipped = within(row('Passed')).getByText(m.skipped_mark())
    const waiting = row('Forgotten').querySelector<HTMLElement>('[data-waiting]')
    await expect(waiting).toHaveTextContent(m.waiting_mark())
    await expect(waiting && getComputedStyle(waiting).color).toBe(getComputedStyle(skipped).color)
    await expect(row('Forgotten').querySelector('[data-missed], [data-red]')).toBeNull()
  },
}

/**
 * Every session of today done: under the rows the day reads as closed, with what it held and tomorrow's first session
 * by its time and title (REW-close-says, REW-close-tomorrow). It has no button of its own, and says nothing of what
 * the week still lacks (REW-no-nudge).
 */
export const DayClosed: Story = {
  args: { plan: todayDone, upcoming: closedUpcoming, now: today + 23 * HOUR },
  play: async ({ canvasElement }) => {
    const close = dayClose(todayDone, today + 23 * HOUR)
    if (!close?.tomorrow) throw new Error('the fixture has no session tomorrow')
    const { tomorrow } = close
    const strip = canvasElement.querySelector<HTMLElement>('[data-close="closed"]')
    if (!strip) throw new Error('no close strip')
    const lines = [
      `${m.close_done({ done: close.done, sessions: close.sessions })} · ${fmtHours(close.hours)}`,
      ...(close.weekMet ? [m.close_week()] : []),
      m.close_tomorrow({
        sessions: m.close_sessions({ count: tomorrow.sessions }),
        hours: fmtHours(tomorrow.hours),
        time: hm(tomorrow.first.start),
        title: tomorrow.first.title,
      }),
    ]
    await expect([...strip.querySelectorAll('p')].map((line) => line.textContent)).toEqual(lines)
    await expect(within(strip).queryByRole('button')).toBeNull()
    // Told politely to a screen reader, from a status that was there before the close (REW-close-says)
    await expect(canvasElement.querySelector('[data-close-status]')).toHaveTextContent(asRead(lines[0] ?? ''))
    // Where focus goes when a finish card above is closed (REW-finish-once)
    await expect(canvasElement.querySelector('[data-today-heading]')).toHaveAttribute('tabindex', '-1')
  },
}

const closeDay = today + DAY
const [firstThursday, lastThursday] = fixturePlan.events
  .filter((e) => isSession(e) && startOfDay(parseLocal(e.start)) === closeDay)
  .toSorted((a, b) => a.start.localeCompare(b.start))
/**
 * The day's last session done, an earlier one over and not: the close counts it as a fact and asks nothing; its row
 * keeps the tick (REW-close-says).
 */
const oneOpen = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => (e.uid === lastThursday?.uid ? { ...e, done: true } : e)),
}
export const DayCloseOneOpen: Story = {
  args: {
    plan: oneOpen,
    upcoming: occurrences(oneOpen, closeDay, closeDay + 21 * DAY, new Set()).filter((o) => !o.allDay),
    now: closeDay + 23 * HOUR,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    if (!firstThursday) throw new Error('no session on Thursday')
    const strip = canvasElement.querySelector<HTMLElement>('[data-close="open"]')
    await expect(strip).toHaveTextContent(m.close_unanswered({ count: 1 }))
    await expect(strip).toHaveTextContent(m.close_summary({ done: 1, sessions: 2 }))
    await expect(canvas.getByRole('button', { name: m.tick_done({ title: firstThursday.title }) })).toBeVisible()
  },
}

/**
 * The evening's session ticked in the morning, before the day's others: no close while they are still to come
 * (REW-close-when).
 */
export const TickedEarly: Story = {
  args: {
    plan: oneOpen,
    upcoming: occurrences(oneOpen, closeDay, closeDay + 21 * DAY, new Set()).filter((o) => !o.allDay),
    now: closeDay + 10 * HOUR,
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-close]')).toBeNull()
  },
}

/** After midnight the close is still the evening's: the day's sessions done late keep their strip (REW-close-when). */
export const ClosedAfterMidnight: Story = {
  args: { plan: todayDone, upcoming: from(today + DAY), now: today + DAY + 47 * 60_000 },
  play: async ({ canvasElement }) => {
    const close = dayClose(todayDone, today + DAY + 47 * 60_000)
    await expect(close?.day).toBe(today)
    await expect(canvasElement.querySelector('[data-close="closed"]')).toHaveTextContent(
      m.close_done({ done: close?.done ?? -1, sessions: close?.sessions ?? -1 }),
    )
  },
}

const skippedToday = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    isSession(e) && startOfDay(parseLocal(e.start)) === today ? { ...e, done: true, skipped: true } : e,
  ),
}
/**
 * Where the page says the close in the message of the answer that closed the day, the day card's own region stays
 * silent: one answer, one message.
 */
export const DayClosedSaidElsewhere: Story = {
  args: { plan: todayDone, upcoming: closedUpcoming, now: today + 23 * HOUR, sayClose: false },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-close="closed"]')).not.toBeNull()
    await expect(canvasElement.querySelector('[data-close-status]')).toBeEmptyDOMElement()
  },
}

/** A day answered by skips alone reads as what it was, none done and all skipped, not as a shortfall (REW-close-says). */
export const SkipsOnly: Story = {
  args: {
    plan: skippedToday,
    upcoming: occurrences(skippedToday, today, today + 21 * DAY, new Set()).filter((o) => !o.allDay),
    now: today + 23 * HOUR,
  },
  play: async ({ canvasElement }) => {
    const close = dayClose(skippedToday, today + 23 * HOUR)
    if (!close) throw new Error('no close')
    const [line] = canvasElement.querySelectorAll('[data-close="closed"] p')
    await expect(line?.textContent).toBe(
      `${m.close_done({ done: 0, sessions: close.sessions })} · ${m.close_skipped({ count: close.sessions })}`,
    )
  },
}

/** Late at night with today's sessions not answered: no close, since the clock alone never closes a day (REW-close-when). */
export const NoCloseBeforeTheAnswer: Story = {
  args: { now: today + 23 * HOUR },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-close]')).toBeNull()
    await expect(canvasElement.querySelector('[data-close-status]')).toBeEmptyDOMElement()
  },
}

/** The same close on the phone's home, at a thumb's size, without a sideways scroll. */
export const HomeDayClosed: Story = {
  args: { ...home, plan: todayDone, upcoming: closedUpcoming, now: today + 23 * HOUR },
  globals: PHONE_375,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-close="closed"]')).toBeVisible()
    await touchTargets(canvasElement, 375)
  },
}

/** The line a move leaves under the list: the status beside the close's own */
function moveLine(root: HTMLElement): HTMLElement {
  const [line] = within(root)
    .getAllByRole('status')
    .filter((status) => !status.hasAttribute('data-close-status'))
  if (!line) throw new Error('no move line')
  return line
}

/** Where a one-click move put the missed session: Thursday at 11, an hour over the week's budget. */
const thursday = { s: today + 3 * DAY + 11 * HOUR, e: today + 3 * DAY + 12 * HOUR, over: 1, overDay: 0 }
const sessionMenu = async (canvasElement: HTMLElement, title: string) => {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(within(canvasElement).getByRole('button', { name: m.session_actions({ title }) }))
  await userEvent.click(await body.findByRole('menuitem', { name: m.move_next_free() }))
}

/**
 * «Перенести в ближайшее свободное время» takes the nearest slot even past the week's budget, and the line under the
 * list says where the session went and by how much the week goes over (PL-next-says-over).
 */
export const MovedOverTheBudget: Story = {
  args: {
    upcoming: evening,
    now: today + 23 * HOUR,
    actions: { done: fn(), skip: fn(), unskip: fn(), move: fn(() => thursday) },
  },
  play: async ({ args, canvasElement }) => {
    await sessionMenu(canvasElement, 'Forgotten')
    await expect(args.actions?.move).toHaveBeenCalledTimes(1)
    const line = moveLine(canvasElement)
    await expect(line).toHaveTextContent(
      m.moved_to({ when: `${fmtDay(thursday.s)}, ${hm(thursday.s)}–${hm(thursday.e)}` }),
    )
    await expect(line).toHaveTextContent(asRead(m.moved_over_week({ hours: fmtHours(1) })))
    await expect(line).not.toHaveAttribute('data-red')
  },
}

/**
 * On the phone's home the same move says the same line, at the home's reading size, and every control stays a
 * thumb's size (PH-one-widget, PH-touch, PL-next-says-over).
 */
export const MovedFromTheHome: Story = {
  args: {
    ...home,
    upcoming: evening,
    now: today + 23 * HOUR,
    actions: { done: fn(), skip: fn(), unskip: fn(), move: fn(() => thursday) },
  },
  globals: PHONE_375,
  play: async ({ args, canvasElement }) => {
    await sessionMenu(canvasElement, 'Forgotten')
    await expect(args.actions?.move).toHaveBeenCalledTimes(1)
    const line = moveLine(canvasElement)
    await expect(line).toHaveTextContent(asRead(m.moved_over_week({ hours: fmtHours(1) })))
    await expect(Number.parseFloat(getComputedStyle(line).fontSize)).toBeGreaterThanOrEqual(14)
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).queryByRole('menu')).toBeNull())
    await touchTargets(canvasElement, 375)
  },
}

/** A three-hour session under a day limit of two: Friday is the nearest day with no other study. */
const friday = { s: today + 4 * DAY + 9 * HOUR, e: today + 4 * DAY + 12 * HOUR, over: 0, overDay: 1 }

/**
 * A session longer than the day limit is moved to the nearest day with no other study, and the line says why and by
 * how much the day goes past its limit (PL-next-longer).
 */
export const MovedPastTheDayLimit: Story = {
  args: {
    upcoming: evening,
    now: today + 23 * HOUR,
    actions: { done: fn(), skip: fn(), unskip: fn(), move: fn(() => friday) },
  },
  play: async ({ canvasElement }) => {
    await sessionMenu(canvasElement, 'Forgotten')
    const line = moveLine(canvasElement)
    await expect(line).toHaveTextContent(asRead(m.moved_longer_than_day({ hours: fmtHours(2) })))
    await expect(line).toHaveTextContent(asRead(m.moved_over_day({ hours: fmtHours(1) })))
    await expect(line).not.toHaveTextContent(asRead(m.moved_over_week({ hours: fmtHours(1) })))
  },
}

/** A move that answers a slot inside the budget once, then finds none. */
const moveThenNone = fn((_session: { uid: string; calendar: string; s: number; e: number }): MovedTo | null => null)

/** Inside the budget the line names the slot alone; with no free time in four weeks it says so, in red. */
export const MovedInsideTheBudgetThenNowhere: Story = {
  args: {
    upcoming: evening,
    now: today + 23 * HOUR,
    actions: { done: fn(), skip: fn(), unskip: fn(), move: moveThenNone },
  },
  play: async ({ canvasElement }) => {
    moveThenNone.mockReturnValueOnce({ ...thursday, over: 0 })
    await sessionMenu(canvasElement, 'Forgotten')
    const line = moveLine(canvasElement)
    await expect(line).toHaveTextContent(
      m.moved_to({ when: `${fmtDay(thursday.s)}, ${hm(thursday.s)}–${hm(thursday.e)}` }),
    )
    await expect(line.querySelector('b')).toBeNull()
    await sessionMenu(canvasElement, 'Forgotten')
    await expect(line).toHaveTextContent(m.move_next_none())
    await expect(line).toHaveAttribute('data-red', 'late')
  },
}

/** In help mode the close strip explains itself beside its first line. */
export const DayCloseExplainsItself: Story = {
  args: { plan: todayDone, upcoming: closedUpcoming, now: today + 23 * HOUR },
  parameters: { help: true },
  play: async ({ canvasElement }) => {
    const strip = canvasElement.querySelector<HTMLElement>('[data-close]')
    if (!strip) throw new Error('no close strip')
    await expect(within(strip).getByRole('button', { name: m.help_close_title() })).toBeVisible()
  },
}
