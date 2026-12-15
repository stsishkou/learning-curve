import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { HOUR, parseLocal, studyTimeOf, toLocalString, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { studyHoursOffer } from '@lc/plan-domain/insights'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { SettingsDialog } from './SettingsDialog'

/** Hours as Testing Library reads the page, where a no-break space is a space */
const hoursRead = (hours: number) => fmtHours(hours).replaceAll('\u00a0', ' ')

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

/** A done session the stopwatch measured from `began` */
const measuredAt = (began: string, actual: number): PlanEvent => ({
  uid: `measured-${began}@learning-curve`,
  calendar: 'certs',
  title: `Measured ${began}`,
  start: began,
  end: toLocalString(parseLocal(began) + HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  done: true,
  measured: true,
  began,
  actual,
})
const STARTS: [string, number][] = [
  ['2026-11-16T09:40', 50],
  ['2026-11-17T10:30', 60],
  ['2026-11-18T11:05', 55],
  ['2026-11-19T12:10', 60],
  ['2026-11-20T13:00', 55],
  ['2026-11-16T15:10', 50],
  ['2026-11-17T16:00', 60],
  ['2026-11-18T16:40', 70],
  ['2026-11-19T23:05', 60],
  ['2026-11-21T00:20', 70],
  ['2026-11-18T01:00', 90],
  ['2026-11-17T20:00', 45],
]
const measuredPlan: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, studyTime: [1, 2, 3, 4, 5].map((day) => ({ day, from: '11:00', to: '14:00' })) },
  events: [...fixturePlan.events, ...STARTS.map(([began, actual]) => measuredAt(began, actual))],
}

/**
 * Where the measured sessions really started: the real hours, offered on the study days. The offer fills the editor,
 * says no session moves, what the week's study time becomes and that some of it is at night; Save stores them as one
 * change.
 */
export const RealHoursFillTheEditor: Story = {
  args: { plan: measuredPlan, now: fixtureNow },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    const hint = await body.findByRole('region', { name: m.study_hours_title() })
    await expect(
      within(hint).getByText(m.study_hours_real({ hours: '09:30–14:00, 15:00–18:00, 23:00–02:30' })),
    ).toBeInTheDocument()
    await expect(
      within(hint).getByText(m.study_hours_week({ before: hoursRead(15), after: hoursRead(55) }), { exact: false }),
    ).toBeInTheDocument()
    await expect(within(hint).getByText(m.study_hours_night(), { exact: false })).toBeInTheDocument()
    await userEvent.click(within(hint).getByRole('button', { name: m.study_hours_apply() }))
    await expect(within(hint).getByRole('status')).toHaveTextContent(m.study_hours_filled())
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const { proposal } = studyHoursOffer(measuredPlan, fixtureNow)
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'plan.studyTime', windows: proposal }])
  },
}

/** Below six measured sessions the hours are not shown yet, and the count says how far it is. */
export const TooFewMeasured: Story = {
  args: {
    plan: { ...measuredPlan, events: [...fixturePlan.events, ...STARTS.slice(0, 3).map(([b, a]) => measuredAt(b, a))] },
    now: fixtureNow,
  },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await expect(await body.findByText(m.study_hours_too_few({ count: 3, need: 6 }))).toBeInTheDocument()
    await expect(body.queryByRole('button', { name: m.study_hours_apply() })).toBeNull()
  },
}
