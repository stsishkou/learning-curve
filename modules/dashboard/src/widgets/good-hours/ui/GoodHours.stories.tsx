import { m } from '@lc/i18n/messages'
import { DAY, HOUR, parseLocal, toLocalString, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { QuietProvider } from '../../../shared/lib'
import { GoodHours } from './GoodHours'

const session = (day: number, hour: number, done: boolean): PlanEvent => ({
  uid: `${day}-${hour}`,
  calendar: 'course',
  title: 'Course — Module',
  start: toLocalString(day + hour * HOUR),
  end: toLocalString(day + (hour + 1) * HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...(done ? { done: true } : {}),
})

/** Five weeks: every morning session done, the evening one done on Monday and Tuesday only. */
const history = [0, 7, 14, 21, 28].flatMap((week) =>
  [0, 1, 2, 3, 4].flatMap((d) => {
    const day = parseLocal('2026-11-02T00:00') + (week + d) * DAY
    return [session(day, 9, true), session(day, 20, d < 2)]
  }),
)
const kept: Plan = {
  ...fixturePlan,
  meta: {
    ...fixturePlan.meta,
    holidays: [],
    weeklyBudgetHours: 40,
    studyTime: [1, 2, 3, 4, 5].flatMap((day) => [
      { day, from: '09:00', to: '10:00' },
      { day, from: '20:00', to: '21:00' },
    ]),
  },
  events: history,
}
const now = parseLocal('2026-12-07T12:00')

const meta = {
  title: 'Dashboard/Widgets/GoodHours',
  component: GoodHours,
  args: { plan: kept, now },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof GoodHours>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Once an hour is called, the card says where sessions usually hold and where they tend to slip, in counts and never a
 * percent, and offers the switch; it changes nothing until pressed (GH-shown, GH-offer).
 */
export const NamesTheHoursAndOffersTheSwitch: Story = {
  args: { onApply: fn() },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement)
    await expect(card.getByRole('heading', { level: 3, name: m.dash_good_title() })).toBeVisible()
    await expect(canvasElement.querySelector('[data-good-holds]')?.textContent).toContain(m.dash_good_part_morning())
    await expect(canvasElement.querySelector('[data-good-slips]')?.textContent).toContain(m.dash_good_part_evening())
    await expect(canvasElement.textContent).not.toContain('%')
    await expect(args.onApply).not.toHaveBeenCalled()
    await userEvent.click(card.getByRole('button', { name: m.dash_good_switch() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'plan.goodHours', on: true }])
  },
}

/** With the switch on the card says so and takes it back, and offers it no more (GH-offer). */
export const WhenOnItSaysSoAndTakesItBack: Story = {
  args: { plan: { ...kept, meta: { ...kept.meta, goodHours: true } }, onApply: fn() },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement)
    await expect(canvasElement.querySelector('[data-good-switch]')).toBeNull()
    await userEvent.click(card.getByRole('button', { name: m.dash_good_off() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'plan.goodHours', on: false }])
  },
}

/** Too few past sessions: the card says how many it counts and calls no hour (GH-thin). */
export const ThinHistoryCallsNoHour: Story = {
  args: { plan: { ...kept, events: history.slice(0, 12) }, onApply: fn() },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-good-thin]')).not.toBeNull()
    await expect(canvasElement.querySelector('[data-good-holds]')).toBeNull()
    await expect(canvasElement.querySelector('[data-good-slips]')).toBeNull()
    await expect(canvasElement.querySelector('[data-good-switch]')).toBeNull()
  },
}

/** Quiet mode draws no card: "tends to slip" is the kind of verdict it leaves out (GH-quiet). */
export const QuietDrawsNothing: Story = {
  decorators: [
    (Story) => (
      <QuietProvider value>
        <Story />
      </QuietProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('heading', { name: m.dash_good_title() })).toBeNull()
  },
}
