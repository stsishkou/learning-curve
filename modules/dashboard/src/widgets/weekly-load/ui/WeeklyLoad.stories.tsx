import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { planStats } from '@lc/plan-domain/insights'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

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

/** The keys walk the weeks as the pointer does, from the running one on; Esc puts the readout away. */
export const ReadWithTheArrows: Story = {
  play: async ({ canvasElement }) => {
    const chart = await within(canvasElement).findByRole('img', { name: m.dash_weekly() })
    const tip = () => canvasElement.querySelector('[data-chart-tip]')?.textContent
    chart.focus()
    await waitFor(() => expect(tip()).toContain(m.dash_done()))
    const running = tip()
    await userEvent.keyboard('{ArrowRight}')
    await expect(tip()).not.toBe(running)
    await userEvent.keyboard('{ArrowLeft}')
    await expect(tip()).toBe(running)
    await userEvent.keyboard('{Escape}')
    await expect(tip()).toBeUndefined()
  },
}

/** The split of every week by course is in a table under the chart, in the chart's own numbers. */
export const SplitAsATable: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByText(m.dash_weekly_table()))
    const table = within(canvasElement).getByRole('table')
    const [week] = args.stats.weeks
    const [course, hours] = Object.entries(week?.byCalendar ?? {}).at(0) ?? []
    const name = args.plan.calendars.find((c) => c.id === course)?.name ?? ''
    await expect(within(table).getByRole('columnheader', { name })).toBeVisible()
    await expect(within(table).getAllByRole('row').at(1)).toHaveTextContent(asRead(fmtHours(hours ?? 0)))
  },
}
