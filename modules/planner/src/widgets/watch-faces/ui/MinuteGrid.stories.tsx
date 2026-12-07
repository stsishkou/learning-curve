import { fixturePlan } from '@lc/plan-domain/fixtures'
import { calendarColor } from '@lc/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { MinuteGrid } from './MinuteGrid'

const meta = {
  title: 'Planner/Widgets/MinuteGrid',
  component: MinuteGrid,
  args: { run: 35.5, planned: 60 },
  decorators: [
    (Story) => (
      <div style={calendarColor(fixturePlan.calendars[0]?.color)}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MinuteGrid>

export default meta
type Story = StoryObj<typeof meta>

const count = (root: HTMLElement, kind: string) => root.querySelectorAll(`[data-minute="${kind}"]`).length

/** One square a minute: thirty-five worked, the thirty-sixth under way, the rest of the hour ahead. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(count(canvasElement, 'done')).toBe(35)
    await expect(count(canvasElement, 'now')).toBe(1)
    await expect(count(canvasElement, 'left')).toBe(24)
  },
}

/** The minutes of the session's earlier sittings come first, paler; past an hour the rows are thirty long. */
export const AfterAnEarlierSitting: Story = {
  args: { before: 25, run: 10, planned: 60 },
  play: async ({ canvasElement }) => {
    await expect(count(canvasElement, 'before')).toBe(25)
    await expect(count(canvasElement, 'done')).toBe(10)
    const grid = canvasElement.querySelector('[aria-hidden]')
    await expect(grid ? getComputedStyle(grid).gridTemplateColumns.split(' ') : []).toHaveLength(30)
  },
}

/** The next break is marked on the last minute before it, and stays marked once that minute is worked. */
export const TheNextBreakIsMarked: Story = {
  args: { run: 25, planned: 60, breakAt: 25 },
  play: async ({ canvasElement }) => {
    const marked = [...canvasElement.querySelectorAll('[data-minute]')].findIndex((el) => el.hasAttribute('data-break'))
    await expect(marked).toBe(24)
  },
}

/** Minutes over the plan are added in red. */
export const OverThePlan: Story = {
  args: { run: 72, planned: 60 },
  play: async ({ canvasElement }) => {
    await expect(count(canvasElement, 'done')).toBe(60)
    await expect(count(canvasElement, 'over')).toBe(12)
  },
}

/** A long overrun stops at an hour of red squares: the page says the rest in words. */
export const ALongOverrunIsCapped: Story = {
  args: { run: 400, planned: 60 },
  play: async ({ canvasElement }) => {
    await expect(count(canvasElement, 'over')).toBe(60)
  },
}

/** In a narrow box the squares shrink rather than push it wider. */
export const Narrow: Story = {
  args: { before: 25, run: 10, planned: 90 },
  decorators: [
    (Story) => (
      <div style={{ width: 240 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const grid = canvasElement.querySelector('[aria-hidden]')
    await expect(grid?.scrollWidth).toBeLessThanOrEqual(240)
  },
}
