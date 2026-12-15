import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, MIN_LOGGED, isSession, parseLocal, startOfDay, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWorked, fixtureWorkedNow } from '@lc/plan-domain/fixtures'
import { paceForecast, planStats, weekHours } from '@lc/plan-domain/insights'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { CARD_ID } from '../../../shared/ui'
import { StatTiles } from './StatTiles'

const stats = planStats(fixturePlan, fixtureNow)

const meta = {
  title: 'Dashboard/Widgets/StatTiles',
  component: StatTiles,
  args: { plan: fixturePlan, stats, now: fixtureNow },
  argTypes: { plan: { control: false }, stats: { control: false } },
} satisfies Meta<typeof StatTiles>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The fixture's Wednesday, 2 December: 28 days to the certificates' deadline on 30 December. Their forecast, with
 * nothing logged, is their plan's last day, 23 December: six days before 29 December, the last allowed day. Nothing
 * logged backs that date, so the note says it is the plan's.
 */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.dash_days({ count: 28 }))).toBeVisible()
    await expect(
      within(canvasElement).getByText(m.dash_forecast_vs_target_plan({ verdict: m.gap_spare({ count: 6 }) })),
    ).toBeVisible()
  },
}

/** Every done session logged at its plan: the forecast is measured, and the note says only "прогноз к цели". */
const logged: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e.done && isSession(e) ? { ...e, actual: (parseLocal(e.end) - parseLocal(e.start)) / 60_000 } : e,
  ),
}

export const MeasuredForecast: Story = {
  args: { plan: logged, stats: planStats(logged, fixtureNow) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(m.dash_forecast_vs_target({ verdict: m.gap_spare({ count: 6 }) })),
    ).toBeVisible()
  },
}

const minutesOf = (e: PlanEvent) => (parseLocal(e.end) - parseLocal(e.start)) / 60_000
/** The first `count` sessions of a course; of the certificates, the done ones */
const firstOf = (calendar: string, count: number) =>
  fixturePlan.events
    .filter((e) => e.calendar === calendar && isSession(e) && (calendar !== 'certs' || e.done))
    .slice(0, count)
    .map((e) => e.uid)
const timed = new Set([...firstOf('certs', 3), ...firstOf('hfllm', MIN_LOGGED)])

/**
 * Three of the certificates' done sessions logged and six of the LLM course's: every course together has enough, but
 * the certificates, whose deadline the page counts to, have too few of their own, so their forecast borrows.
 */
const borrowing: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => (timed.has(e.uid) ? { ...e, done: true, actual: minutesOf(e) } : e)),
}

/** The deadline's course borrows every course's pace: the note says so (SC-forecast-pool-named). */
export const ForecastAtEveryCoursesPace: Story = {
  args: { plan: borrowing, stats: planStats(borrowing, fixtureNow) },
  play: async ({ canvasElement, args }) => {
    await expect(paceForecast(args.plan, fixtureNow, 'certs').basis).toBe('all')
    const label = m.dash_forecast_vs_target_all({ verdict: '' }).trim()
    await expect(within(canvasElement).getByText(label, { exact: false })).toBeVisible()
  },
}

const noDeadline: Plan = { ...fixturePlan, events: fixturePlan.events.filter((e) => e.kind !== 'milestone') }

/** Without a deadline the last tile has no count. */
/** Each tile is a link to the card that explains its number: the page scrolls there on a press. */
export const TilesLeadToTheirCards: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const hrefOf = (name: string) => canvas.getByRole('link', { name }).getAttribute('href')
    await expect(hrefOf(m.dash_hours())).toBe(`#${CARD_ID.hours}`)
    await expect(hrefOf(m.dash_deadline())).toBe(`#${CARD_ID.forecast}`)
    await expect(hrefOf(m.dash_done_vs_plan())).toBe(`#${CARD_ID.weeks}`)
    await expect(canvas.getAllByRole('link')).toHaveLength(5)
  },
}

export const NoDeadline: Story = {
  args: { plan: noDeadline },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText(m.dash_days({ count: 28 }))).toBeNull()
    await expect(within(canvasElement).getByText('—')).toBeVisible()
  },
}

/** The clock is not known yet, as on the server. */
export const BeforeTheClock: Story = { args: { now: null } }

const over = fixturePlan.events
  .filter((e) => isSession(e) && parseLocal(e.end) <= fixtureNow)
  .toSorted((a, b) => a.start.localeCompare(b.start))
const missed = over.at(-1)
/** Every session over by now is done but the latest one; nothing ahead is done yet. */
const behind: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    isSession(e) ? { ...e, done: parseLocal(e.end) <= fixtureNow && e.uid !== missed?.uid, skipped: false } : e,
  ),
}

/**
 * The latest session over by now is not done: Сделано к плану counts back to its day, in days of the plan, and its
 * hours are under the number, with Catch up offered.
 */
export const BehindThePlan: Story = {
  args: { plan: behind, stats: planStats(behind, fixtureNow), onCatchUp: () => {} },
  play: async ({ canvasElement }) => {
    if (!missed) throw new Error('the fixture has a session before now')
    const late = Math.round((startOfDay(fixtureNow) - startOfDay(parseLocal(missed.start))) / DAY)
    const hours = (parseLocal(missed.end) - parseLocal(missed.start)) / 3_600_000
    const tile = within(canvasElement).getByText(m.dash_done_vs_plan()).parentElement
    if (!tile) throw new Error('no tile')
    await expect(within(tile).getByText(`▼ −${m.dash_days({ count: late })}`)).toBeVisible()
    await expect(within(tile).getByText(m.dash_in_hours({ hours: `−${fmtHours(hours)}` }))).toBeVisible()
    await expect(within(tile).getByRole('button', { name: m.catchup() })).toBeVisible()
  },
}

const worked = fixtureWorked(0.6)

/** From four worked weeks the deadline's forecast names the hours a week it took (SC-forecast-week-named). */
export const ForecastAtTheHoursWorked: Story = {
  args: { plan: worked, stats: planStats(worked, fixtureWorkedNow), now: fixtureWorkedNow },
  play: async ({ canvasElement, args }) => {
    const week = weekHours(args.plan, fixtureWorkedNow)
    await expect(week.basis).toBe('worked')
    const label = m.dash_forecast_vs_target_week({ hours: fmtHours(week.hours), verdict: '' }).trim()
    await expect(within(canvasElement).getByText(label.replaceAll('\u00a0', ' '), { exact: false })).toBeVisible()
  },
}
