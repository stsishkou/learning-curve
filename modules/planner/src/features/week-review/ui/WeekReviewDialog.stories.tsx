import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, HOUR, isSession, MIN_LOGGED, parseLocal, ymd } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import { weekDraft } from '@lc/plan-domain/notes'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { draftNote } from '../model/draft-text'
import { WeekReviewDialog } from './WeekReviewDialog'

const meta = {
  title: 'Planner/Features/WeekReviewDialog',
  component: WeekReviewDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 620 } } },
  args: {
    plan: fixturePlan,
    monday: fixtureWeek,
    now: fixtureNow,
    onCatchUp: fn(),
    onNextWeek: fn(),
    onClose: fn(),
  },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof WeekReviewDialog>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The fixture's week in progress: part of it is done, nothing is missed yet. None of it is logged, so the week has
 * no pace yet and says from how many logged sessions it will.
 */
export const WeekInProgress: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const wait = m.dash_pace_wait({ count: MIN_LOGGED })
    // The note follows how much of the week is logged.
    await waitFor(() => expect(body.getByText((text) => text.endsWith(` · ${wait}`))).toBeVisible())
  },
}

/** The same week looked at a week later: what was not done by then counts as missed and can be caught up. */
export const WithMissedSessions: Story = { args: { now: fixtureNow + 7 * DAY } }

const missedOne = fixturePlan.events
  .filter(
    (e) => isSession(e) && !e.done && parseLocal(e.start) >= fixtureWeek && parseLocal(e.end) < fixtureNow + 7 * DAY,
  )
  .toSorted((a, b) => a.start.localeCompare(b.start))
  .at(0)

/** A missed session moved by one click to the nearest slot, two hours past the budget: the line under the list says so. */
export const MissedMovedOverTheBudget: Story = {
  args: {
    now: fixtureNow + 7 * DAY,
    actions: {
      done: fn(),
      skip: fn(),
      unskip: fn(),
      move: fn(() => ({ s: fixtureNow + 8 * DAY, e: fixtureNow + 8 * DAY + HOUR, over: 2, overDay: 0 })),
    },
  },
  play: async ({ args, canvasElement }) => {
    if (!missedOne) throw new Error('no missed session in the fixture week')
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.session_actions({ title: missedOne.title }) }))
    await userEvent.click(await body.findByRole('menuitem', { name: m.move_next_free() }))
    await expect(args.actions?.move).toHaveBeenCalledWith(expect.objectContaining({ uid: missedOne.uid }))
    const over = await body.findByText(asRead(m.moved_over_week({ hours: fmtHours(2) })))
    await expect(over.closest('[role="status"]')).toHaveTextContent(m.moved_to({ when: '' }).trim())
  },
}

function ClosedByThePage(args: ComponentProps<typeof WeekReviewDialog>) {
  const [monday, setMonday] = useState(args.monday)
  return (
    <>
      {monday === null && <p>Let go</p>}
      <WeekReviewDialog {...args} monday={monday} onClose={() => setMonday(null)} />
    </>
  )
}

/** Closing fades out with the week it showed, not with an empty body. */
export const ClosingKeepsTheWeek: Story = {
  render: (args) => <ClosedByThePage {...args} />,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const body = within(doc.body)
    const wait = m.dash_pace_wait({ count: MIN_LOGGED })
    await waitFor(() => expect(body.getByText((text) => text.endsWith(` · ${wait}`))).toBeVisible())
    doc.querySelector('dialog')?.requestClose()
    // Read as the page lets go, within the fade: a later look could come after the dialog let go too.
    const closing = await waitFor(() => {
      if (!body.queryByText('Let go')) throw new Error('The page still shows the week')
      return doc.querySelector('dialog')?.textContent
    })
    await expect(closing).toContain(wait)
  },
}

const draftOf = (plan: typeof fixturePlan) => draftNote(weekDraft(plan, new Map(), fixtureWeek, fixtureNow))

/**
 * A week without a kept review opens on the draft the rules make of it, with the week's hours against its capacity in
 * it; nothing is stored until the person keeps it, and a chat can be asked to write it up (WKR-start).
 */
export const OpensOnADraft: Story = {
  args: { onChange: fn(async () => {}) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const box = await body.findByRole('textbox', { name: m.review_note() })
    await expect(box).toHaveValue(draftOf(fixturePlan))
    await expect(draftOf(fixturePlan)).toContain(m.review_draft_hours({ done: fmtHours(4), capacity: fmtHours(12) }))
    // The dialog fades in: a look the moment it is found can still see it transparent.
    await waitFor(() => expect(body.getByText(m.review_draft_hint())).toBeVisible())
    await expect(body.getByRole('button', { name: m.review_draft_ask() })).toBeVisible()
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.review_save() }))
    await waitFor(() =>
      expect(args.onChange).toHaveBeenCalledWith({
        type: 'week.review',
        week: ymd(fixtureWeek),
        note: draftOf(fixturePlan),
      }),
    )
  },
}

const kept: typeof fixturePlan = {
  ...fixturePlan,
  weekNotes: [
    {
      week: ymd(fixtureWeek),
      note: 'My own words',
      planned: 4,
      done: 2,
      spent: 2,
      missed: 0,
      skipped: 0,
      goals: 0,
      goalsMet: 0,
    },
  ],
}

/** A review already kept is shown as written: the draft never takes its place (WKR-start). */
export const KeptReviewIsNotReplaced: Story = {
  args: { plan: kept, onChange: fn(async () => {}) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole('textbox', { name: m.review_note() })).toHaveValue('My own words')
    await expect(body.queryByText(m.review_draft_hint())).toBeNull()
  },
}
