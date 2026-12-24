import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, mondayOf, occurrences, parseLocal, ymd, type Plan } from '@lc/plan-domain'
import { fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within as inside } from 'storybook/test'

import { BudgetPanel } from './BudgetPanel'

const week = (monday: number) => occurrences(fixturePlan, monday, monday + 7 * DAY, new Set())

const meta = {
  title: 'Planner/Widgets/BudgetPanel',
  component: BudgetPanel,
  args: { plan: fixturePlan, weekItems: week(fixtureWeek) },
  argTypes: { plan: { control: false }, weekItems: { control: false } },
  decorators: [
    (Story) => (
      <div className="max-w-[360px] rounded-2xl border border-line bg-surface p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BudgetPanel>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A week in January where three courses run side by side: one row per calendar. */
export const ThreeCourses: Story = { args: { weekItems: week(mondayOf(parseLocal('2027-01-11'))) } }

export const EmptyWeek: Story = { args: { weekItems: [] } }

/** Two weekdays off leave three fifths of the budget, and the panel says why the number is smaller. */
export const DaysOffLowerTheBudget: Story = {
  args: {
    week: fixtureWeek,
    plan: {
      ...fixturePlan,
      meta: {
        ...fixturePlan.meta,
        weeklyBudgetHours: 10,
        holidays: [ymd(fixtureWeek + DAY), ymd(fixtureWeek + 2 * DAY)],
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('small')?.textContent).toContain(fmtHours(6))
    await expect(canvasElement.querySelector('[data-budget-lowered]')?.textContent).toContain(fmtHours(10))
    await expect(canvasElement.querySelector('[data-budget-lowered]')?.textContent).toContain(
      fmtShort(fixtureWeek + DAY),
    )
  },
}

/** A week the person lowered says so beside its hours and shows its way back; lowering another asks before it stores. */
export const ALoweredWeekSaysSo: Story = {
  args: {
    week: fixtureWeek,
    onCapacity: fn(async () => {}),
    now: fixtureWeek,
    plan: {
      ...fixturePlan,
      meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, weekCapacity: { [ymd(fixtureWeek)]: { share: 0.5 } } },
    },
  },
  play: async ({ canvasElement, args }) => {
    await expect(canvasElement.querySelector('small')?.textContent).toContain(fmtHours(6))
    await expect(canvasElement.querySelector('[data-budget-lowered]')?.textContent).toContain('50')
    const panel = inside(canvasElement)
    await userEvent.click(panel.getByRole('button', { name: m.week_cap_clear() }))
    await expect(args.onCapacity).toHaveBeenCalledWith([
      { type: 'week.capacity', week: ymd(fixtureWeek), capacity: null },
    ])
  },
}

/** The colour that `var(<name>)` computes to here, to compare a part of the bar with. */
const tokenColor = (root: HTMLElement, name: string) => {
  const probe = document.createElement('i')
  probe.style.background = `var(${name})`
  root.append(probe)
  const color = getComputedStyle(probe).backgroundColor
  probe.remove()
  return color
}
const barParts = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[role="img"] > i')]

/** Within the budget the bar is one calm part, whatever the courses' colours: a full week is not an alarm. */
export const WithinBudget: Story = {
  play: async ({ canvasElement }) => {
    const parts = barParts(canvasElement)
    await expect(parts).toHaveLength(1)
    const [within] = parts
    await expect(within && getComputedStyle(within).backgroundColor).toBe(tokenColor(canvasElement, '--muted'))
  },
}

/** Over the budget, only the hours past it are drawn in the colour of a warning, after the budget's share. */
export const OverBudget: Story = {
  args: { plan: { ...fixturePlan, meta: { ...fixturePlan.meta, weeklyBudgetHours: 2 } } },
  play: async ({ canvasElement }) => {
    const parts = barParts(canvasElement)
    await expect(parts).toHaveLength(2)
    await expect(canvasElement.querySelector('p[data-red="late"]')?.textContent).toContain(fmtHours(2))
    const [within, over] = parts
    if (!within || !over) throw new Error('the bar has no parts')
    await expect(getComputedStyle(within).backgroundColor).toBe(tokenColor(canvasElement, '--muted'))
    await expect(getComputedStyle(over).backgroundColor).toBe(tokenColor(canvasElement, '--today'))
  },
}

const longName: Plan = {
  ...fixturePlan,
  calendars: fixturePlan.calendars.map((c) =>
    c.id === 'certs' ? { ...c, name: 'Certified Partner Specialist: Gemini Agent Development and Deployment' } : c,
  ),
}

/** In a narrow side column a long course name wraps; its hours stay whole, the number with its unit. */
export const HoursDoNotWrap: Story = {
  args: { plan: longName },
  decorators: [
    (Story) => (
      <div style={{ width: 246 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const hours = [...canvasElement.querySelectorAll('li em')]
    await expect(hours.length).toBeGreaterThan(0)
    for (const em of hours) {
      // The boxes of the text itself: the element is as tall as its row whatever its text does.
      const text = document.createRange()
      text.selectNodeContents(em)
      await expect(text.getClientRects()).toHaveLength(1)
    }
  },
}
