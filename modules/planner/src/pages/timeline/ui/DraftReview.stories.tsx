import { m } from '@lc/i18n/messages'
import { DAY, isSession, parseLocal, toLocalString } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { previewUpdate } from '@lc/plan-domain/protocol'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, waitFor, within } from 'storybook/test'

import { DraftReview } from './DraftReview'

// A course's open sessions dragged a week later on the timeline.
const calendar = fixturePlan.events.find((e) => isSession(e) && !e.done && parseLocal(e.start) >= fixtureNow)?.calendar
const moving = fixturePlan.events.filter(
  (e) => e.calendar === calendar && isSession(e) && !e.done && !e.rrule && parseLocal(e.start) >= fixtureNow,
)
const preview = previewUpdate(fixturePlan, [
  {
    type: 'events.move',
    reason: 'drag',
    calendar: calendar ?? '',
    moves: moving.map((e) => ({
      uid: e.uid,
      start: toLocalString(parseLocal(e.start) + 7 * DAY),
      end: toLocalString(parseLocal(e.end) + 7 * DAY),
    })),
  },
])

const meta = {
  title: 'Planner/Page/Timeline/DraftReview',
  component: DraftReview,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 720 } } },
  args: { open: true, plan: fixturePlan, preview, ready: true, saving: false, onApply: fn(), onClose: fn() },
  argTypes: { plan: { control: false }, preview: { control: false } },
} satisfies Meta<typeof DraftReview>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The review of a timeline draft lists every session it moves under the week it lands in, with no cap, and each week
 * the draft touches with its hours before and after against the budget.
 */
export const EveryMoveAndItsWeeks: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog')
    await expect(dialog.querySelectorAll('[data-change-row]')).toHaveLength(preview.diff.changed.length)
    await expect(dialog.querySelector('[data-weeks="list"]')).not.toBeNull()
    await waitFor(() => expect(within(dialog).getByRole('heading', { name: m.preview_weeks() })).toBeVisible())
  },
}
