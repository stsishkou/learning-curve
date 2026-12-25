import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { planStats } from '@lc/plan-domain/insights'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'

import { WeeklyLoad } from './WeeklyLoad'

const stats = planStats(fixturePlan, fixtureNow)

const meta = {
  title: 'Dashboard/Widgets/WeeklyLoad',
  component: WeeklyLoad,
  args: { plan: fixturePlan, stats, now: fixtureNow },
  argTypes: { plan: { control: false }, stats: { control: false } },
} satisfies Meta<typeof WeeklyLoad>

export default meta
type Story = StoryObj<typeof meta>

/** The line is each week's capacity and says so, with the standing budget as the usual (WF-line). */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    // The chart is drawn once its width is measured.
    await waitFor(() =>
      expect(canvasElement.querySelector('svg')?.textContent).toContain(
        m.dash_budget({ hours: fmtHours(args.plan.meta.weeklyBudgetHours) }),
      ),
    )
  },
}
