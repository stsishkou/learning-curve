import { fmtDay, fmtHours, fmtPercent, fmtRatio, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  MIN_LOGGED,
  countdown,
  courseProgress,
  doneWithoutTime,
  isSession,
  parseLocal,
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
import {
  MIN_WEEKS,
  finishOdds,
  finishRange,
  forecastGap,
  paceForecast,
  scheduleStatus,
  weekShare,
  workedWeeks,
} from '@lc/plan-domain/insights'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { PaceForecast } from './PaceForecast'

/** The fixture with a time logged on the first `count` done sessions (all by default): `ratio` times their plan. */
const logged = (ratio: number, count = Infinity): Plan => {
  let left = count
  return {
    ...fixturePlan,
    events: fixturePlan.events.map((e) => {
      if (!e.done || !isSession(e) || left-- <= 0) return e
      return { ...e, actual: Math.round(((parseLocal(e.end) - parseLocal(e.start)) / 60_000) * ratio) }
    }),
  }
}

/** The fixture with a time logged on every done session, its ratio to the plan taken from `ratios` in turn. */
const loggedAt = (ratios: number[]): Plan => {
  let i = 0
  return {
    ...fixturePlan,
    events: fixturePlan.events.map((e) => {
      if (!e.done || !isSession(e)) return e
      const ratio = ratios[i++ % ratios.length] ?? 1
      return { ...e, actual: Math.round(((parseLocal(e.end) - parseLocal(e.start)) / 60_000) * ratio) }
    }),
  }
}

const meta = {
  title: 'Dashboard/Widgets/PaceForecast',
  component: PaceForecast,
  args: { plan: fixturePlan, now: fixtureNow },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof PaceForecast>

export default meta
type Story = StoryObj<typeof meta>

/** Sessions are done but no time is logged: each counts as planned, so the forecast equals the plan. */
export const NothingLogged: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Gemini Certs.*30/)).toBeVisible()
  },
}

/**
 * Done sessions without a time are counted above the table, and a host that can open them offers to fill them in:
 * the dashboard is read-only, so the planner opens the list.
 */
export const FillTimes: Story = {
  args: { onFillTimes: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const count = fixturePlan.events.filter(doneWithoutTime).length
    await expect(canvas.getByText(m.unlogged_bar({ count }))).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: m.unlogged_fill() }))
    await expect(args.onFillTimes).toHaveBeenCalled()
  },
}

/** The card's help note, opened as a press on its mark opens it: a scripted click does not invoke a popover. */
async function openHelp(canvasElement: HTMLElement): Promise<HTMLElement> {
  await within(canvasElement).findByRole('button', { name: m.help_forecast_title() })
  const note = canvasElement.querySelector<HTMLElement>('[role="note"]')
  if (!note) throw new Error('No help note')
  note.showPopover()
  // The note fades in.
  await waitFor(() => expect(within(note).getByText(m.help_forecast_read())).toBeVisible())
  return note
}

/**
 * The help mark explains the columns, says what the forecast assumes, and ends with the one thing worth doing now and
 * its button: here, done sessions have no time, so it offers to fill them in and closes itself on the press.
 */
export const HelpSaysWhatToDo: Story = {
  args: { onFillTimes: fn() },
  parameters: { help: true },
  play: async ({ args, canvasElement }) => {
    const box = await openHelp(canvasElement)
    const note = within(box)
    await expect(note.getByText(m.help_forecast_read())).toBeVisible()
    await expect(note.getByText(m.help_forecast_expect())).toBeVisible()
    const count = fixturePlan.events.filter(doneWithoutTime).length
    await expect(note.getByText(m.help_forecast_advice_fill({ count }), { exact: false })).toBeVisible()
    await userEvent.click(note.getByRole('button', { name: m.unlogged_fill() }))
    await expect(args.onFillTimes).toHaveBeenCalled()
    await expect(box.matches(':popover-open')).toBe(false)
  },
}

