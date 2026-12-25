import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import { knowledgeMap, type SessionNote } from '@lc/plan-domain/notes'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { KnowledgeMap } from './KnowledgeMap'

const NOW = parseLocal('2026-12-24T12:00')

const at = (uid: string, title: string, start: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'certs',
  title,
  start,
  end: `${start.slice(0, 11)}${String(Number(start.slice(11, 13)) + 1).padStart(2, '0')}${start.slice(13)}`,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})
const done = { done: true }

/** One topic in each state, and a topic with a very long title for a narrow screen. */
const plan: Plan = {
  ...fixturePlan,
  events: [
    at('z1', 'Zero (1/1)', '2026-12-30T18:00'),
    at('h1', 'Half (1/2)', '2026-12-20T18:00', done),
    at('h2', 'Half (2/2)', '2026-12-28T18:00'),
    at('f1', 'Fresh (1/1)', '2026-12-20T18:00', done),
    at('o1', 'Old (1/1)', '2026-11-01T18:00', done),
    at('v1', 'Recalled (1/1)', '2026-11-01T18:00', done),
    at('v2', 'Повтор: Recalled (1/3)', '2026-12-10T10:00', { ...done, kind: 'review' }),
    at('k1', 'Shaky (1/1)', '2026-12-01T18:00', done),
    at('l1', 'Retrieval-augmented generation with agentic tool calling and evaluation (1/1)', '2026-12-02T18:00', done),
  ],
}

const asked: SessionNote = {
  key: 'k1',
  markdown: '## Questions\n\n- Why one tool per action?\n',
  created: '2026-12-01T16:00:00.000Z',
  updated: '2026-12-01T16:30:00.000Z',
  revision: 1,
  recall: { 'Why one tool per action?': { at: '2026-12-15T10:00', verdict: 'again' } },
}

const topics = knowledgeMap(plan, [asked], NOW)

const meta = {
  title: 'Dashboard/Widgets/KnowledgeMap',
  component: KnowledgeMap,
  args: { plan, wholePlan: plan, now: NOW, topics, onOpen: fn(), onApply: fn(async () => Promise.resolve()) },
  argTypes: { plan: { control: false }, wholePlan: { control: false }, topics: { control: false } },
} satisfies Meta<typeof KnowledgeMap>

export default meta
type Story = StoryObj<typeof meta>

const words = [
  m.know_state_reviewed(),
  m.know_state_learned(),
  m.know_state_in_progress(),
  m.know_state_shaky(),
  m.know_state_fading(),
  m.know_state_not_started(),
]

/**
 * Each topic is a tile that says its state in words, how many of its sessions are done and when it was last touched;
 * the summary counts the states. Pressing a tile opens the session it was last studied in (KNOW-tile, KNOW-states).
 */
export const StatesInWords: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const summary = canvas.getAllByRole('list')[0]
    if (!summary) throw new Error('no summary of the states')
    for (const word of words) await expect(within(summary).getByText(new RegExp(`${word}:`))).toBeVisible()
    await expect(within(summary).getByText(new RegExp(`${m.know_state_fading()}:`)).textContent).toMatch(/: 2$/)

    const tile = (title: string) => canvas.getByText(title, { exact: true }).closest('li')
    const read = (title: string) => tile(title)?.textContent ?? ''
    await expect(read('Zero')).toContain(m.know_state_not_started())
    await expect(read('Half')).toContain(m.know_state_in_progress())
    await expect(read('Half')).toContain(m.know_parts({ done: 1, parts: 2 }))
    await expect(read('Fresh')).toContain(m.know_state_learned())
    await expect(read('Old')).toContain(m.know_state_fading())
    await expect(read('Recalled')).toContain(m.know_state_reviewed())
    await expect(read('Shaky')).toContain(m.know_state_shaky())
    await expect(read('Shaky')).toContain(m.know_again({ count: 1 }))
    // Nothing was studied in a topic not started, so there is no session to open from it.
    await expect(tile('Zero')?.querySelector('button')).toBeNull()

    const press = tile('Recalled')?.querySelector('button')
    if (!press) throw new Error('the recalled topic has no button')
    await userEvent.click(press)
    await expect(args.onOpen).toHaveBeenCalledWith({ uid: 'v2', start: '2026-12-10T10:00' })
  },
}

/**
 * A topic with gaps or not revisited offers one recall: half an hour in the calendar, said with its hour. A topic whose
 * recall is planned, or that stands well, offers none (KNOW-recall-offer).
 */
export const PlansOneRecall: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const offers = canvas.getAllByRole('button', { name: new RegExp(m.know_recall_plan()) })
    await expect(offers).toHaveLength(3)
    await userEvent.click(canvas.getByRole('button', { name: m.know_recall_plan_for({ title: 'Old' }) }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'reviews.plan', reviews: [expect.objectContaining({ title: 'Повтор: Old' })] }),
    ])
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Old'))
  },
}

/** A plan with no topic says so in a line, and shows no counts. */
export const EmptyPlan: Story = {
  args: { plan: { ...fixturePlan, events: [] }, topics: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(m.know_empty())).toBeVisible()
    await expect(canvas.queryByText(new RegExp(`${m.know_state_reviewed()}:`))).toBeNull()
  },
}

/**
 * On a phone the tiles stand two to a row where they fit, never widen the page and are at least 44 px tall, a long
 * title wrapping inside its tile (KNOW-phone).
 */
export const PhoneKeepsTilesWithinTheScreen: Story = {
  globals: { viewport: { value: 'phone390', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const tiles = canvas.getAllByRole('button')
    await expect(tiles.length).toBeGreaterThan(4)
    await waitFor(() => expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth))
    for (const tile of tiles) {
      const box = tile.getBoundingClientRect()
      await expect(box.height).toBeGreaterThanOrEqual(44)
      await expect(box.right).toBeLessThanOrEqual(window.innerWidth)
      const cell = tile.closest('li')?.getBoundingClientRect()
      await expect(box.right).toBeLessThanOrEqual((cell?.right ?? 0) + 1)
      await expect(tile.scrollWidth).toBeLessThanOrEqual(tile.clientWidth)
    }
    const long = canvas.getByText(/^Retrieval-augmented/)
    await expect(long.scrollWidth).toBeLessThanOrEqual(long.clientWidth)
  },
}
