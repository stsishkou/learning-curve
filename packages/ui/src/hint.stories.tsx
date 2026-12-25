import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { HelpToggle, Hint } from './hint'

const meta = {
  title: 'UI kit/Hint',
  component: Hint,
} satisfies Meta<typeof Hint>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Press the switch: a mark appears next to the heading, and a click on the mark opens its note. The switch is
 * shared by every page, so one press shows the marks everywhere.
 */
export const Default: Story = {
  args: { title: 'Weekly budget', text: 'Hours of study planned for the week.\nThe gym does not count.' },
  render: (args) => (
    <div className="flex items-center gap-3">
      <HelpToggle label="Explain this page" />
      <h2 className="flex items-center gap-2 text-[0.9375rem] font-semibold">
        Budget
        <Hint {...args} />
      </h2>
    </div>
  ),
}

/**
 * Stories run side by side in one browser and share its storage, so a switch pressed in one reaches the others. Each
 * story starts with its own help mode, off unless its `help` parameter turns it on: no mark shows here.
 */
export const EachStoryHasItsOwnHelpMode: Story = {
  tags: ['!autodocs'],
  args: { title: 'Weekly budget', text: 'Hours of study planned for the week.' },
  beforeEach: () => {
    localStorage.setItem('lc-help', '1')
    return () => localStorage.removeItem('lc-help')
  },
  play: async ({ canvasElement }) => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'lc-help', newValue: '1' }))
    await new Promise((resolve) => setTimeout(resolve, 50))
    await expect(within(canvasElement).queryByRole('button', { name: 'Weekly budget' })).toBeNull()
  },
}
