import { DAY, mondayOf, occurrences, parseLocal, type Plan } from '@lc/plan-domain'
import { fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { BudgetPanel } from './BudgetPanel'

const week = (monday: number) => occurrences(fixturePlan, monday, monday + 7 * DAY, new Set())

const meta = {
  title: 'Planner/Widgets/BudgetPanel',
  component: BudgetPanel,
  args: { plan: fixturePlan, weekItems: week(fixtureWeek) },
  argTypes: { plan: { control: false }, weekItems: { control: false } },
  decorators: [
    (Story) => (
      <div className="max-w-[360px] rounded-2xl border border-line bg-surface p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BudgetPanel>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A week in January where three courses run side by side: one row per calendar. */
export const ThreeCourses: Story = { args: { weekItems: week(mondayOf(parseLocal('2027-01-11'))) } }

export const EmptyWeek: Story = { args: { weekItems: [] } }

const longName: Plan = {
  ...fixturePlan,
  calendars: fixturePlan.calendars.map((c) =>
    c.id === 'certs' ? { ...c, name: 'Certified Partner Specialist: Gemini Agent Development and Deployment' } : c,
  ),
}

/** In a narrow side column a long course name wraps; its hours stay whole, the number with its unit. */
export const HoursDoNotWrap: Story = {
  args: { plan: longName },
  decorators: [
    (Story) => (
      <div style={{ width: 246 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const hours = [...canvasElement.querySelectorAll('li em')]
    await expect(hours.length).toBeGreaterThan(0)
    for (const em of hours) {
      // The boxes of the text itself: the element is as tall as its row whatever its text does.
      const text = document.createRange()
      text.selectNodeContents(em)
      await expect(text.getClientRects()).toHaveLength(1)
    }
  },
}
