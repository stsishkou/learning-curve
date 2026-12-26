import { fmtHours, fmtMonth } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { isSession, parseLocal, startOfMonth, type Plan } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { spentReport, type SpentPeriod } from '@lc/plan-domain/insights'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, within } from 'storybook/test'

import { QuietProvider } from '../../../shared/lib'
import { SpentHours } from './SpentHours'

const RATIOS = [1.25, 0.8, 1, 1.5]
let index = 0
/** The done sessions with the time each took; the last three with none */
const loggedPlan: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => {
    if (!isSession(e) || !e.done || parseLocal(e.start) >= parseLocal('2026-12-01T00:00')) return e
    const ratio = itemAt(RATIOS, index++ % RATIOS.length)
    return { ...e, actual: Math.round(((parseLocal(e.end) - parseLocal(e.start)) / 60_000) * ratio) }
  }),
}

/** Keeps the period the way the page does. */
function Host(props: ComponentProps<typeof SpentHours>) {
  const [period, setPeriod] = useState<SpentPeriod>(props.period)
  const [back, setBack] = useState(props.back)
  return (
    <SpentHours
      {...props}
      period={period}
      back={back}
      onPeriod={(next) => {
        setPeriod(next)
        setBack(0)
      }}
      onBack={setBack}
    />
  )
}

const meta = {
  title: 'Dashboard/Widgets/SpentHours',
  component: SpentHours,
  args: {
    plan: loggedPlan,
    now: fixtureNow,
    period: 'month',
    back: 0,
    onPeriod: fn(),
    onBack: fn(),
    onFillTimes: fn(),
    logUrl: '/api/plan-log.csv',
  },
  argTypes: { plan: { control: false } },
  render: (args) => <Host {...args} />,
} satisfies Meta<typeof SpentHours>

export default meta
type Story = StoryObj<typeof meta>

const total = (canvasElement: HTMLElement) => canvasElement.querySelector('[data-spent]')

/**
 * The hours the done sessions of the month took, in all and by course; a session without a time is counted at its
 * planned length and said, and the log of every session is a file away (PRG-spent, PRG-log-file).
 */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement)
    const report = spentReport(loggedPlan, fixtureNow, 'month')
    await expect(report.unlogged).toBeGreaterThan(0)
    await expect(total(canvasElement)).toHaveTextContent(asRead(fmtHours(report.spent)))
    await expect(card.getAllByRole('listitem')).toHaveLength(report.courses.length)
    await userEvent.click(card.getByRole('button', { name: m.unlogged_fill() }))
    await expect(args.onFillTimes).toHaveBeenCalled()
    const file = card.getByRole('link', { name: m.dash_spent_log() })
    await expect(file).toHaveAttribute('href', '/api/plan-log.csv')
    await expect(file).toHaveAttribute('download')
  },
}

/** The period is chosen, and the arrows step it back as far as something was done (PRG-spent-period). */
export const StepsThroughThePeriods: Story = {
  play: async ({ canvasElement }) => {
    const card = within(canvasElement)
    const next = card.getByRole('button', { name: m.next_period() })
    await expect(next).toBeDisabled()
    await userEvent.click(card.getByRole('button', { name: m.previous_period() }))
    await expect(card.getByText(fmtMonth(startOfMonth(fixtureNow, -1)))).toBeVisible()
    await expect(total(canvasElement)).toHaveTextContent(
      asRead(fmtHours(spentReport(loggedPlan, fixtureNow, 'month', 1).spent)),
    )
    await expect(card.getByRole('button', { name: m.previous_period() })).toBeDisabled()
    await expect(next).toBeEnabled()
    await userEvent.click(card.getByRole('button', { name: m.dash_spent_all() }))
    await expect(total(canvasElement)).toHaveTextContent(
      asRead(fmtHours(spentReport(loggedPlan, fixtureNow, 'all').spent)),
    )
    await expect(card.queryByRole('button', { name: m.next_period() })).toBeNull()
  },
}

/** The week against the same days of the week before, in plain ink (PRG-spent-before). */
export const AgainstTheWeekBefore: Story = {
  args: { period: 'week' },
  play: async ({ canvasElement }) => {
    const line = canvasElement.querySelector('[data-before]')
    await expect(line).toHaveTextContent(/^[+−]/)
    await expect(line).not.toHaveTextContent(/[▲▼]/)
    await expect(canvasElement.querySelector('.text-today-ink, .text-done-ink')).toBeNull()
  },
}

/** In quiet mode the hours of the time before stand alone, with no difference to read as a verdict. */
export const Quiet: Story = {
  args: { period: 'week' },
  render: (args) => (
    <QuietProvider value>
      <Host {...args} />
    </QuietProvider>
  ),
  play: async ({ canvasElement }) => {
    const line = canvasElement.querySelector('[data-before]')
    await expect(line).toHaveTextContent(/\d/)
    await expect(line).not.toHaveTextContent(/[+−]/)
  },
}

/** Before anything is done the card says so, and still offers the log. */
export const NothingDone: Story = {
  args: { plan: { ...fixturePlan, events: fixturePlan.events.map((e) => ({ ...e, done: false })) } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.dash_spent_none())).toBeVisible()
  },
}

/** A phone keeps every period in reach and the page without a sideways scroll. */
export const Phone: Story = {
  globals: { viewport: { value: 'phone375', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBeLessThan(400)
    const card = within(canvasElement)
    const periods = card.getByRole('group', { name: m.dash_spent_period() })
    const cut = [...periods.querySelectorAll('span')].filter((name) => name.scrollWidth > name.clientWidth)
    await expect(cut.map((name) => name.textContent)).toEqual([])
    const right = card.getByRole('button', { name: m.dash_spent_all() }).getBoundingClientRect().right
    await expect(right).toBeLessThanOrEqual(document.documentElement.clientWidth)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth)
  },
}
