import { m } from '@lc/i18n/messages'
import { studyTimeOf, type Plan } from '@lc/plan-domain'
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

/**
 * A plan that keeps no study time shows a guess from where its sessions stand. Saving something else leaves it a
 * guess; ticking it makes it the person's, so that a re-balance moves sessions into it.
 */
export const SuggestedHoursBecomeMineByATick: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await body.findByText(m.settings_study_time_guess(), { exact: false })
    await userEvent.click(await body.findByRole('checkbox', { name: m.reschedule_save_study_time() }))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'plan.studyTime', windows: studyTimeOf(fixturePlan) }])
  },
}

const evenings: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, studyTime: [{ day: 1, from: '21:00', to: '24:00' }] },
}

/** Hours the plan keeps are the person's already: nothing is suggested, and Save without a change stores nothing. */
export const KeptHoursAreNotSuggested: Story = {
  args: { plan: evenings },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await body.findByLabelText(m.settings_budget())
    await expect(body.queryByText(m.settings_study_time_guess())).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onApply).not.toHaveBeenCalled()
    await expect(args.onClose).toHaveBeenCalled()
  },
}

/** Reminders are switched on where their lead is set, and nothing changes until Save. */
export const RemindersAreSwitchedOnHere: Story = {
  args: { reminder: { on: false, lead: 10, setLead: fn(), toggle: fn() } },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    const on = await body.findByLabelText(m.settings_reminders_on())
    await expect(on).not.toBeChecked()
    await userEvent.click(on)
    await expect(args.reminder?.toggle).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.reminder?.toggle).toHaveBeenCalledTimes(1)
  },
}

/** Each kind of time away has its two switches; changing one stores that kind, and the defaults again are no edit. */
export const TimeAwayKindsAreSwitched: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    const busy = m.day_kind_busy()
    await userEvent.click(await body.findByRole('checkbox', { name: m.settings_away_day_off({ kind: busy }) }))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'plan.away', kind: 'busy', switches: { dayOff: true, study: false } },
    ])
  },
}
