import { fmtHours } from '@lc/i18n/format'
import { countsToBudget, DAY, durationHours, occurrences } from '@lc/plan-domain'
import { fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { BudgetLine } from './BudgetLine'

const week = occurrences(fixturePlan, fixtureWeek, fixtureWeek + 7 * DAY, new Set())
const doneHours = week.filter((o) => countsToBudget(o) && o.done).reduce((sum, o) => sum + durationHours(o), 0)

const meta = {
  title: 'Planner/Widgets/BudgetLine',
  component: BudgetLine,
  args: { plan: fixturePlan, weekItems: week, week: fixtureWeek },
  argTypes: { plan: { control: false }, weekItems: { control: false } },
} satisfies Meta<typeof BudgetLine>

export default meta
type Story = StoryObj<typeof meta>

/** The week of the fixture, partly done: the green part of the bar is what is done, the grey what is planned. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(doneHours).toBeGreaterThan(0)
    await expect(within(canvasElement).getByText(/done|сделано/)).toBeInTheDocument()
  },
}

export const EmptyWeek: Story = { args: { weekItems: [] } }

const plannedHours = week.filter(countsToBudget).reduce((sum, o) => sum + durationHours(o), 0)

/** The numbers read done, then planned of the budget: the same planned-of-budget the Insights card shows. */
export const DoneThenPlannedOfBudget: Story = {
  play: async ({ canvasElement }) => {
    const numbers = [...canvasElement.querySelectorAll('p > span[aria-hidden]')].at(-1)
    await expect(numbers?.textContent).toBe(
      `${fmtHours(doneHours)} ✓ · ${fmtHours(plannedHours)} / ${fmtHours(fixturePlan.meta.weeklyBudgetHours)}`,
    )
  },
}
