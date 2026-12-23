import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  doneWithoutTime,
  isSession,
  occurrences,
  parseLocal,
  toLocalString,
  type Occurrence,
  type Plan,
  type PlanChange,
  type PlanEvent,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWeek, itemAt } from '@lc/plan-domain/fixtures'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { AgendaList } from './AgendaList'

const meta = {
  title: 'Planner/Widgets/AgendaList',
  component: AgendaList,
  args: {
    plan: fixturePlan,
    items: occurrences(fixturePlan, fixtureWeek - 7 * DAY, fixtureWeek + 21 * DAY, new Set()),
    now: fixtureNow,
    onSelect: fn(),
  },
  argTypes: { plan: { control: false }, items: { control: false } },
} satisfies Meta<typeof AgendaList>

export default meta
type Story = StoryObj<typeof meta>

/** Four weeks around the fixed "now": the list opens scrolled to today's heading. */
export const Default: Story = {}

export const Empty: Story = { args: { items: [] } }

const next = fixturePlan.events.filter((e) => isSession(e) && !e.done && parseLocal(e.start) > fixtureNow).slice(0, 2)

/**
 * Picked sessions marked done in bulk go to the page with their uids, so it can ask how long each took, instead of
 * being stored at once without a time.
 */
export const MarkDoneAsksForTimes: Story = {
  args: { onChanges: fn((_changes: PlanChange[]) => {}), onMarkDone: fn((_uids: string[]) => {}) },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    for (const e of next)
      // oxlint-disable-next-line no-await-in-loop -- a person ticks one box after another
      await userEvent.click(canvas.getByRole('checkbox', { name: m.list_select({ title: e.title }) }))
    await userEvent.click(canvas.getByRole('button', { name: m.bulk_done() }))
    await expect(args.onMarkDone).toHaveBeenCalledWith(next.map((e) => e.uid))
    await expect(args.onChanges).not.toHaveBeenCalled()
  },
}

const firstDone = fixturePlan.events.find((e) => isSession(e) && e.done)
const partlyLogged = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => (e === firstDone ? { ...e, actual: 75 } : e)),
}
const partlyLoggedItems = occurrences(partlyLogged, fixtureWeek - 7 * DAY, fixtureWeek + 21 * DAY, new Set())

/** A logged time says which way it went from the plan with a glyph, not with colour alone. */
export const TookLongerPointsUp: Story = {
  args: { plan: partlyLogged, items: partlyLoggedItems },
  play: async ({ canvasElement }) => {
    if (!firstDone || parseLocal(firstDone.end) - parseLocal(firstDone.start) >= 75 * 60_000) {
      throw new Error('The first done session must be planned shorter than the 75 minutes it took')
    }
    const took = `${m.grid_took({ time: fmtDuration(75 * 60_000) })} ▲`
    await expect(within(canvasElement).getByText(asRead(took))).toBeVisible()
  },
}

/**
 * A done session without a logged time has a hollow tick, and a screen reader hears that its time is not logged; one
 * with a time keeps the plain tick.
 */
export const DoneWithoutTime: Story = {
  args: { plan: partlyLogged, items: partlyLoggedItems },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const unlogged = partlyLoggedItems.filter(doneWithoutTime).length
    await expect(unlogged).toBe(partlyLoggedItems.filter((o) => o.done).length - 1)
    await expect(canvas.getAllByText(m.spent_not_logged())).toHaveLength(unlogged)
  },
}

/** The grey that reads on a tinted block: what `text-muted-ink` resolves to where `el` stands. */
const mutedInk = (el: HTMLElement) => {
  const probe = document.createElement('i')
  probe.className = 'text-muted-ink'
  el.append(probe)
  const { color } = getComputedStyle(probe)
  probe.remove()
  return color
}

const MINUTE = 60_000
const ROOT = 'certs-011@learning-curve'
const SECOND = 'sitting-2@learning-curve'
/** An ordinary session of the fixture week */
const ORDINARY = 'certs-012@learning-curve'