/** With every time logged and no course past its deadline, the help says there is nothing to change. */
export const HelpSaysNothingToChange: Story = {
  args: { plan: logged(1) },
  parameters: { help: true },
  play: async ({ canvasElement }) => {
    const note = within(await openHelp(canvasElement))
    await expect(note.getByText(m.help_forecast_advice_ok())).toBeVisible()
  },
}

const noDeadline: Plan = { ...fixturePlan, events: fixturePlan.events.filter((e) => e.kind !== 'milestone') }

/** Without a deadline the forecast has no line about one. */
export const NoDeadline: Story = {
  args: { plan: noDeadline },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText(/Gemini Certs.*30/)).toBeNull()
  },
}

/**
 * Every done session took half as long again: the rest needs more hours than the plan holds, and the finish slips. The
 * hours it needs are an estimate and read as one: about, to the whole hour from ten (FO-estimate).
 */
export const SlowerThanPlanned: Story = {
  args: { plan: logged(1.5) },
  play: async ({ args, canvasElement }) => {
    const { remaining, needed } = paceForecast(args.plan, fixtureNow, 'certs')
    const about = Math.round(needed / (needed >= 10 ? 1 : 0.5)) * (needed >= 10 ? 1 : 0.5)
    await expect(canvasElement.textContent).toContain(
      m.dash_forecast_left_value({ planned: fmtHours(remaining), needed: fmtHours(about) }),
    )
  },
}

/** Sessions took three quarters of their slot: the work runs out before the last planned day. */
export const FasterThanPlanned: Story = { args: { plan: logged(0.75) } }

/** The row of one course in the table, to read its cells. */
const courseRow = (canvasElement: HTMLElement, plan: Plan, id: string) => {
  const name = plan.calendars.find((c) => c.id === id)?.name ?? id
  const row = within(canvasElement).getByRole('rowheader', { name }).closest('tr')
  if (!row) throw new Error(`no row for ${id}`)
  return within(row)
}

/**
 * A few sessions logged, all slow: too few in all to judge, so no course shows a pace, every date is the plan's and
 * says **по плану**, and no range is drawn (SC-forecast-plan).
 */
export const TooFewLogged: Story = {
  args: { plan: logged(2, 3) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByText(m.dash_pace_wait({ count: MIN_LOGGED }))[0]).toBeVisible()
    const rows = ['certs', 'hfllm', 'pypy'].map((id) => courseRow(canvasElement, args.plan, id))
    await Promise.all(rows.map((row) => expect(row.getByText(m.dash_forecast_by_plan())).toBeVisible()))
    await Promise.all(rows.map((row) => expect(row.queryByText(/50 %|50%/)).toBeNull()))
  },
}

/**
 * Six or more logged, all in the certificates at twice their plan: the LLM course has none of its own, so its date
 * and its range both take every course's ×2, agree, and say so (SC-forecast-one-pool, SC-forecast-pool-named).
 */
