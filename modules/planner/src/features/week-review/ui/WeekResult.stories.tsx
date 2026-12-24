import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, isSession, mondayOf, parseLocal, weekFigures, weekReview, type Plan } from '@lc/plan-domain'
import { fixtureBase, fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { weekBar } from '@lc/plan-domain/insights'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { WeekResult } from './WeekResult'

const monday = mondayOf(fixtureNow) - 7 * DAY

const meta = {
  title: 'Planner/Features/WeekResult',
  component: WeekResult,
  args: { plan: fixturePlan, monday, now: fixtureNow, onReview: fn(), onSeen: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof WeekResult>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Last week as a result: the hours done of those planned and the module goals met. Итоги is an option, and closing
 * the line means seen.
 */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const { goals } = weekReview(fixturePlan, monday, fixtureNow)
    const { done, planned } = weekFigures(fixturePlan, monday)
    const met = goals.filter((goal) => goal.done === goal.sessions).length
    await expect(
      canvas.getByText(
        asRead(
          m.week_result({
            dates: `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`,
            done: fmtHours(done),
            planned: fmtHours(planned),
          }),
        ),
        { exact: false },
      ),
    ).toBeInTheDocument()
    if (goals.length) {
      await expect(
        canvas.getByText(m.week_result_goals({ met, total: goals.length }), { exact: false }),
      ).toBeInTheDocument()
    }
    await userEvent.click(canvas.getByRole('button', { name: m.week_result_review() }))
    await expect(args.onReview).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: m.week_result_seen() }))
    await expect(args.onSeen).toHaveBeenCalledOnce()
  },
}

/** The generated plan with the sessions that end by `until` done, except those that start in a gap `[from, to)` */
function doneUntil(until: string, gap?: [string, string]): Plan {
  const end = parseLocal(until)
  const inGap = (start: number) => gap !== undefined && start >= parseLocal(gap[0]) && start < parseLocal(gap[1])
  return {
    ...fixtureBase,
    events: fixtureBase.events.map((e) =>
      isSession(e) && parseLocal(e.end) <= end && !inGap(parseLocal(e.start)) ? { ...e, done: true } : e,
    ),
  }
}

// Wednesday 16 Dec, before its first session: last week is 7–13 Dec.
const WED = parseLocal('2026-12-16T09:00')
const LAST = mondayOf(WED) - 7 * DAY

/** Three weeks in a row met their half: the line names the run (REW-week-line). */
export const InTheStreak: Story = {
  args: { plan: doneUntil('2026-12-16T09:00'), monday: LAST, now: WED },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(asRead(m.week_result_streak({ weeks: m.dash_weeks({ count: 3 }) })), {
        exact: false,
      }),
    ).toBeVisible()
  },
}

/** Last week fell short and the spare week kept the run: the line says so, and the run (REW-week-line). */
export const KeptByTheSpare: Story = {
  args: { plan: doneUntil('2026-12-16T09:00', ['2026-12-07T00:00', '2026-12-14T00:00']), monday: LAST, now: WED },
  play: async ({ args, canvasElement }) => {
    const bar = fmtHours(weekBar(args.plan, LAST).bar)
    await expect(
      within(canvasElement).getByText(asRead(m.week_result_spare({ weeks: m.dash_weeks({ count: 2 }), bar })), {
        exact: false,
      }),
    ).toBeVisible()
  },
}

/** The week that ended the run adds nothing to the line: no word of the break (REW-no-shame). */
export const AfterTheRunEnded: Story = {
  args: { plan: doneUntil('2026-12-16T09:00', ['2026-11-30T00:00', '2026-12-14T00:00']), monday: LAST, now: WED },
  play: async ({ canvasElement }) => {
    const text = canvasElement.textContent
    await expect(text).not.toContain(m.week_result_streak({ weeks: '' }).trim())
    await expect(text).not.toContain(m.streak_legend_spare())
  },
}
