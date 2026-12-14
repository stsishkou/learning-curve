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

/**
 * Today's number sits in a filled ink circle, as in the month, so it is found at a glance: red is left to now, late
 * and missed.
 */
export const TodayIsInk: Story = {
  play: async ({ canvasElement }) => {
    const today = canvasElement.querySelector<HTMLElement>('[aria-current="date"]')
    const plain = [...canvasElement.querySelectorAll<HTMLElement>('button[aria-label]')].find(
      (b) => b !== today && b.className.includes('rounded-md') && !b.className.includes('text-muted'),
    )
    if (!today || !plain) throw new Error('no today or no plain day')
    const circle = [...today.querySelectorAll<HTMLElement>('*')].find(
      (el) => getComputedStyle(el).backgroundColor === getComputedStyle(plain).color,
    )
    if (!circle) throw new Error('today has no ink circle')
    await expect(circle).toHaveTextContent(today.textContent)
    await expect(getComputedStyle(circle).borderRadius).not.toBe('0px')
    await expect(getComputedStyle(circle).color).not.toBe(getComputedStyle(plain).color)
  },
}
