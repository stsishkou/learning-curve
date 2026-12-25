import { m } from '@lc/i18n/messages'
import { DAY, mondayOf } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { WeekOutcomes } from './WeekOutcomes'

const meta = {
  title: 'Dashboard/Widgets/WeekOutcomes',
  component: WeekOutcomes,
  args: { plan: fixturePlan, now: fixtureNow },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof WeekOutcomes>

export default meta
type Story = StoryObj<typeof meta>

/** The weeks up to the fixture's "now", none of them reviewed: their numbers are the plan's as it stands. */
export const Default: Story = {}

/** Where the host can open a week's review, the last whole week is one press away and the others are in the table. */
export const AWeekOpensItsReview: Story = {
  args: { onReview: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(await within(canvasElement).findByRole('button', { name: m.dash_review_last() }))
    await expect(args.onReview).toHaveBeenCalledWith(mondayOf(fixtureNow) - 7 * DAY)
  },
}
