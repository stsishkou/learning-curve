import { m } from '@lc/i18n/messages'
import { DAY, mondayOf, nowMinsk, ymd } from '@lc/plan-domain'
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
    browser: <p className="text-[0.84375rem]">…</p>,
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

/** Quiet mode and the streak are two ticks of Progress: each is saved as the change that sets it (PRG-quiet). */
export const ProgressSwitchesAreSaved: Story = {
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement)
    await userEvent.click(await page.findByRole('checkbox', { name: m.settings_quiet() }))
    await userEvent.click(page.getByRole('checkbox', { name: m.settings_streak_shown() }))
    await userEvent.click(page.getByRole('button', { name: m.save() }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith([
        { type: 'plan.quiet', on: true },
        { type: 'plan.streak', shown: false },
      ]),
    )
  },
}

/**
 * A week at a fraction is set in Settings and cleared there (CAP-week-settings): a lowered week from this one on is
 * listed with its way back, and any coming week can be lowered to a share, with what it holds shown first.
 */
export const AWeekAtAFractionIsSetAndCleared: Story = {
  args: {
    plan: {
      ...fixturePlan,
      meta: { ...fixturePlan.meta, weekCapacity: { [ymd(mondayOf(nowMinsk()) + 7 * DAY)]: { share: 0.5 } } },
    },
  },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement)
    const section = within(await page.findByRole('region', { name: m.week_cap_settings() }))
    await userEvent.click(await section.findByRole('button', { name: m.week_cap_clear() }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenLastCalledWith([
        { type: 'week.capacity', week: ymd(mondayOf(nowMinsk()) + 7 * DAY), capacity: null },
      ]),
    )
    await userEvent.click(section.getByRole('button', { name: m.week_cap_share({ percent: 50 }) }))
    await userEvent.click(await section.findByRole('button', { name: m.week_cap_set() }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenLastCalledWith(
        expect.arrayContaining([{ type: 'week.capacity', week: ymd(mondayOf(nowMinsk())), capacity: { share: 0.5 } }]),
      ),
    )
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

/** The host's control for reminders with the app closed sits under the reminder choices and is told the usual lead. */
export const DeviceRemindersSitBesideTheLead: Story = {
  args: { push: (lead: number) => <p data-testid="push-slot">{`lead ${lead}`}</p> },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const slot = await page.findByTestId('push-slot')
    await expect(slot).toHaveTextContent('lead 10')
    const hint = page.getByText(m.settings_reminder_hint())
    await expect(hint.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  },
}
