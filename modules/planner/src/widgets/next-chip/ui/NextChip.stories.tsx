import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { HOUR, hm, isSession, nowMinsk, parseLocal, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { EMPTY_FOCUS, focusSnapshot, type FocusWatch } from '@lc/plan-domain/focus'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { NextChip } from './NextChip'

const MINUTE = 60_000
const OFFSET = Math.round((nowMinsk() - Date.now()) / MINUTE) * MINUTE

// One session a day of the certificates' course stands alone here, so the story knows what is around it.
const session: PlanEvent = {
  ...itemAt(fixturePlan.events.filter((e) => e.calendar === 'certs' && isSession(e) && !e.done)),
  start: '2026-12-10T15:00',
  end: '2026-12-10T16:00',
}
const next: PlanEvent = { ...session, uid: 'next', start: '2026-12-11T05:30', end: '2026-12-11T06:30' }
const plan: Plan = { ...fixturePlan, events: [session, next] }
const start = parseLocal(session.start)

const shown = (now: number, from: Plan = plan, watch: FocusWatch | null = null) => ({
  snapshot: focusSnapshot(from, { ...EMPTY_FOCUS, watch }, now - OFFSET, true),
  at: now - OFFSET,
})

const meta = {
  title: 'Planner/Widgets/NextChip',
  component: NextChip,
  args: { ...shown(start - 45 * MINUTE), onOpen: fn(), onStart: fn() },
  argTypes: { snapshot: { control: false } },
  globals: { viewport: { value: 'desktop', isRotated: false } },
} satisfies Meta<typeof NextChip>

export default meta
type Story = StoryObj<typeof meta>

/** Within an hour and a half it counts down; a press opens the session's card. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(asRead(m.starts_in({ time: fmtDuration(45 * MINUTE) })))).toBeVisible()
    await expect(canvas.queryByRole('button', { name: m.next_start({ title: session.title }) })).toBeNull()
    await userEvent.click(canvas.getByRole('button'))
    await expect(args.onOpen).toHaveBeenCalledWith(session.uid, false)
    // It ticks in silence: nothing in it is a live region.
    await expect(canvasElement.querySelector('[aria-live], [role="status"], [role="timer"]')).toBeNull()
  },
}

/** In the last ten minutes, and past its hour, it offers to start. */
export const SoonOffersToStart: Story = {
  args: shown(start - 8 * MINUTE),
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: m.next_start({ title: session.title }) }))
    await expect(args.onStart).toHaveBeenCalledWith(session.uid)
  },
}

/** A session whose hour has come and nobody started says it is planned from its hour, never that it began, and never in red. */
export const StartedAndNotBegun: Story = {
  args: shown(start + 8 * MINUTE),
  play: async ({ canvasElement }) => {
    const words = asRead(m.next_started({ time: hm(parseLocal(session.start)) }))
    await expect(within(canvasElement).getByText(words)).toBeVisible()
    await expect(canvasElement.querySelector('[data-red], .text-today-ink')).toBeNull()
  },
}

/** While the stopwatch holds it, it says what is left, and a press goes to Focus. */
export const Running: Story = {
  args: shown(start + 48 * MINUTE, plan, {
    uid: session.uid,
    startedAt: start - OFFSET,
    banked: 0,
    began: start - OFFSET,
  }),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(asRead(m.ends_in({ time: fmtDuration(12 * MINUTE) })))).toBeVisible()
    await userEvent.click(canvas.getByRole('button'))
    await expect(args.onOpen).toHaveBeenCalledWith(session.uid, true)
  },
}

/** Far from the next one, with something of the day behind: the gap is said as free time. */
export const FreeUntil: Story = {
  args: shown(start - 3 * HOUR, {
    ...plan,
    events: [
      { ...session, uid: 'early', start: '2026-12-10T08:00', end: '2026-12-10T09:00', done: true },
      ...plan.events,
    ],
  }),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.next_free_until({ time: hm(start) }))).toBeVisible()
  },
}

/** The day's sessions are answered: it says so, and when the next one is. */
export const DoneForToday: Story = {
  args: shown(start + 2 * HOUR, { ...plan, events: [{ ...session, done: true }, next] }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(m.next_closed())).toBeVisible()
    await expect(canvas.getByText(m.starts_tomorrow({ time: '05:30' }))).toBeVisible()
  },
}

const wide = 'Certified Partner Specialist: Gemini Agent Development and Deployment on Vertex AI Agent Engine'

/** Its width is the same whatever it says, and a long title is cut inside it. */
export const TheWidthNeverMoves: Story = {
  render: (args) => (
    <div className="grid justify-items-start gap-2">
      <NextChip {...args} />
      <NextChip {...args} {...shown(start - 45 * MINUTE, { ...plan, events: [{ ...session, title: wide }] })} />
      <NextChip {...args} snapshot={null} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const widths = [...(canvasElement.querySelector('.grid')?.children ?? [])].map((el) => el.clientWidth)
    await expect(widths).toHaveLength(3)
    await expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(2)
    await expect(within(canvasElement).getByText(wide).scrollWidth).toBeGreaterThan(widths[0] ?? 0)
  },
}
