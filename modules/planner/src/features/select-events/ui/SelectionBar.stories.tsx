import { m } from '@lc/i18n/messages'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { SelectionBar } from './SelectionBar'

const meta = {
  title: 'Planner/Features/SelectionBar',
  component: SelectionBar,
  args: { count: 3, onShift: fn(), onClear: fn() },
} satisfies Meta<typeof SelectionBar>

export default meta
type Story = StoryObj<typeof meta>

/** The count reads in the active locale; a button moves the group, the cross lets it go. */
export const ThreeSelected: Story = {
  play: async ({ canvasElement, args }) => {
    const bar = within(canvasElement)
    await expect(bar.getByText(m.list_selected({ count: 3 }))).toBeVisible()
    await userEvent.click(bar.getByRole('button', { name: m.bulk_day_forward() }))
    await expect(args.onShift).toHaveBeenCalledWith(1)
    await userEvent.click(bar.getByRole('button', { name: m.bulk_clear() }))
    await expect(args.onClear).toHaveBeenCalled()
  },
}
