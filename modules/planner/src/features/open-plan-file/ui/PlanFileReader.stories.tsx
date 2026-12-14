import { m } from '@lc/i18n/messages'
import { goalOf, isSession, type PlanFileInfo } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { PlanFileReader } from './PlanFileReader'

const file: PlanFileInfo = {
  id: 'plan-a',
  name: 'Before the holidays',
  versions: [
    { id: 'v-2', at: '2026-12-01T09:30:00.000Z', note: 'Moved the labs', title: 'AI Agent Engineer', events: 151 },
    { id: 'v-1', at: '2026-11-24T18:00:00.000Z', note: '', title: 'AI Agent Engineer', events: 149 },
  ],
}

/** A library that keeps nothing: enough to show the tab. */
const library = {
  list: fn(async () => [file]),
  read: fn(async () => fixturePlan),
  save: fn(async () => file),
  rename: fn(async () => {}),
  remove: fn(async () => {}),
}

const meta = {
  title: 'Planner/Features/PlanFileReader',
  component: PlanFileReader,
  parameters: { dialog: true, layout: 'fullscreen', docs: { story: { inline: false, iframeHeight: 720 } } },
  args: {
    open: true,
    shown: { name: 'plan.json', plan: fixturePlan },
    project: fixturePlan,
    onOpen: fn(),
    onClose: fn(),
  },
  argTypes: { shown: { control: false }, project: { control: false } },
} satisfies Meta<typeof PlanFileReader>

export default meta
type Story = StoryObj<typeof meta>

export const Overview: Story = {}

function ClosedByThePage(args: ComponentProps<typeof PlanFileReader>) {
  const [open, setOpen] = useState(args.open)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {!open && <p>Let go</p>}
      <PlanFileReader {...args} open={open} onClose={() => setOpen(false)} />
    </>
  )
}

/** Closing fades out with the document it showed, not with an empty body; opened again, it starts over. */
export const ClosingKeepsTheDocument: Story = {
  render: (args) => <ClosedByThePage {...args} />,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const body = within(doc.body)
    await userEvent.click(await body.findByRole('button', { name: m.reader_tab_source() }))
    doc.querySelector('dialog')?.requestClose()
    // Read as the page lets go, within the fade: a later look could come after the dialog let go too.
    const closing = await waitFor(() => {
      if (!body.queryByText('Let go')) throw new Error('The page still shows the reader')
      return doc.querySelector('dialog')?.textContent
    })
    await expect(closing).toContain('"weeklyBudgetHours"')
    await waitFor(() => expect(doc.querySelector('dialog')).toBeNull())
    await userEvent.click(body.getByRole('button', { name: 'Open' }))
    await expect(await body.findByRole('button', { name: m.reader_tab_overview() })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

/** Dispatches `type` carrying `dataTransfer` on `target`, as a drag does; true when the default was prevented. */
function drag(target: Element, type: 'dragover' | 'drop', dataTransfer: DataTransfer): boolean {
  const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

/**
 * A file dropped anywhere on the reader opens in it, on the title row too: left to the browser, a drop would open
 * the file in the tab instead. While it is dragged over, the reader is outlined. Dragged text is left alone, to drop
 * into a field.
 */
export const DropOnTheTitleRow: Story = {
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const body = within(doc.body)
    const heading = await body.findByRole('heading', { level: 2 })
    const text = new DataTransfer()
    text.setData('text/plain', 'A note')
    await expect(drag(heading, 'dragover', text)).toBe(false)
    const plan = { ...fixturePlan, meta: { ...fixturePlan.meta, title: 'Dropped plan' } }
    const dropped = new DataTransfer()
    dropped.items.add(new File([JSON.stringify(plan)], 'dropped.json', { type: 'application/json' }))
    await expect(drag(heading, 'dragover', dropped)).toBe(true)
    const zone = doc.querySelector('[data-modal-body] > div')
    await waitFor(() => expect(zone && getComputedStyle(zone).outlineStyle).toBe('dashed'))
    await expect(drag(heading, 'drop', dropped)).toBe(true)
    await waitFor(() => expect(heading).toHaveTextContent('Dropped plan'))
    await expect(zone && getComputedStyle(zone).outlineStyle).toBe('none')
  },
}

/** The third tab: the file as text, exactly as it is on disk. */
export const Source: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body)
    // The dialog opens in an effect, after the first render: wait for it.
    const tabs = itemAt(await dialog.findAllByRole('group'))
    await userEvent.click(itemAt(within(tabs).getAllByRole('button'), 2))
    await expect(dialog.getByText(/"weeklyBudgetHours"/)).toBeInTheDocument()
  },
}

