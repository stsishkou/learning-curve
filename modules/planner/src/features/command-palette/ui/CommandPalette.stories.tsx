import { m } from '@lc/i18n/messages'
import { isSession, type Plan } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { setLetterKeys } from '@lc/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fireEvent, fn, waitFor, within } from 'storybook/test'

import { CommandPalette } from './CommandPalette'

const meta = {
  title: 'Planner/Features/CommandPalette',
  component: CommandPalette,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 520 } } },
  args: {
    open: true,
    plan: fixturePlan,
    commands: [
      { id: 'today', group: 'Go to', label: 'Today', keys: 'T', run: fn() },
      { id: 'next', group: 'Go to', label: 'Next week', keys: '→', run: fn() },
      { id: 'week', group: 'View', label: 'Week', keys: 'W', run: fn() },
      { id: 'month', group: 'View', label: 'Month', keys: 'M', run: fn() },
      { id: 'theme-dark', group: 'Theme', label: 'Dark', run: fn() },
    ],
    onSelectEvent: fn(),
    onClose: fn(),
  },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof CommandPalette>

export default meta
type Story = StoryObj<typeof meta>

/** With an empty field the palette lists every command under its group; typing filters them. */
export const Commands: Story = {}

/** Two letters or more also search the events of the plan; Enter opens the first match. */
export const SearchingEvents: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    // The dialog opens in an effect, after the first render: wait for it.
    const input = await body.findByRole('combobox')
    // Not `userEvent.type`: here it writes through the value tracker React keeps on the input, so React sees
    // no change and `onChange` never runs. `fireEvent.change` sets the value the way the browser does.
    await fireEvent.change(input, { target: { value: 'ADK' } })
    const [first] = await body.findAllByRole('option')
    await expect(first).toHaveTextContent('ADK')
    // Sent to the input itself: on a docs page the story sits in a frame that may not have the focus.
    await fireEvent.keyDown(input, { key: 'Enter' })
    await expect(args.onSelectEvent).toHaveBeenCalledWith(expect.objectContaining({ calendar: 'certs' }))
  },
}

const adk = fixturePlan.events.filter((e) => isSession(e) && e.title.includes('ADK') && !e.rrule)
const [doneAdk, skippedAdk] = adk
const withOutcomes: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e === doneAdk ? { ...e, done: true } : e === skippedAdk ? { ...e, done: true, skipped: true } : e,
  ),
}

/** A done event is found with a grey title and ✓, a skipped one with the word in grey; neither is struck through. */
export const SearchingDoneAndSkipped: Story = {
  args: { plan: withOutcomes },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const input = await body.findByRole('combobox')
    await fireEvent.change(input, { target: { value: 'ADK' } })
    const options = await body.findAllByRole('option')
    const optionOf = (title: string | undefined) => options.find((o) => title && o.textContent.includes(title))
    const done = optionOf(doneAdk?.title)
    const skipped = optionOf(skippedAdk?.title)
    await expect(done).toHaveTextContent('✓')
    await expect(skipped).toHaveTextContent(m.skipped_mark())
    for (const option of [done, skipped]) {
      const title = option?.querySelector('.truncate')
      await expect(title && getComputedStyle(title).textDecorationLine).toBe('none')
    }
  },
}

/** While the letter keys switch is off the search shows no single-character key; the arrow keeps its hint. */
export const KeyHintsFollowTheSwitch: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByRole('combobox')
    const hints = () =>
      [...canvasElement.ownerDocument.querySelectorAll('[role="option"] kbd')].map((k) => k.textContent)
    await expect(hints()).toEqual(['T', '→', 'W', 'M'])
    setLetterKeys(false)
    try {
      await waitFor(() => expect(hints()).toEqual(['→']))
    } finally {
      setLetterKeys(true)
    }
  },
}

/**
 * A line with a time is offered as a new event, first in the list: a day (`tomorrow`, a weekday, `23.11`) and a
 * length (`1h`, `30 min`) are optional. Enter hands it to `onQuickAdd`.
 */
export const QuickEvent: Story = {
  args: { onQuickAdd: fn(), now: fixtureNow },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    const input = await body.findByRole('combobox')
    await fireEvent.change(input, { target: { value: 'Review tomorrow 14:00 1.5h' } })
    const [first] = await body.findAllByRole('option')
    await expect(first).toHaveTextContent('Review')
    await fireEvent.keyDown(input, { key: 'Enter' })
    await expect(args.onQuickAdd).toHaveBeenCalledWith(expect.objectContaining({ title: 'Review' }))
  },
}
