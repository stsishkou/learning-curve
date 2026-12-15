import type { OtherCalendar } from '@lc/plan-domain/sync'
import { contrast, paintedRgb } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'

import { OtherCalendarRows } from './OtherCalendarRows'

const LIGHT = '#fbe983'
const calendar = (key: string, name: string): OtherCalendar => ({
  key,
  connection: 'google',
  provider: 'google',
  account: 'me@example.com',
  name,
  color: LIGHT,
})

const meta = {
  title: 'Planner/Features/OtherCalendarRows',
  component: OtherCalendarRows,
  args: {
    calendars: [calendar('google/on', 'Banana'), calendar('google/off', 'Lemon')],
    hidden: new Set(['google/off']),
    onToggle: fn(),
  },
  render: (args) => (
    <div className="w-80 bg-surface p-3">
      <OtherCalendarRows {...args} />
    </div>
  ),
} satisfies Meta<typeof OtherCalendarRows>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Another app's calendar may come in a colour as light as Google's banana. Its box takes the colour the theme derives
 * from it, as a course's does, so the filled box, its tick in the surface's colour and the empty ring all keep 3:1 on
 * the surface, in both themes.
 */
export const ALightColourStaysInSight: Story = {
  play: async ({ canvasElement }) => {
    const surface = canvasElement.querySelector('.bg-surface')
    if (!surface) throw new Error('no surface')
    const page = paintedRgb(getComputedStyle(surface).backgroundColor)
    const on = within(canvasElement).getByRole('checkbox', { name: /Banana/ })
    const off = within(canvasElement).getByRole('checkbox', { name: /Lemon/ })
    await expect(on).toBeChecked()
    await expect(contrast(paintedRgb(getComputedStyle(on).backgroundColor), page)).toBeGreaterThanOrEqual(3)
    await expect(contrast(paintedRgb(getComputedStyle(off).borderTopColor), page)).toBeGreaterThanOrEqual(3)
  },
}
