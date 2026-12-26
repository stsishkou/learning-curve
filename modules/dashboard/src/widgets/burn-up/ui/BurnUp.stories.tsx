import { fmtPercent } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { planStats } from '@lc/plan-domain/insights'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { BurnUp } from './BurnUp'

const stats = planStats(fixturePlan, fixtureNow)

const meta = {
  title: 'Dashboard/Widgets/BurnUp',
  component: BurnUp,
  args: { stats, now: fixtureNow },
  argTypes: { stats: { control: false } },
} satisfies Meta<typeof BurnUp>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** With a forecast past the last planned week the time axis runs on to it and a dashed line leads there. */
export const WithForecast: Story = { args: { forecast: parseLocal('2027-04-06T00:00') } }

/** A finish range as well: a band from the day half of the simulated futures are done to the day nine in ten are. */
const withRange = {
  forecast: parseLocal('2027-04-06T00:00'),
  range: { likely: parseLocal('2027-04-08T00:00'), late: parseLocal('2027-04-29T00:00'), scope: 'course' as const },
}

export const WithRange: Story = {
  args: withRange,
  play: async ({ canvasElement }) => {
    const label = asRead(m.dash_burnup_range())
    await expect(within(canvasElement).getByText(label)).toBeVisible()
  },
}

/** The done line ends at now, where the forecast sets out, and the forecast's date stands clear over both lines. */
export const LinesMeetAtNow: Story = {
  args: { forecast: stats.weeks.at(-1)?.monday ?? null },
  play: async ({ canvasElement }) => {
    const svg = await within(canvasElement).findByRole('img', { name: m.dash_burnup() })
    const forecast = svg.querySelector('line[stroke-dasharray]')
    await expect(Number(svg.querySelector('circle')?.getAttribute('cx'))).toBeCloseTo(
      Number(forecast?.getAttribute('x1')),
      1,
    )
    const date = Number(svg.querySelector('text[data-forecast]')?.getAttribute('y'))
    await expect(date).toBeLessThan(Number(forecast?.getAttribute('y2')))
  },
}

/** A forecast with too little logged to measure is the plan's, and the legend says so (SC-forecast-pool-named). */
export const ForecastAsPlanned: Story = {
  args: { forecast: parseLocal('2027-04-06T00:00'), basis: 'plan' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.dash_burnup_forecast_plan())).toBeVisible()
  },
}

/** A forecast that borrows every course's pace names it in the legend. */
export const ForecastAtEveryCoursesPace: Story = {
  args: { ...withRange, range: { ...withRange.range, scope: 'all' }, basis: 'all' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.dash_burnup_forecast_all())).toBeVisible()
  },
}

/**
 * From four worked weeks the dashed line's legend names the share of its plan a week ahead gets done, in one phrase
 * with no stray comma (SC-forecast-week-named).
 */
export const ForecastAtTheShareOfTheWeek: Story = {
  args: { ...withRange, week: { basis: 'worked', weeks: 4, share: 0.6 } },
  play: async ({ canvasElement }) => {
    const label = m.dash_burnup_forecast_week({ share: fmtPercent(0.6) })
    await expect(within(canvasElement).getByText(asRead(label))).toBeVisible()
  },
}

/** On a phone the legend wraps under the title instead of pushing the page wider than the screen. */
export const WithRangeOnAPhone: Story = {
  args: withRange,
  decorators: [
    (Story) => (
      <div className="w-[358px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('div')?.getBoundingClientRect()
    if (!frame) throw new Error('no frame')
    const label = m.dash_burnup_range().replaceAll(' ', ' ')
    const key = within(canvasElement).getByText(label).getBoundingClientRect()
    await expect(key.right).toBeLessThanOrEqual(frame.right)
  },
}
