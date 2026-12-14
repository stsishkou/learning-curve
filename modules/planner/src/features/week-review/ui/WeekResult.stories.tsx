import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, mondayOf, weekReview } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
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
    const { done, planned, goals } = weekReview(fixturePlan, monday, fixtureNow)
    const met = goals.filter((goal) => goal.done === goal.sessions).length
    await expect(
      canvas.getByText(
        m.week_result({
          dates: `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`,
          done: fmtHours(done),
          planned: fmtHours(planned),
        }),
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
