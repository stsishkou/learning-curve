import { m } from '@lc/i18n/messages'
import { DAY, HOUR, isSession, occurrences, startOfDay, type Occurrence } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'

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

const inProgress = upcoming.find((o) => o.s <= fixtureNow && fixtureNow < o.e)
const GOAL = 'модель загружена, сохранена и перезагружена с диска, а токенизатор разобран по шагам на своём примере'

/** The session shown says its goal under its time, cut at two lines. */
export const TheSessionShowsItsGoal: Story = {
  args: {
    upcoming: upcoming.map((o) =>
      o.uid === inProgress?.uid ? { ...o, description: `Course: https://example.com\nDone: ${GOAL}` } : o,
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByText(m.brief_goal_line({ goal: GOAL }))
    await expect(line).toHaveClass('line-clamp-2')
    await expect(canvas.queryByRole('link')).toBeNull()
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
