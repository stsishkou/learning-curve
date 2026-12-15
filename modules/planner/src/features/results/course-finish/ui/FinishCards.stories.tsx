import { m } from '@lc/i18n/messages'
import { isSession, parseLocal, type Plan } from '@lc/plan-domain'
import { fixtureBase } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, spyOn, userEvent, waitFor, within } from 'storybook/test'

import { useCourseFinish } from '../model/use-course-finish'
import { FinishCards } from './FinishCards'

const SEEN_KEY = 'learning-curve:finishes-seen'
const certs = fixtureBase.events
  .filter((e) => isSession(e) && e.calendar === 'certs' && e.kind !== 'review')
  .toSorted((a, b) => a.start.localeCompare(b.start))
const lastCert = certs.at(-1)
const certsName = fixtureBase.calendars.find((c) => c.id === 'certs')?.name ?? 'certs'
const doneBut = (open: string | undefined): Plan => ({
  ...fixtureBase,
  events: fixtureBase.events.map((e) =>
    isSession(e) && e.calendar === 'certs' && e.uid !== open ? { ...e, done: true } : e,
  ),
})

interface PageProps {
  start: Plan
  now: number
  /** Who ticks the last session: this page, or another screen whose change only arrives here */
  by?: 'here' | 'elsewhere'
}

/**
 * A page that holds a plan, sees the course's last session ticked, and shows the finish cards as the planner does: in
 * the day card, under its **Сегодня** heading
 */
function Page({ start, now, by = 'here' }: PageProps) {
  const [plan, setPlan] = useState(start)
  const { shown, close, answering } = useCourseFinish(plan, now, { arrived: true })
  const tick = () => {
    if (lastCert && by === 'here') answering([lastCert.uid])
    setPlan((before) => ({
      ...before,
      events: before.events.map((e) => (e.uid === lastCert?.uid ? { ...e, done: true } : e)),
    }))
  }
  return (
    <section className="max-w-md" data-layout="side">
      <h3 tabIndex={-1} data-today-heading>
        {m.today_title()}
      </h3>
      {lastCert && !lastCert.done && plan === start && (
        <button type="button" className="underline" onClick={tick}>
          {m.tick_done({ title: lastCert.title })}
        </button>
      )}
      <FinishCards plan={plan} shown={shown} onClose={close} className="mt-3" />
    </section>
  )
}

const meta = {
  title: 'Planner/Features/FinishCards',
  component: Page,
  args: { start: doneBut(lastCert?.uid), now: parseLocal('2026-12-23T14:00') },
  argTypes: { start: { control: false } },
  beforeEach: () => {
    localStorage.removeItem(SEEN_KEY)
    return () => localStorage.removeItem(SEEN_KEY)
  },
} satisfies Meta<typeof Page>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The course's last session ticked on the page: its card comes with the burst, which is over in a moment and does not
 * play again (REW-finish-burst), is told to a screen reader and scrolled into view without taking focus. Closing the
 * card keeps it closed in this browser and puts focus on the Сегодня heading (REW-finish-once).
 */
export const TickFinishes: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    if (!lastCert) throw new Error('no course in the fixture')
    const scrolled = spyOn(HTMLElement.prototype, 'scrollIntoView')
    await expect(canvas.queryByRole('region', { name: m.finish_title() })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: m.tick_done({ title: lastCert.title }) }))
    await expect(canvas.getByRole('region', { name: m.finish_title() })).toBeVisible()
    await expect(canvasElement.querySelector('[data-finish-status]')).toHaveTextContent(
      m.finish_status({ name: certsName }),
    )
    await expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' })
    await expect(canvas.getByRole('region', { name: m.finish_title() })).not.toContainElement(
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
    )
    scrolled.mockRestore()
    await expect(canvasElement.querySelector('[data-burst]')).not.toBeNull()
    await waitFor(() => expect(canvasElement.querySelector('[data-burst]')).toBeNull(), { timeout: 3000 })
    await expect(canvas.getByRole('region', { name: m.finish_title() })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: m.finish_close() }))
    await expect(canvas.queryByRole('region', { name: m.finish_title() })).toBeNull()
    await expect(canvasElement.querySelector('[data-today-heading]')).toHaveFocus()
    await expect(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')).toEqual([`certs:${lastCert.uid}`])
  },
}

/**
 * The same finish made on another screen reaches this page as a new plan: the card comes quietly, with no burst
 * (REW-finish-burst).
 */
export const FinishedElsewhere: Story = {
  args: { by: 'elsewhere' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    if (!lastCert) throw new Error('no course in the fixture')
    await userEvent.click(canvas.getByRole('button', { name: m.tick_done({ title: lastCert.title }) }))
    await expect(canvas.getByRole('region', { name: m.finish_title() })).toBeVisible()
    await expect(canvasElement.querySelector('[data-burst]')).toBeNull()
    await expect(canvasElement.querySelector('[data-finish-status]')).toBeEmptyDOMElement()
  },
}

/** A course found finished on load, two days after its last day: the card, quietly (REW-finish-arrived). */
export const FoundOnLoad: Story = {
  args: { start: doneBut(undefined), now: parseLocal('2026-12-25T10:00') },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('region', { name: m.finish_title() })).toBeVisible()
    await expect(canvasElement.querySelector('[data-burst]')).toBeNull()
  },
}

/** A course found finished more than a week after its last day: no card (REW-finish-arrived). */
export const FoundTooLate: Story = {
  args: { start: doneBut(undefined), now: parseLocal('2027-01-02T10:00') },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('region', { name: m.finish_title() })).toBeNull()
  },
}

/** A card closed before in this browser does not return for the same course (REW-finish-once). */
export const ClosedBefore: Story = {
  args: { start: doneBut(undefined), now: parseLocal('2026-12-25T10:00') },
  beforeEach: () => {
    localStorage.setItem(SEEN_KEY, JSON.stringify([`certs:${lastCert?.uid ?? ''}`]))
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('region', { name: m.finish_title() })).toBeNull()
  },
}