export const OnePaceForDateAndRange: Story = {
  args: { plan: logged(2) },
  play: async ({ canvasElement, args }) => {
    const forecast = paceForecast(args.plan, fixtureNow, 'hfllm')
    const range = finishRange(args.plan, fixtureNow, { calendar: 'hfllm' })
    if (forecast.finish === null || !range || range.beyond) throw new Error('the LLM course has a forecast and a range')
    await expect(forecast.basis).toBe('all')
    const row = courseRow(canvasElement, args.plan, 'hfllm')
    const date = fmtShort(forecast.finish)
    await expect(row.getByText(asRead(m.dash_forecast_range_one({ date })))).toBeVisible()
    await expect(row.getByText(m.dash_forecast_range_all())).toBeVisible()
    await expect(courseRow(canvasElement, args.plan, 'certs').queryByText(m.dash_forecast_range_all())).toBeNull()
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

/** The line under the table names the pace the deadline's course borrows, as its row does (SC-forecast-pool-named). */
export const DeadlineLineNamesTheBorrowedPace: Story = {
  args: { plan: borrowing },
  play: async ({ canvasElement, args }) => {
    await expect(paceForecast(args.plan, fixtureNow, 'certs').basis).toBe('all')
    const tail = ` · ${m.dash_forecast_range_all()}`
    const line = within(canvasElement).getByText((_, el) => el?.tagName === 'P' && el.textContent.endsWith(tail))
    await expect(line).toBeVisible()
  },
}

const slowLongAgo = logged(2)

/**
 * Every time logged at twice the plan, but all of it more than half a year ago: the pace, its count and the help read
 * the same half year as the date, so no ×2 stands beside **по плану**, and the help asks for times again
 * (SC-forecast-horizon). Without a deadline, so the help's advice is not the one about being late.
 */
export const OldTimesLeaveThePace: Story = {
  args: {
    plan: { ...slowLongAgo, events: slowLongAgo.events.filter((e) => e.kind !== 'milestone') },
    now: fixtureNow + 200 * DAY,
  },
  parameters: { help: true },
  play: async ({ canvasElement, args }) => {
    const row = courseRow(canvasElement, args.plan, 'certs')
    await expect(row.getByText(m.dash_forecast_by_plan())).toBeVisible()
    await expect(row.queryByText(fmtRatio(2), { exact: false })).toBeNull()
    await expect(row.getAllByRole('cell').at(0)).toHaveTextContent(/^—$/)
    const note = within(await openHelp(canvasElement))
    await expect(note.getByText(m.help_forecast_advice_wait({ count: MIN_LOGGED }))).toBeVisible()
  },
}

/** Most sessions logged: the pace comes from them, and a second line shows what it would be if the rest took their plan. */
export const PartlyLogged: Story = { args: { plan: logged(1.5, 8) } }

/**
 * Logged times that vary: under each forecast a range says by when half and nine in ten of the simulated futures
 * are done. A course with too few logged sessions of its own draws from those of every course, and says so on a line
 * of its own, which covers its date as well.
 */
export const WithRange: Story = {
  args: { plan: loggedAt([1, 1.5, 0.75, 2, 1.25]) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const lines = fixturePlan.calendars.flatMap((calendar) => {
      const range = finishRange(args.plan, fixtureNow, { calendar: calendar.id })
      if (!range || range.beyond) return []
      return [
        asRead(
          range.likely === range.late
            ? m.dash_forecast_range_one({ date: fmtShort(range.likely) })
            : m.dash_forecast_range({ likely: fmtShort(range.likely), late: fmtShort(range.late) }),
        ),
      ]
    })
    await expect(lines.length).toBeGreaterThan(1)
    await Promise.all(lines.map((line) => expect(canvas.getAllByText(line)[0]).toBeVisible()))
    const borrowed = fixturePlan.calendars.filter((c) => paceForecast(args.plan, fixtureNow, c.id).basis === 'all')
    await expect(borrowed.length).toBeGreaterThan(0)
    await expect(canvas.getAllByText(m.dash_forecast_range_all())).toHaveLength(borrowed.length)
  },
}

const slower = logged(1.5)
/** Slower than planned, with a planned finish for the LLM course: the certificates keep their deadline, Python has neither. */
const targets: Plan = {
  ...slower,
  calendars: slower.calendars.map((c) => (c.id === 'hfllm' ? { ...c, finish: '2027-02-28' } : c)),
}

const gapOf = (id: string) => {
  const finish = paceForecast(targets, fixtureNow, id).finish
  return finish === null ? null : forecastGap(scheduleStatus(targets, fixtureNow, id), ymd(finish))
}
const day = (ymdDay: string) => fmtShort(parseLocal(`${ymdDay}T00:00`))

/**
 * Each forecast is measured against the course's target, which is named under it: the deadline of the certificates,
 * the planned finish of the LLM course. Python has neither, so its forecast is measured against its own plan.
 */
export const ForecastAgainstTheTarget: Story = {
  args: { plan: targets },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const rowOf = (id: string) => {
      const name = targets.calendars.find((c) => c.id === id)?.name ?? id
      const row = canvas.getByRole('rowheader', { name }).closest('tr')
      if (!row) throw new Error(`no row for ${id}`)
      return within(row)
    }
    const certs = gapOf('certs')
    const llm = gapOf('hfllm')
    const python = gapOf('pypy')
    if (certs === null || llm === null || python === null) throw new Error('every course has a forecast')
    await expect(rowOf('certs').getByText(asRead(m.target_deadline({ date: day('2026-12-30') })))).toBeVisible()
    await expect(
      rowOf('certs').getByText(
        asRead(
          certs < 0
            ? `▼ ${m.gap_late({ count: -certs })}`
            : `▲ ${m.gap_spare({ count: certs })} · ${m.forecast_by_plan()}`,
        ),
      ),
    ).toBeVisible()
    await expect(rowOf('hfllm').getByText(asRead(m.target_planned({ date: day('2027-02-28') })))).toBeVisible()
    await expect(
      rowOf('hfllm').getByText(
        asRead(
          llm < 0 ? `▼ ${m.gap_late({ count: -llm })}` : `▲ ${m.gap_spare({ count: llm })} · ${m.forecast_by_plan()}`,
        ),
      ),
    ).toBeVisible()
    // Without a target the forecast is measured against the course's own plan.
    const planVerdict =
      python < 0
        ? `▼ ${m.forecast_late({ count: -python })}`
        : python > 0
          ? `▲ ${m.forecast_early({ count: python })} · ${m.forecast_by_plan()}`
          : `✓ ${m.forecast_on_time()} · ${m.forecast_by_plan()}`
    await expect(rowOf('pypy').getByText(asRead(planVerdict))).toBeVisible()
    await expect(rowOf('pypy').queryByText(/дедлайн|плановому|deadline|planned finish/)).toBeNull()
  },
}

/** The certificates' deadline is the day after their forecast */
const justInTime: Plan = (() => {
  const finish = paceForecast(targets, fixtureNow, 'certs').finish
  const start = finish === null ? '' : `${ymd(finish + DAY)}T00:00`
  return {
    ...targets,
    events: targets.events.map((e) =>
      e.calendar === 'certs' && e.kind === 'milestone' ? { ...e, start, end: start } : e,
    ),
  }
})()

/** Finishing on the last day before a deadline is on time and says there is nothing to spare (SC-no-spare); with no chance to back it, it says it is the plan's (FO-on-time). */
export const OnTimeWithNoSpare: Story = {
  args: { plan: justInTime },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(`✓ ${m.gap_no_spare()} · ${m.forecast_by_plan()}`)).toBeVisible()
  },
}

