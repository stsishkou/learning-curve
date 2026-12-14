import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, HOUR, hm, isSession, occurrences, startOfDay, type Occurrence } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import type { MovedTo } from '../../../shared/lib'
import { NowNext } from './NowNext'

const today = startOfDay(fixtureNow)
const upcoming = occurrences(fixturePlan, today, today + 21 * DAY, new Set()).filter((o) => !o.allDay)

const meta = {
  title: 'Planner/Widgets/NowNext',
  component: NowNext,
  args: { plan: fixturePlan, upcoming, now: fixtureNow, onSelect: fn(), onFocus: fn() },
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

/** In the side panel's width two parts of one long topic stay apart: the counter of each part is never cut. */
export const LongTopicsKeepTheirPart: Story = {
  args: {
    now: (busyDay ?? today) + 9 * HOUR,
    upcoming: upcoming.map((o) => {
      const i = todays.indexOf(o)
      return i < 0 ? o : { ...o, title: `${long} (${i + 1}/${todays.length})` }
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
    const list = canvasElement.querySelector('ul')
    if (!list) throw new Error('no list of today')
    await expect(todays.length).toBeGreaterThan(1)
    for (const [i] of todays.entries()) {
      const counter = within(list).getByText(`(${i + 1}/${todays.length})`)
      const row = counter.closest('li')?.getBoundingClientRect()
      const at = counter.getBoundingClientRect()
      if (!row) throw new Error('no row')
      await expect(at.width).toBeGreaterThan(0)
      await expect(at.right).toBeLessThanOrEqual(row.right)
    }
  },
}

const base = upcoming.find((o) => isSession(o) && startOfDay(o.s) === today)
const at = (hour: number, title: string, done: boolean, skipped: boolean): Occurrence[] =>
  base
    ? [{ ...base, uid: `${title}@story`, title, s: today + hour * HOUR, e: today + (hour + 1) * HOUR, done, skipped }]
    : []
const evening = [...at(8, 'Kept', true, false), ...at(10, 'Passed', true, true), ...at(12, 'Forgotten', false, false)]

/**
 * Late in the day the list under Сегодня reads the outcomes apart: ✓ for done, the word for skipped in grey, a red
 * ring and «не отмечено» for missed. Done and skipped titles are grey, none struck through.
 */
export const TodayKeptSkippedAndMissed: Story = {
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
    const missed = row('Forgotten').querySelector<HTMLElement>('[data-missed]')
    await expect(missed).toHaveTextContent(m.missed())
    await expect(missed && getComputedStyle(missed).color).not.toBe(getComputedStyle(skipped).color)
    await expect(getComputedStyle(canvas.getByText('Forgotten')).color).not.toBe(
      getComputedStyle(canvas.getByText('Passed')).color,
    )
  },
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
  play: async ({ args, canvas, canvasElement }) => {
    await sessionMenu(canvasElement, 'Forgotten')
    await expect(args.actions?.move).toHaveBeenCalledTimes(1)
    const line = canvas.getByRole('status')
    await expect(line).toHaveTextContent(
      m.moved_to({ when: `${fmtDay(thursday.s)}, ${hm(thursday.s)}–${hm(thursday.e)}` }),
    )
    await expect(line).toHaveTextContent(m.moved_over_week({ hours: fmtHours(1) }))
    await expect(line).not.toHaveAttribute('data-red')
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
  play: async ({ canvas, canvasElement }) => {
    await sessionMenu(canvasElement, 'Forgotten')
    const line = canvas.getByRole('status')
    await expect(line).toHaveTextContent(m.moved_longer_than_day({ hours: fmtHours(2) }))
    await expect(line).toHaveTextContent(m.moved_over_day({ hours: fmtHours(1) }))
    await expect(line).not.toHaveTextContent(m.moved_over_week({ hours: fmtHours(1) }))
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
  play: async ({ canvas, canvasElement }) => {
    moveThenNone.mockReturnValueOnce({ ...thursday, over: 0 })
    await sessionMenu(canvasElement, 'Forgotten')
    const line = canvas.getByRole('status')
    await expect(line).toHaveTextContent(
      m.moved_to({ when: `${fmtDay(thursday.s)}, ${hm(thursday.s)}–${hm(thursday.e)}` }),
    )
    await expect(line.querySelector('b')).toBeNull()
    await sessionMenu(canvasElement, 'Forgotten')
    await expect(line).toHaveTextContent(m.move_next_none())
    await expect(line).toHaveAttribute('data-red', 'late')
  },
}
