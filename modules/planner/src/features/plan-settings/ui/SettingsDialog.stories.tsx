import { m } from '@lc/i18n/messages'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { SettingsDialog } from './SettingsDialog'

const meta = {
  title: 'Planner/Features/SettingsDialog',
  component: SettingsDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 520 } } },
  args: { plan: fixturePlan, open: true, onApply: fn(async () => {}), onClose: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof SettingsDialog>

export default meta
type Story = StoryObj<typeof meta>

// The key goes through the browser: Testing Library's own Enter looks for a submit button inside the form only, and
// would miss the one in the button row that `form` ties to it.
async function pressEnter() {
  const { userEvent: browser } = await import('vitest/browser')
  await browser.keyboard('{Enter}')
}

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)

/** The dialog opens in its first field, and Enter there saves although Save sits in the button row, outside the form. */
export const EnterSaves: Story = {
  // Only the test runner can press a real Enter: `vitest/browser` does not exist in the Storybook UI.
  tags: ['!dev'],
  play: async ({ args, canvasElement }) => {
    const budget = await bodyOf(canvasElement).findByLabelText(m.settings_budget())
    await expect(budget).toHaveFocus()
    await userEvent.clear(budget)
    await userEvent.type(budget, '10')
    await pressEnter()
    await expect(args.onApply).toHaveBeenCalledTimes(1)
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'plan.budget', hours: 10 }])
    await expect(args.onClose).toHaveBeenCalled()
  },
}