const uneven = fixtureWorked([0.4, 1, 0.6, 1])
const atRisk: Plan = {
  ...uneven,
  events: uneven.events.map((e) =>
    e.calendar === 'certs' && e.kind === 'milestone' ? { ...e, start: '2026-12-25T00:00', end: '2026-12-25T23:59' } : e,
  ),
}

/**
 * A tick says the forecast's own goal is met: below 90 % the row leads with the chance and carries no tick, and the
 * estimate of the hours left is said as about (FO-on-time, FO-estimate).
 */
export const BelowTheGoalLeadsWithTheChance: Story = {
  args: { plan: atRisk, now: fixtureWorkedNow },
  play: async ({ canvasElement }) => {
    const percent = finishOdds(atRisk, fixtureWorkedNow).find((o) => o.calendar === 'certs')?.percent ?? null
    await expect(percent).not.toBeNull()
    await expect(percent ?? 100).toBeLessThan(90)
    await expect(canvasElement.textContent).toContain(m.forecast_chance({ percent: percent ?? 0 }))
    await expect(canvasElement.textContent).not.toContain('✓')
  },
}

/**
 * On a phone the table keeps **По плану** and **Прогноз** in view and never scrolls sideways: each course's pace and
 * what is left fold into a second line under its row, named, so nothing of the row is lost (PRG-forecast-phone).
 */
