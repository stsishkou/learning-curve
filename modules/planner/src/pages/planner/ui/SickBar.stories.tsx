import { m } from '@lc/i18n/messages'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { SickBar } from './SickBar'

const meta = {
  title: 'Planner/Page/SickBar',
  component: SickBar,
  args: { name: 'Flu', busy: false, error: null, onStill: fn(), onBack: fn() },
} satisfies Meta<typeof SickBar>

export default meta
type Story = StoryObj<typeof meta>

/** The day after a sick leave: one press says it goes on, the other that it is over. */
export const AsksWhetherItGoesOn: Story = {
  play: async ({ args, canvasElement }) => {
    const bar = within(canvasElement)
    await expect(bar.getByRole('status')).toHaveTextContent(m.sick_bar({ name: 'Flu' }))
    await userEvent.click(bar.getByRole('button', { name: m.sick_bar_still() }))
    await expect(args.onStill).toHaveBeenCalledOnce()
    await userEvent.click(bar.getByRole('button', { name: m.sick_bar_back() }))
    await expect(args.onBack).toHaveBeenCalledOnce()
  },
}

/**
 * A question among others on the attention row: both answers are plain buttons, none filled, so it is not the loudest
 * control on the page.
 */
export const NeitherAnswerIsFilled: Story = {
  play: async ({ canvasElement }) => {
    for (const button of within(canvasElement).getAllByRole('button'))
      await expect(button.className).not.toContain('bg-ink')
  },
}

export const CouldNotBeStored: Story = { args: { error: 'The plan is read-only on this host' } }