/**
 * With `library` the reader lists the plan files the host keeps: each with its versions, to view, compare with the
 * one before, open for editing, rename and delete. The form on top saves the plan on screen.
 */
export const Library: Story = {
  args: { library, now: fixtureNow },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body)
    const tabs = itemAt(await dialog.findAllByRole('group'))
    await userEvent.click(itemAt(within(tabs).getAllByRole('button'), 3))
    await expect(await dialog.findByText('Before the holidays')).toBeInTheDocument()
  },
}

/**
 * The last tab works with any AI chat: it gives a brief to copy and takes the answer back. A pasted update is
 * checked against the plan and shown as what it adds, removes and changes before `onApply` gets its changes. The
 * rules it breaks are listed to check: here a session on a Saturday.
 */
export const AiChat: Story = {
  args: { now: fixtureNow, onApply: fn(async () => {}) },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body)
    const tabs = itemAt(await dialog.findAllByRole('group'))
    const buttons = within(tabs).getAllByRole('button')
    await userEvent.click(itemAt(buttons, buttons.length - 1))
    const update = {
      summary: 'One more session on Saturday.',
      changes: [
        {
          type: 'event.add',
          event: {
            calendar: 'certs',
            title: 'GE Agent Dev — Extra',
            start: '2026-12-05T12:00',
            end: '2026-12-05T13:00',
          },
        },
      ],
    }
    await userEvent.click(itemAt(dialog.getAllByRole('textbox'), 1))
    await userEvent.paste(JSON.stringify(update))
    await expect(await dialog.findByText('One more session on Saturday.')).toBeInTheDocument()
    await expect(dialog.getByText('GE Agent Dev — Extra')).toBeInTheDocument()
    const warnings = dialog.getAllByRole('status').find((status) => status.querySelector('li'))
    await expect(warnings).toHaveTextContent(/GE Agent Dev — Extra/)
  },
}

const unfinished = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done))
const withGoal = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && goalOf(e)))

/**
 * A chat that writes a session's goal into its description is refused with the reason, as the MCP tools and
 * `/api/plan-update` refuse it: the goal is drafted with `goal.draft` and the person answers it.
 */
export const AiChatGoalIsDrafted: Story = {
  args: { now: fixtureNow, onApply: fn(async () => {}) },
  play: async ({ args, canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body)
    const tabs = itemAt(await dialog.findAllByRole('group'))
    const buttons = within(tabs).getAllByRole('button')
    await userEvent.click(itemAt(buttons, buttons.length - 1))
    const update = {
      changes: [
        { type: 'goal.draft', goals: [{ uid: withGoal.uid, goal: 'конспект готов' }] },
        {
          type: 'event.patch',
          uid: withGoal.uid,
          patch: { description: `${withGoal.description}\nDone: конспект готов` },
        },
      ],
    }
    await userEvent.click(itemAt(dialog.getAllByRole('textbox'), 1))
    await userEvent.paste(JSON.stringify(update))
    await expect(await dialog.findByText(/Change 2 \(event\.patch\).*send goal\.draft/)).toBeInTheDocument()
    await expect(args.onApply).not.toHaveBeenCalled()
  },
}

/** An update that only marks a session done is a change too: it is listed with what it does to the session. */
export const AiChatProgress: Story = {
  args: { now: fixtureNow, onApply: fn(async () => {}) },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body)
    const tabs = itemAt(await dialog.findAllByRole('group'))
    const buttons = within(tabs).getAllByRole('button')
    await userEvent.click(itemAt(buttons, buttons.length - 1))
    const update = { summary: 'Finished one.', changes: [{ type: 'events.done', uids: [unfinished.uid], done: true }] }
    await userEvent.click(itemAt(dialog.getAllByRole('textbox'), 1))
    await userEvent.paste(JSON.stringify(update))
    await expect(await dialog.findByText('Finished one.')).toBeInTheDocument()
    await expect(dialog.getByText(m.file_changed({ count: 1 }))).toBeInTheDocument()
    const rows = dialog.getAllByText(unfinished.title).map((title) => title.closest('li'))
    await expect(rows.some((row) => row?.textContent.endsWith(m.diff_done()))).toBe(true)
  },
}