export const PhoneKeepsPlanAndForecast: Story = {
  args: { plan: targets, onReschedule: fn() },
  globals: { viewport: { value: 'phone375', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = canvas.getByRole('table')
    const scroller = table.parentElement
    if (!scroller) throw new Error('no box around the table')
    await waitFor(() => expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth))
    for (const name of [m.dash_forecast_plan(), m.dash_forecast_real()]) {
      const header = canvas.getByRole('columnheader', { name })
      await expect(header).toBeVisible()
      await expect(header.getBoundingClientRect().right, name).toBeLessThanOrEqual(window.innerWidth)
    }
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth)
    const certs = targets.calendars.find((c) => c.id === 'certs')?.name ?? ''
    const group = canvas.getByRole('rowheader', { name: certs }).closest('tbody')
    if (!group) throw new Error('no rows of the certificates')
    // The column's cell is still in the table, hidden: the folded line is the one on screen.
    const paces = within(group).getAllByText(asRead(fmtRatio(paceForecast(targets, fixtureNow, 'certs').pace)), {
      exact: false,
    })
    const pace = paces.find((cell) => cell.checkVisibility())
    if (!pace) throw new Error('the pace of the certificates is not on screen')
    await expect(pace.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)
    await expect(within(group).getByText(m.dash_forecast_left())).toBeVisible()
  },
}

/**
 * Times logged since 23 November, one full week behind 2 December: each week ahead gets all of its plan done, and the
 * line under the table says so with the count of full weeks so far (SC-forecast-week-named).
 */
export const TheWeekIsAllOfItsPlanUntilFourWeeks: Story = {
  args: { plan: logged(1) },
  play: async ({ canvasElement, args }) => {
    await expect(weekShare(args.plan, fixtureNow)).toEqual({ basis: 'budget', weeks: 1, share: 1 })
    const line = m.dash_forecast_week_budget({ count: 1, needed: MIN_WEEKS })
    await expect(within(canvasElement).getByText(asRead(line))).toBeVisible()
    await expect(canvasElement.querySelector('[data-week="worked"]')).toBeNull()
  },
}

/**
 * Four full weeks of the certificates, each asking 10 ч of the 12 ч budget, got six tenths of it done. Every forecast
 * takes a week ahead to get 60 % of its plan done: the card says so once, under the table, as a share and never as
 * hours, since 60 % of the budget, 7,2 ч, is not what those weeks worked (SC-forecast-week-named).
 */
export const TheWeekIsTheShareItsPlanGotDone: Story = {
  args: { plan: fixtureWorked(0.6), now: fixtureWorkedNow },
  play: async ({ canvasElement, args }) => {
    const week = weekShare(args.plan, fixtureWorkedNow)
    await expect(week).toEqual({ basis: 'worked', weeks: 4, share: 0.6 })
    const budget = args.plan.meta.weeklyBudgetHours
    const asked = workedWeeks(args.plan, fixtureWorkedNow, 183 * DAY).map((w) => w.asked)
    await expect(asked.every((hours) => hours < budget)).toBe(true)
    const canvas = within(canvasElement)
    const line = asRead(m.dash_forecast_week_worked({ share: fmtPercent(0.6), count: 4 }))
    await expect(canvas.getByText(line)).toBeVisible()
    await expect(canvas.getAllByText(asRead(fmtPercent(0.6)), { exact: false })).toHaveLength(1)
    await expect(canvasElement.querySelectorAll('[data-week]')).toHaveLength(1)
    await expect(asRead(canvasElement.textContent)).not.toContain(asRead(fmtHours(0.6 * budget)))
  },
}

