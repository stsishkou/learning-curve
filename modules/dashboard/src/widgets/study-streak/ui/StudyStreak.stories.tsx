import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { isSession, mondayOf, parseLocal, ymd, type Plan } from '@lc/plan-domain'
import { fixtureBase, fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { weekStreak } from '@lc/plan-domain/insights'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { StudyStreak } from './StudyStreak'

/** The generated plan with the sessions that end by `until` done, except those that start in a gap `[from, to)` */
function doneUntil(until: string, gaps: [string, string][] = []): Plan {
  const end = parseLocal(until)
  const inGap = (start: number) => gaps.some(([from, to]) => start >= parseLocal(from) && start < parseLocal(to))
  return {
    ...fixtureBase,
    events: fixtureBase.events.map((e) =>
      isSession(e) && parseLocal(e.end) <= end && !inGap(parseLocal(e.start)) ? { ...e, done: true } : e,
    ),
  }
}

/** The colour `value` resolves to in this document, to compare with what an element draws */
function resolved(value: string): string {
  const probe = document.createElement('i')
  probe.style.color = value
  document.body.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

/** No element of the card draws the red of now, late and missed (REW-no-shame, LOOK-red-roles). */
async function expectNoRed(card: HTMLElement) {
  const reds = new Set([resolved('var(--today)'), resolved('var(--today-ink)')])
  const drawn = [...card.querySelectorAll('*')].flatMap((element) => {
    const style = getComputedStyle(element)
    return [style.color, style.backgroundColor, style.borderTopColor, style.outlineColor]
  })
  await expect(drawn.filter((color) => reds.has(color))).toEqual([])
}

const SPARE_NOW = parseLocal('2026-12-16T12:00')
const ENDED_NOW = parseLocal('2026-12-23T12:00')

/** Keeps the pause the way the page does: a press changes the plan, and the card reads the new plan. */
function PausingHost(props: ComponentProps<typeof StudyStreak>) {
  const [paused, setPaused] = useState(false)
  const plan: Plan = paused
    ? { ...props.plan, meta: { ...props.plan.meta, streak: { paused: [ymd(mondayOf(SPARE_NOW))] } } }
    : props.plan
  return (
    <StudyStreak
      {...props}
      plan={plan}
      onPauseWeek={async (week, next) => {
        await props.onPauseWeek?.(week, next)
        setPaused(next)
      }}
    />
  )
}

const meta = {
  title: 'Dashboard/Widgets/StudyStreak',
  component: StudyStreak,
  args: { plan: fixturePlan, now: fixtureNow },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof StudyStreak>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Every session before the fixture's "now" is done: the run counts its weeks, each with its mark, and the card says
 * this week against its bar and that the spare week is ready (REW-said).
 */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const streak = weekStreak(args.plan, fixtureNow)
    await expect(canvas.getByText(asRead(m.dash_weeks({ count: streak.current })))).toBeVisible()
    await expect(canvas.getByText(asRead(m.streak_spare_ready()))).toBeVisible()
    const week = streak.thisWeek
    if (week?.state === 'open') {
      await expect(asRead(canvasElement.querySelector('[data-streak="lines"]')?.textContent ?? '')).toContain(
        asRead(
          m.streak_this_week({
            done: fmtHours(week.done),
            bar: fmtHours(week.bar),
            plan: fmtHours(week.plan),
            capacity: fmtHours(week.budget),
          }),
        ),
      )
    }
    const met = streak.weeks.filter((w) => w.state === 'met').length
    await expect(canvasElement.querySelectorAll('[data-week="met"]')).toHaveLength(met)
    // The legend names every mark a week can have: in the run, kept by the spare, under way
    for (const key of [m.streak_legend_week(), m.streak_legend_spare(), m.streak_legend_open()]) {
      await expect(canvas.getByText(key)).toBeVisible()
    }
    await expectNoRed(canvasElement)
  },
}

/** A short week while the run is above 0 is the spare week: the run goes on, and the spare is back in 8 weeks (REW-spare). */
export const SpareWeek: Story = {
  args: { plan: doneUntil('2026-12-16T12:00', [['2026-12-07T00:00', '2026-12-14T00:00']]), now: SPARE_NOW },
  play: async ({ args, canvasElement }) => {
    const streak = weekStreak(args.plan, SPARE_NOW)
    await expect(streak.weeks.map((w) => w.state)).toContain('spare')
    await expect(canvasElement.querySelector('[data-week="spare"]')).not.toBeNull()
    await expect(within(canvasElement).getByText(asRead(m.dash_weeks({ count: streak.current })))).toBeVisible()
    await expect(canvasElement.querySelector('[data-streak="lines"]')?.textContent).not.toContain(
      m.streak_spare_ready(),
    )
    await expectNoRed(canvasElement)
  },
}

/**
 * Two short weeks in a row and nothing done this week: the spare kept the first, the second ended the run. The card
 * says 0 beside the best, in ink, the flame muted, and nothing about the break (REW-no-shame).
 */
export const RunEnded: Story = {
  args: { plan: doneUntil('2026-12-23T12:00', [['2026-12-07T00:00', '2026-12-24T00:00']]), now: ENDED_NOW },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const streak = weekStreak(args.plan, ENDED_NOW)
    await expect(streak.current).toBe(0)
    await expect(canvas.getByText(asRead(m.dash_weeks({ count: 0 })))).toBeVisible()
    await expect(canvas.getByText(asRead(m.streak_best({ weeks: m.dash_weeks({ count: streak.best }) })))).toBeVisible()
    await expect(canvasElement.querySelector('[data-streak="run"] svg')?.getAttribute('class')).toContain('text-muted')
    await expectNoRed(canvasElement)
  },
}

/**
 * Pause rests the current week: the run stays as it was and the week reads as paused, in no red; the same button then
 * counts the week again (REW-streak-pause, REW-no-shame).
 */
export const PausedWeek: Story = {
  args: {
    plan: doneUntil('2026-12-16T12:00', [['2026-12-14T00:00', '2026-12-24T00:00']]),
    now: SPARE_NOW,
    onPauseWeek: fn(async () => {}),
  },
  render: (args) => <PausingHost {...args} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const was = weekStreak(args.plan, SPARE_NOW).current
    await userEvent.click(canvas.getByRole('button', { name: m.streak_pause() }))
    await expect(args.onPauseWeek).toHaveBeenCalledWith(mondayOf(SPARE_NOW), true)
    await waitFor(() => expect(canvas.getByText(m.streak_this_week_paused())).toBeVisible())
    await expect(canvasElement.querySelector('[data-week="paused"]')).not.toBeNull()
    await expect(canvas.getByText(asRead(m.dash_weeks({ count: was })))).toBeVisible()
    await expectNoRed(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: m.streak_resume() }))
    await expect(args.onPauseWeek).toHaveBeenLastCalledWith(mondayOf(SPARE_NOW), false)
  },
}