/** The fixture plan where the session ROOT stopped unfinished and went on in a second sitting the next day. */
const linked: Plan = (() => {
  const first = itemAt(fixturePlan.events.filter((e) => e.uid === ROOT))
  const start = toLocalString(parseLocal(first.start) + DAY)
  const second: PlanEvent = {
    ...first,
    uid: SECOND,
    start,
    end: toLocalString(parseLocal(start) + 30 * MINUTE),
    from: ROOT,
    done: false,
  }
  return {
    ...fixturePlan,
    events: [
      ...fixturePlan.events.map((e) => (e.uid === ROOT ? { ...e, done: true, actual: 25, unfinished: true } : e)),
      second,
    ],
  }
})()
/** "Part 2 of 2" with any numbers */
const partText = () => new RegExp(m.sitting_part({ index: 0, count: 0 }).replaceAll('0', String.raw`\d+`))

const linkedItems = occurrences(linked, fixtureWeek - 7 * DAY, fixtureWeek + 21 * DAY, new Set())
const rowsOf = (canvasElement: HTMLElement, uid: string) => {
  const title = itemAt(linked.events.filter((e) => e.uid === uid)).title
  return [...canvasElement.querySelectorAll('button')].filter((b) => b.textContent.includes(title))
}

/** The sittings of a split session say which part they are after the title; an ordinary session's row says nothing. */
export const SittingsLinked: Story = {
  args: { plan: linked, items: linkedItems },
  play: async ({ canvasElement }) => {
    const parts = rowsOf(canvasElement, ROOT).map((b) => b.textContent.match(partText())?.[0])
    await expect(parts).toEqual([1, 2].map((index) => m.sitting_part({ index, count: 2 })))
    const ordinary = rowsOf(canvasElement, ORDINARY)
    await expect(ordinary.length).toBeGreaterThan(0)
    for (const row of ordinary) await expect(row.textContent).not.toMatch(partText())
  },
}

const listed = occurrences(fixturePlan, fixtureWeek - 7 * DAY, fixtureWeek + 21 * DAY, new Set())
const [keptRow, passedRow, forgottenRow] = listed.filter((o) => isSession(o) && o.e <= fixtureNow).slice(-3)
const listOutcomes = listed.map((o) =>
  o === keptRow
    ? { ...o, done: true, skipped: false }
    : o === passedRow
      ? { ...o, done: true, skipped: true }
      : o === forgottenRow
        ? { ...o, done: false, skipped: false }
        : o,
)
const rowOf = (root: HTMLElement, o: Occurrence | undefined) => {
  const row = o && [...root.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent.includes(o.title))
  if (!row) throw new Error('no row')
  return row
}

/**
 * Done, skipped and missed rows read apart without a strikethrough: ✓, the word for skipped in grey, a red ring and
 * «не отмечено». Today's heading is ink, not red.
 */
export const ListKeptSkippedAndMissed: Story = {
  args: { items: listOutcomes },
  play: async ({ canvasElement }) => {
    const rows = [keptRow, passedRow, forgottenRow].map((o) => rowOf(canvasElement, o))
    const [done, skipped, missed] = rows
    if (!done || !skipped || !missed) return
    for (const row of rows) {
      const title = row.querySelector('span')
      await expect(title && getComputedStyle(title).textDecorationLine).toBe('none')
    }
    await expect(done).toHaveTextContent('✓')
    const word = within(skipped).getByText(m.skipped_mark())
    const time = getComputedStyle(skipped.querySelector('time') ?? skipped).color
    await expect(getComputedStyle(word).color).toBe(mutedInk(skipped))
    const ring = missed.querySelector<HTMLElement>('[data-missed]')
    await expect(ring).toHaveTextContent(m.missed())
    await expect(ring && getComputedStyle(ring).color).not.toBe(time)
    const today = within(canvasElement).getByRole('heading', { name: new RegExp(m.today()) })
    await expect(getComputedStyle(today).color).not.toBe(ring && getComputedStyle(ring).color)
  },
}
