import { fmtHours, fmtPercent } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  MIN_LOGGED,
  countdown,
  isSession,
  parseLocal,
  startOfDay,
  ymd,
  type Plan,
  type PlanEvent,
} from '@lc/plan-domain'
import {
  fixtureIdle,
  fixtureIdleNow,
  fixtureNow,
  fixturePlan,
  fixtureWorked,
  fixtureWorkedNow,
} from '@lc/plan-domain/fixtures'
import { finishRange, forecastGap, paceForecast, planStats, scheduleStatus, weekShare } from '@lc/plan-domain/insights'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { CARD_ID } from '../../../shared/ui'
import { StatTiles } from './StatTiles'

const stats = planStats(fixturePlan, fixtureNow)
/** A message as Testing Library reads the page: a no-break space is a space to it */
const plain = (text: string) => text.replaceAll('\u00a0', ' ')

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
    await expect(within(canvasElement).getByText(plain(m.dash_days({ count: 28 })))).toBeVisible()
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
    await expect(within(tile).getByText(plain(`▼ −${m.dash_days({ count: late })}`))).toBeVisible()
    await expect(within(tile).getByText(plain(m.dash_in_hours({ hours: `−${fmtHours(hours)}` })))).toBeVisible()
    await expect(within(tile).getByRole('button', { name: m.catchup() })).toBeVisible()
  },
}

/** Whether the text from the sign to the unit in `element` sits on one line */
function oneLine(element: HTMLElement, from: string, to: string): boolean {
  const text = element.firstChild
  const start = element.textContent.indexOf(from)
  const end = element.textContent.indexOf(to, start)
  if (!(text instanceof Text) || start < 0 || end < 0) return false
  const range = document.createRange()
  range.setStart(text, start)
  range.setEnd(text, end + to.length)
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size === 1
}

/** On a phone, in Spanish, a number never leaves its unit for the next line: «−30 h», «−3 d» stay whole. */
export const UnitsStayWithTheirNumbers: Story = {
  ...BehindThePlan,
  globals: { locale: 'es', viewport: { value: 'phone375', isRotated: false } },
  play: async ({ canvasElement }) => {
    const tile = within(canvasElement).getByText(m.dash_done_vs_plan()).parentElement
    if (!tile) throw new Error('no tile')
    const note = within(tile).getByText(
      (_, element) => element?.textContent.startsWith(m.dash_in_hours({ hours: '' })) ?? false,
      { selector: '*:not(:has(*))' },
    )
    const days = within(tile).getByText(/^▼/)
    await expect(note.textContent).toMatch(/−\d+(,\d)?\u00a0h$/)
    await expect(days.textContent).toMatch(/−\d+\u00a0d$/)
    await expect(oneLine(note, '−', 'h')).toBe(true)
    await expect(oneLine(days, '−', 'd')).toBe(true)
  },
}

const worked = fixtureWorked(0.6)

/** The deadline tile's note on the worked fixture: the verdict, then what the forecast took */
function workedNote(): { verdict: string; note: string } {
  const target = countdown(worked, fixtureWorkedNow)
  if (!target) throw new Error('the fixture has a deadline')
  const { finish, basis } = paceForecast(worked, fixtureWorkedNow, target.calendar)
  if (finish === null || basis !== 'course') throw new Error('the certificates have a measured date')
  const gap = forecastGap(scheduleStatus(worked, fixtureWorkedNow, target.calendar), ymd(finish))
  if (gap === null) throw new Error('the certificates have a target')
  const verdict = gap < 0 ? m.gap_late({ count: -gap }) : gap > 0 ? m.gap_spare({ count: gap }) : m.gap_on_time()
  return {
    verdict,
    note: plain(m.dash_forecast_vs_target_week({ share: fmtPercent(0.6), verdict })),
  }
}

/**
 * From four worked weeks the deadline's forecast names the share of its plan a week ahead gets done, after the
 * verdict (SC-forecast-week-named).
 */
export const ForecastAtTheShareOfTheWeek: Story = {
  args: { plan: worked, stats: planStats(worked, fixtureWorkedNow), now: fixtureWorkedNow },
  play: async ({ canvasElement, args }) => {
    await expect(weekShare(args.plan, fixtureWorkedNow)).toMatchObject({ basis: 'worked', share: 0.6 })
    const { verdict, note } = workedNote()
    const shown = within(canvasElement).getByText(note)
    await expect(shown).toBeVisible()
    await expect(shown.textContent.startsWith(verdict)).toBe(true)
  },
}

/** On a phone the deadline tile's note wraps instead of cutting: its verdict leads, whole, on the first line. */
export const TheVerdictLeadsOnAPhone: Story = {
  args: { plan: worked, stats: planStats(worked, fixtureWorkedNow), now: fixtureWorkedNow },
  decorators: [
    (Story) => (
      <div className="w-[343px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const shown = within(canvasElement).getByText(workedNote().note)
    await expect(shown.scrollWidth).toBeLessThanOrEqual(shown.clientWidth)
    await expect(shown.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** Four full weeks with nothing done: the deadline tile says why there is no forecast, never a day years away (SC-forecast-no-date). */
export const NoDateSaysWhy: Story = {
  args: { plan: fixtureIdle, stats: planStats(fixtureIdle, fixtureIdleNow), now: fixtureIdleNow },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.dash_forecast_no_date_share())).toBeVisible()
  },
}

const unranged = fixtureWorked([1, 0, 0, 0])

/**
 * Three of four worked weeks got nothing done: the deadline keeps its date and verdict, and the tile marks that the
 * forecast has no range in two words, leaving the reason to the card, so a phone keeps the note short
 * (SC-forecast-no-range).
 */
export const NoRangeSaysWhy: Story = {
  args: { plan: unranged, stats: planStats(unranged, fixtureWorkedNow), now: fixtureWorkedNow },
  globals: { viewport: { value: 'phone390', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBeLessThan(400)
    const target = countdown(unranged, fixtureWorkedNow)
    if (!target) throw new Error('the fixture has a deadline')
    const { finish } = paceForecast(unranged, fixtureWorkedNow, target.calendar)
    if (finish === null) throw new Error('the certificates keep a date')
    const gap = forecastGap(scheduleStatus(unranged, fixtureWorkedNow, target.calendar), ymd(finish))
    if (gap === null) throw new Error('the certificates have a target')
    await expect(finishRange(unranged, fixtureWorkedNow, { calendar: target.calendar })).toMatchObject({ beyond: true })
    const shown = within(canvasElement).getByText((text) => text.endsWith(m.dash_forecast_no_range()))
    await expect(shown).toBeVisible()
    const verdict = gap < 0 ? m.gap_late({ count: -gap }) : gap > 0 ? m.gap_spare({ count: gap }) : m.gap_on_time()
    await expect(shown.textContent.startsWith(verdict)).toBe(true)
    await expect(within(canvasElement).queryByText(m.dash_forecast_no_range_card(), { exact: false })).toBeNull()
    const lines = shown.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(shown).lineHeight)
    await expect(Math.round(lines)).toBeLessThanOrEqual(4)
  },
}
