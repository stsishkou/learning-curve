import { m } from '@lc/i18n/messages'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { SettingsPage } from './SettingsPage'

const meta = {
  title: 'Planner/Page/SettingsPage',
  component: SettingsPage,
  parameters: { layout: 'fullscreen' },
  args: {
    plan: fixturePlan,
    onApply: fn(async () => {}),
    browser: <p className="text-[13.5px]">…</p>,
    apps: [],
    onApp: fn(),
    onAdd: fn(),
    onReview: fn(),
    onIntegrations: fn(),
    onPlanFile: fn(),
  },
} satisfies Meta<typeof SettingsPage>
export default meta
type Story = StoryObj<ComponentProps<typeof SettingsPage>>

/** The plan's limits wait for Save, which stays on the page and says it is done. */
export const LimitsAreSavedInPlace: Story = {
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement)
    const budget = await page.findByRole('spinbutton', { name: m.settings_budget() })
    await userEvent.clear(budget)
    await userEvent.type(budget, '9')
    await expect(args.onApply).not.toHaveBeenCalled()
    await userEvent.click(page.getByRole('button', { name: m.save() }))
    await waitFor(() => expect(args.onApply).toHaveBeenCalledWith([{ type: 'plan.budget', hours: 9 }]))
    await waitFor(() => expect(page.getByRole('status')).toHaveTextContent(m.settings_saved()))
  },
}

/** Where the plan is read-only its limits cannot be set, and the page says why. */
export const ReadOnly: Story = {
  args: { onApply: undefined },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(await page.findByText(m.settings_read_only())).toBeVisible()
    await expect(page.queryByRole('spinbutton', { name: m.settings_budget() })).toBeNull()
  },
}
