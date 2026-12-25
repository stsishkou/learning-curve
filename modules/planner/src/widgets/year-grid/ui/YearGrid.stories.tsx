import { fmtMonth } from '@lc/i18n/format'
import { occurrences, startOfMonth } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { YearGrid } from './YearGrid'

const from = startOfMonth(fixtureNow)
const items = (start: number) => occurrences(fixturePlan, start, startOfMonth(start, 12), new Set())

const meta = {
  title: 'Planner/Widgets/YearGrid',
  component: YearGrid,
  args: {
    plan: fixturePlan,
    from,
    items: items(from),
    now: fixtureNow,
    onPickDay: fn(),
    onPickMonth: fn(),
  },
  argTypes: { plan: { control: false }, items: { control: false } },
} satisfies Meta<typeof YearGrid>

export default meta
type Story = StoryObj<typeof meta>

/** Twelve months from the plan's current month: the shaded days are study days, deeper for more hours; a dot is an all-day event. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const days = within(canvasElement).getAllByRole('button', { name: /: / })
    await userEvent.click(itemAt(days))
    await expect(args.onPickDay).toHaveBeenCalled()
  },
}

/** The window runs over the new year: its first month and January name their year, the others only the month. */
export const OverTheNewYear: Story = {
  play: async ({ canvasElement, args }) => {
    const headings = within(canvasElement)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent)
    await expect(headings).toHaveLength(12)
    await expect(headings[0]).toBe(fmtMonth(args.from))
    const january = startOfMonth(args.from, 12 - new Date(args.from).getUTCMonth())
    await expect(headings).toContain(fmtMonth(january))
  },
}

/** The twelve months after, where three courses overlap in the winter. */
export const Later: Story = { args: { from: startOfMonth(from, 12), items: items(startOfMonth(from, 12)) } }

/** Time away is a layer: a vacation is tinted in «Личное»'s colour and named in each day's tip. */
export const DaysAwayAreTintedWhateverIsShown: Story = {
  args: {
    plan: {
      ...fixturePlan,
      meta: {
        ...fixturePlan.meta,
        days: [{ id: 'trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-16', name: 'Горы' }],
      },
    },
    items: [],
  },
  play: async ({ canvasElement }) => {
    const tinted = [...canvasElement.querySelectorAll<HTMLElement>('[data-away]')].map((day) => day.dataset.day)
    await expect(tinted).toEqual(['2026-12-14', '2026-12-15', '2026-12-16'])
    await expect(canvasElement.querySelector('[data-day="2026-12-15"]')?.getAttribute('data-tip')).toContain('Горы')
  },
}
