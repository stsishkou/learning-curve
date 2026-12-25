import { m } from '@lc/i18n/messages'
import { mondayOf, parseLocal } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'

import { PlanMap } from './PlanMap'

const meta = {
  title: 'Planner/Widgets/PlanMap',
  component: PlanMap,
  args: { plan: fixturePlan, hidden: new Set<string>(), now: fixtureNow, weekStart: fixtureWeek, onPickWeek: fn() },
  argTypes: { plan: { control: false }, hidden: { control: false } },
  decorators: [
    (Story) => (
      <div className="max-w-[360px] rounded-2xl border border-line bg-surface p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlanMap>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A hidden calendar leaves the map: its hours are not in the bars and its days lose their color. */
export const CertificatesHidden: Story = { args: { hidden: new Set(['certs']) } }

/**
 * A plan of more than a year in the side panel's width: every week keeps room for its days, and the week on screen
 * is scrolled into view, here one far from the start.
 */
export const AYearLongPlan: Story = {
  args: {
    plan: { ...fixturePlan, meta: { ...fixturePlan.meta, planEnd: '2027-12-31' } },
    weekStart: mondayOf(parseLocal('2027-09-08T12:00')),
  },
  decorators: [
    (Story) => (
      <div className="w-[248px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const strip = canvas.getByRole('group', { name: m.plan_map() })
    const weeks = within(strip).getAllByRole('button')
    await expect(weeks.length).toBeGreaterThan(52)
    const narrow = weeks.filter((week) => week.getBoundingClientRect().width < 8)
    await expect(narrow).toEqual([])
    const current = weeks.find((week) => week.getAttribute('aria-current') === 'true')
    if (!current) throw new Error('no week on screen')
    const view = strip.getBoundingClientRect()
    const at = current.getBoundingClientRect()
    await expect(at.left).toBeGreaterThanOrEqual(view.left)
    await expect(at.right).toBeLessThanOrEqual(view.right)
  },
}

/** Time away is a layer: a week of vacation is tinted in «Личное»'s colour, whichever calendars are hidden. */
export const DaysAwayAreTintedWhateverIsShown: Story = {
  args: {
    plan: {
      ...fixturePlan,
      meta: { ...fixturePlan.meta, days: [{ id: 'trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-20' }] },
    },
    hidden: new Set(fixturePlan.calendars.map((c) => c.id)),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-away]')).toHaveLength(7)
  },
}
