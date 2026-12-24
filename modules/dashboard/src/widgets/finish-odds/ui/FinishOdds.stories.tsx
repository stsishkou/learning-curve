import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWorked, fixtureWorkedNow } from '@lc/plan-domain/fixtures'
import { MIN_WEEKS, finishOdds } from '@lc/plan-domain/insights'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { QuietProvider } from '../../../shared/lib'
import { FinishOdds } from './FinishOdds'

/** The certificates' four weeks worked unevenly, with their deadline on Friday 25 December: they cannot all be sure of it. */
const worked = fixtureWorked([0.4, 1, 0.6, 1])
const atRisk: Plan = {
  ...worked,
  events: worked.events.map((e) =>
    e.calendar === 'certs' && e.kind === 'milestone' ? { ...e, start: '2026-12-25T00:00', end: '2026-12-25T23:59' } : e,
  ),
}

const meta = {
  title: 'Dashboard/Widgets/FinishOdds',
  component: FinishOdds,
  args: { plan: fixturePlan, now: fixtureNow },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof FinishOdds>

export default meta
type Story = StoryObj<typeof meta>

/** Fewer than four full weeks counted: the card says so, with the count, and shows no percent (FO-thin). */
export const ThinHistoryShowsNoPercent: Story = {
  play: async ({ canvasElement }) => {
    const card = within(canvasElement)
    await expect(card.getByRole('heading', { level: 3, name: m.dash_odds_title() })).toBeVisible()
    const weeks = finishOdds(fixturePlan, fixtureNow).at(0)?.weeks ?? 0
    await expect(canvasElement.querySelector('[data-odds-thin]')?.textContent).toBe(
      m.dash_odds_thin({ weeks, needed: MIN_WEEKS }),
    )
    await expect(canvasElement.textContent).not.toContain('%')
  },
}

/**
 * From four weeks, a course below 90 % is named with its chance in whole percent and range, and the one cheapest change
 * with a button that opens the flow that makes it; nothing is applied (FO-advice-only).
 */
export const AtRiskNamesTheCheapestChange: Story = {
  args: { plan: atRisk, now: fixtureWorkedNow, onReschedule: fn(), onCourses: fn() },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement)
    const odds = finishOdds(atRisk, fixtureWorkedNow).find((o) => o.calendar === 'certs')
    await expect(odds?.percent).not.toBeNull()
    await expect(odds?.percent ?? 100).toBeLessThan(90)
    await expect((odds?.percent ?? 1) % 5).toBe(0)
    await expect(canvasElement.querySelector('[data-odds-course="certs"]')?.textContent).toContain(`${odds?.percent}`)
    await expect(canvasElement.querySelector('[data-odds-advice]')).not.toBeNull()
    const kind = odds?.advice?.lever.kind
    if (kind === 'hours') {
      await userEvent.click(card.getByRole('button', { name: m.reschedule_course({ name: 'Gemini Certs' }) }))
      await expect(args.onReschedule).toHaveBeenCalledWith('certs')
    } else {
      await userEvent.click(card.getByRole('button', { name: m.dash_odds_open_courses() }))
      await expect(args.onCourses).toHaveBeenCalledWith(expect.stringMatching(/^(deadline|aside):/))
    }
  },
}

/** Quiet mode draws no card: a chance of missing a date is the kind of number it leaves out (FO-quiet). */
export const QuietDrawsNothing: Story = {
  args: { plan: atRisk, now: fixtureWorkedNow },
  decorators: [
    (Story) => (
      <QuietProvider value>
        <Story />
      </QuietProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('heading', { name: m.dash_odds_title() })).toBeNull()
  },
}
