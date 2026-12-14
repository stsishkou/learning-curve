import { DAY } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWeek, itemAt } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { MiniMonth } from './MiniMonth'

const meta = {
  title: 'Planner/Widgets/MiniMonth',
  component: MiniMonth,
  args: {
    plan: fixturePlan,
    hidden: new Set<string>(),
    now: fixtureNow,
    shown: { start: fixtureWeek, days: 7 },
    onPickDay: fn(),
    onPickWeek: fn(),
  },
  argTypes: { plan: { control: false }, hidden: { control: false } },
  decorators: [(Story) => <div className="w-[248px]">{Story()}</div>],
} satisfies Meta<typeof MiniMonth>

export default meta
type Story = StoryObj<typeof meta>

/** The week on screen is marked; the first column is the ISO week number and opens that week. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(itemAt(canvas.getAllByRole('button', { name: /\d+$/ })))
    await expect(args.onPickWeek).toHaveBeenCalled()
  },
}

/** The day view marks its one day. */
export const OneDay: Story = { args: { shown: { start: fixtureWeek + 2 * DAY, days: 1 } } }

/** Today is bold ink, the colour of every other day of the month: red is left to now, late and missed. */
export const TodayIsInk: Story = {
  play: async ({ canvasElement }) => {
    const today = canvasElement.querySelector<HTMLElement>('[aria-current="date"]')
    const plain = [...canvasElement.querySelectorAll<HTMLElement>('button[aria-label]')].find(
      (b) => b !== today && b.className.includes('rounded-md') && !b.className.includes('text-muted'),
    )
    await expect(today).not.toBeNull()
    await expect(plain).toBeDefined()
    await expect(today && getComputedStyle(today).color).toBe(plain && getComputedStyle(plain).color)
  },
}