/**
 * Times logged in the week of 23 November from its Tuesday, then nothing done for four full weeks: a week ahead gets
 * none of its plan done, so no course has a date. The card says why once, above the rows, with what to do next; each
 * row has a dash, and the deadline line stays, its verdict unknown (SC-forecast-no-date).
 */
export const NoDateWhenTheWeeksGotNothingDone: Story = {
  args: { plan: fixtureIdle, now: fixtureIdleNow },
  play: async ({ canvasElement, args }) => {
    await expect(weekShare(args.plan, fixtureIdleNow)).toEqual({ basis: 'worked', weeks: 4, share: 0 })
    const open = courseProgress(args.plan)
      .map((course) => course.calendar.id)
      .filter((id) => paceForecast(args.plan, fixtureIdleNow, id).basis !== null)
    await expect(open.length).toBeGreaterThan(0)
    const canvas = within(canvasElement)
    const reason = canvas.getByText(m.dash_forecast_no_date_share_card(), { exact: false })
    await expect(reason).toBeVisible()
    await expect(reason.textContent).toContain(m.dash_forecast_no_date_next())
    await expect(canvas.getAllByText(m.dash_forecast_no_date_share_card(), { exact: false })).toHaveLength(1)
    for (const id of open) {
      const row = courseRow(canvasElement, args.plan, id)
      const cells = row.getAllByRole('cell')
      await expect(cells.at(-1)?.textContent).toBe('—')
    }
    const target = countdown(args.plan, fixtureIdleNow)
    if (!target?.day) throw new Error('the fixture has a deadline')
    const name = args.plan.calendars.find((c) => c.id === target.calendar)?.name ?? ''
    const date = fmtDay(parseLocal(`${target.day}T00:00`))
    const line = m.dash_forecast_deadline({ name, date, verdict: m.gap_unknown() })
    await expect(canvas.getByText(asRead(line), { exact: false })).toBeVisible()
    await expect(finishRange(args.plan, fixtureIdleNow)).toMatchObject({ beyond: true })
  },
}

const unranged = fixtureWorked([1, 0, 0, 0])

/**
 * Of four worked weeks only the first got its plan done: the date is the mean's, a quarter of each week, but a future
 * that draws only the empty weeks never ends, so there is no range. The card says why once, above the rows, and each
 * row keeps its date without a range (SC-forecast-no-range).
 */
export const NoRangeSaysWhy: Story = {
  args: { plan: unranged, now: fixtureWorkedNow },
  play: async ({ canvasElement, args }) => {
    await expect(weekShare(args.plan, fixtureWorkedNow)).toEqual({ basis: 'worked', weeks: 4, share: 0.25 })
    const open = courseProgress(args.plan)
      .map((course) => course.calendar.id)
      .filter((id) => paceForecast(args.plan, fixtureWorkedNow, id).finish !== null)
    await expect(open.length).toBeGreaterThan(0)
    for (const id of open) {
      await expect(finishRange(args.plan, fixtureWorkedNow, { calendar: id })).toMatchObject({ beyond: true })
      const row = courseRow(canvasElement, args.plan, id)
      const { finish } = paceForecast(args.plan, fixtureWorkedNow, id)
      await expect(row.getByText(fmtShort(finish ?? 0))).toBeVisible()
      await expect(row.queryByText(m.dash_forecast_no_range_card())).toBeNull()
      await expect(row.queryByText(/50\s?%/)).toBeNull()
    }
    const reason = within(canvasElement).getByText(m.dash_forecast_no_range_card())
    await expect(reason).toBeVisible()
    await expect(canvasElement.querySelectorAll('[data-no-range]')).toHaveLength(1)
    await expect(reason.compareDocumentPosition(within(canvasElement).getByRole('table'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  },
}
