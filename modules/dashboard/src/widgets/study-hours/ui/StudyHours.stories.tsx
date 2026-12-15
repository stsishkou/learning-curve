import { fmtFactor } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { HOUR, parseLocal, toLocalString, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { bestHours } from '@lc/plan-domain/insights'
import { describeElement, elementsPainting } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { StudyHours } from './StudyHours'

/** A done session the stopwatch measured from `began`, planned at an hour */
const measuredAt = (began: string, actual: number, more: Partial<PlanEvent> = {}): PlanEvent => ({
  uid: `measured-${began}@learning-curve`,
  calendar: 'certs',
  title: `Measured ${began.slice(5)}`,
  start: began,
  end: toLocalString(parseLocal(began) + HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  done: true,
  measured: true,
  began,
  actual,
  ...more,
})

const WEEKDAYS_11_14 = [1, 2, 3, 4, 5].map((day) => ({ day, from: '11:00', to: '14:00' }))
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
  ['2026-11-16T07:00', 30],
]
const measured: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, studyTime: WEEKDAYS_11_14 },
  events: [...fixturePlan.events, ...STARTS.map(([began, actual]) => measuredAt(began, actual, { paused: 5 }))],
}

const meta = {
  title: 'Dashboard/Widgets/StudyHours',
  component: StudyHours,
  args: { plan: measured, now: fixtureNow },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof StudyHours>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Thirteen measured sessions against study time of 11:00–14:00: most started outside it. «Лучшие часы» show their
 * numbers and say plainly that thirteen is far from enough to name an hour.
 */
export const WhereYouStudy: Story = {
  args: { onStudyTime: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByText(m.study_hours_outside({ outside: 10, measured: 13 }), { exact: false }),
    ).toBeInTheDocument()
    await expect(canvas.getAllByRole('row')).toHaveLength(4)
    await expect(canvas.getByText(m.dash_best_unclear({ count: 13, need: 60 }))).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: m.dash_hours_set() }))
    await expect(args.onStudyTime).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByText(m.dash_hours_list({ count: 13 })))
    await expect(canvas.getAllByRole('listitem')).toHaveLength(13)
  },
}

/**
 * Red says now, late and missed (LOOK-red-roles), and a session started outside study time is none of them: it is a
 * grey mark, one inside study time is in the colour of done, and nothing on the card is red.
 */
export const OutsideStudyTimeIsGreyNotRed: Story = {
  play: async ({ canvasElement }) => {
    const reds = elementsPainting(canvasElement, ['var(--today)', 'var(--today-ink)'])
    await expect(reds.map(describeElement), 'painting red').toEqual([])
    const named = [...canvasElement.querySelectorAll('[style]')].filter((el) =>
      el.getAttribute('style')?.includes('--today'),
    )
    await expect(named.map(describeElement), 'mixing red').toEqual([])
    // A sitting's mark names it in its tip, «date, from–to · title · time, place»; a legend key names only its label.
    const marks = (place: string) =>
      [...canvasElement.querySelectorAll<HTMLElement>('[data-tip*=" · "]')].filter((el) =>
        el.dataset.tip?.endsWith(place),
      )
    const [outside, inside] = [marks(m.dash_hours_outside_place()), marks(m.dash_hours_inside())]
    await expect([outside.length, inside.length]).toEqual([10, 3])
    const grey = elementsPainting(canvasElement, ['var(--muted)'])
    const done = elementsPainting(canvasElement, ['var(--done)'])
    await expect(outside.every((mark) => grey.includes(mark))).toBe(true)
    await expect(inside.every((mark) => done.includes(mark))).toBe(true)
  },
}

const DAYS = Array.from({ length: 22 }, (_, i) => toLocalString(parseLocal('2026-10-01T00:00') + i * 24 * HOUR))
const spread = (i: number) => 1 + 0.1 * Math.sin(i * 2.3)
const settled: Plan = {
  ...measured,
  events: [
    ...fixturePlan.events,
    ...DAYS.flatMap((day, i) => [
      measuredAt(`${day.slice(0, 10)}T09:00`, Math.round(60 * spread(i))),
      measuredAt(`${day.slice(0, 10)}T14:00`, Math.round(48 * spread(i + 7))),
      measuredAt(`${day.slice(0, 10)}T21:00`, Math.round(78 * spread(i + 13)), { unfinished: i % 4 === 0 }),
    ]),
  ],
}

/** From sixty measured sessions a clear gap is named, with its numbers. */
export const BestHoursNamed: Story = {
  args: { plan: settled },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const best = bestHours(settled).best
    await expect(best?.band).toBe('day')
    if (!best) return
    await expect(
      canvas.getByText(
        m.dash_best_named({
          band: m.dash_best_day(),
          ratio: fmtFactor(best.ratio),
          others: fmtFactor(best.others),
          count: 66,
        }),
      ),
    ).toBeInTheDocument()
    await expect(canvas.queryByRole('button')).toBeNull()
  },
}

/** Nothing measured yet: one line says where the hours come from, with no strip and no table. */
export const NothingMeasured: Story = {
  args: { plan: fixturePlan },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(m.dash_hours_none(), { exact: false })).toBeInTheDocument()
    await expect(canvas.queryByRole('table')).toBeNull()
  },
}

/** In help mode «Лучшие часы» explains what the table measures and that the plan is not built on it. */
export const BestHoursExplained: Story = {
  args: { plan: settled },
  beforeEach: () => {
    localStorage.setItem('lc-help', '1')
    return () => localStorage.removeItem('lc-help')
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: m.help_best_title() })).toBeVisible()
  },
}
