import { dowShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  applyChange,
  applyEdits,
  emptyEdits,
  mondayOf,
  parseLocal,
  weeklyHours,
  type PlanChange,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { RoutineDialog } from './RoutineDialog'
import { RoutinesList } from './RoutinesList'

const A_SUNDAY = parseLocal('2026-11-22T00:00')
const week = mondayOf(fixtureNow)
const weekKey = new Date(week).toISOString().slice(0, 10)

interface Args {
  onApply: (changes: PlanChange[]) => Promise<void>
}

/** The dialog and the week's list over a plan that takes each change as the server would. */
function Stored({ onApply }: Args) {
  const [edits, setEdits] = useState(emptyEdits)
  const [open, setOpen] = useState(true)
  const plan = applyEdits(fixturePlan, edits).plan
  async function apply(changes: PlanChange[]) {
    await onApply(changes)
    setEdits((sofar) => changes.reduce((next, change) => applyChange(fixturePlan, next, change), sofar))
  }
  return (
    <div className="max-w-80 p-4">
      <RoutineDialog now={fixtureNow} open={open} onApply={apply} onClose={() => setOpen(false)} />
      <p data-hours>{weeklyHours(plan)[weekKey] ?? 0}</p>
      <RoutinesList plan={plan} week={week} onChange={apply} />
    </div>
  )
}

const meta = {
  title: 'Planner/Features/Routines',
  component: Stored,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 560 } } },
  args: { onApply: fn(async () => {}) },
} satisfies Meta<typeof Stored>

export default meta
type Story = StoryObj<typeof meta>

/**
 * A routine takes a name, days, an hour, a length and one switch: counting, its hours join the week (RTN-form,
 * RTN-counts). Once added it is listed with a plain count, and a press on its check marks the next occurrence done
 * and moves the count, with no colour for what is still open (RTN-count).
 */
export const ARoutineIsAddedAndMarked: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const before = Number(canvasElement.querySelector('[data-hours]')?.textContent)
    await userEvent.type(await body.findByRole('textbox', { name: m.routine_name() }), 'Чтение')
    for (const day of [3, 5]) {
      await userEvent.click(body.getByRole('button', { name: dowShort(A_SUNDAY + day * DAY) }))
    }
    await userEvent.click(body.getByRole('checkbox', { name: m.routine_counts() }))
    await userEvent.click(body.getByRole('button', { name: m.routine_add() }))
    await expect(args.onApply).toHaveBeenCalledTimes(1)
    await expect(args.onApply).toHaveBeenNthCalledWith(1, [
      {
        type: 'event.add',
        event: {
          calendar: 'personal',
          title: 'Чтение',
          start: '2026-12-02T07:00',
          end: '2026-12-02T08:00',
          description: '',
          availability: 'busy',
          kind: 'routine',
          counts: true,
          rrule: 'FREQ=WEEKLY;BYDAY=WE,FR',
        },
      },
    ])
    const list = within(canvasElement)
    await list.findByText(m.routine_week({ done: 0, planned: 2 }))
    await expect(Number(canvasElement.querySelector('[data-hours]')?.textContent)).toBe(before + 2)

    await userEvent.click(list.getByRole('button', { name: m.routine_mark({ name: 'Чтение' }) }))
    await list.findByText(m.routine_week({ done: 1, planned: 2 }))
    await waitFor(() => expect(args.onApply).toHaveBeenCalledTimes(2))
    await expect(Number(canvasElement.querySelector('[data-hours]')?.textContent)).toBe(before + 2)
    await expect(canvasElement.querySelector('[data-routines] [data-red]')).toBeNull()
  },
}
