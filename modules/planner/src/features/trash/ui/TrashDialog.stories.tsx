import { m } from '@lc/i18n/messages'
import { emptyTrash } from '@lc/plan-domain'
import { fixturePlan, fixtureTrash, itemAt } from '@lc/plan-domain/fixtures'
import { modalScroller } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { TrashDialog } from './TrashDialog'

const meta = {
  title: 'Planner/Features/TrashDialog',
  component: TrashDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 480 } } },
  args: { open: true, plan: fixturePlan, trash: fixtureTrash, onChange: fn(async () => {}), onClose: fn() },
  argTypes: { plan: { control: false }, trash: { control: false } },
} satisfies Meta<typeof TrashDialog>

export default meta
type Story = StoryObj<typeof meta>

const journey = itemAt(fixtureTrash.calendars).calendar
const first = itemAt(fixtureTrash.events, 0).event
const second = itemAt(fixtureTrash.events, 1).event
const titles = [journey.name, first.title, second.title]

const screen = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)
const box = (title: string) => ({ name: m.list_select({ title }) })

/** Waits for the dialog to finish growing in: until then nothing in it counts as visible. */
async function shown(canvasElement: HTMLElement) {
  const dialog = await screen(canvasElement).findByRole('dialog', { name: m.trash() })
  await waitFor(() => expect(dialog).toBeVisible())
}

/** Ticks the row with this title once the dialog is shown. */
async function pick(canvasElement: HTMLElement, title: string) {
  await shown(canvasElement)
  await userEvent.click(screen(canvasElement).getByRole('checkbox', box(title)))
}

const ticks = (canvasElement: HTMLElement) =>
  titles.map((title) => screen(canvasElement).getByRole('checkbox', box(title)).matches(':checked'))

export const Default: Story = {}

/** Nothing to pick: no selection line. */
export const Empty: Story = {
  args: { trash: emptyTrash() },
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await ui.findByText(m.trash_empty())
    await expect(ui.queryByRole('checkbox', { name: m.trash_select_all() })).toBeNull()
  },
}

/** A ticked row swaps the buttons for ones that act on the selection. */
export const TickingARowChangesTheButtonRow: Story = {
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    await expect(ui.getByRole('button', { name: m.trash_restore_selected({ count: 1 }) })).toBeVisible()
    await expect(ui.getByRole('button', { name: m.trash_delete_selected({ count: 1 }) })).toBeVisible()
    await expect(ui.getByText(m.list_selected({ count: 1 }))).toBeVisible()
    await expect(ui.queryByRole('button', { name: m.trash_restore_all() })).toBeNull()
    await expect(ui.queryByRole('button', { name: m.trash_empty_now() })).toBeNull()
  },
}

export const SelectAllGoesMixedAndBack: Story = {
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    const all = ui.getByRole('checkbox', { name: m.trash_select_all() })
    await expect(all).toBePartiallyChecked()
    await expect(all).not.toBeChecked()
    await userEvent.click(all)
    await expect(ticks(canvasElement)).toEqual([true, true, true])
    await expect(all).not.toBePartiallyChecked()
    await expect(ui.getByText(m.list_selected({ count: 3 }))).toBeVisible()
    await userEvent.click(all)
    await expect(ticks(canvasElement)).toEqual([false, false, false])
    await expect(ui.getByRole('button', { name: m.trash_restore_all() })).toBeVisible()
  },
}

export const DeleteChosenAsksFirst: Story = {
  play: async ({ args, canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, journey.name)
    await pick(canvasElement, first.title)
    await userEvent.click(ui.getByRole('button', { name: m.trash_delete_selected({ count: 2 }) }))
    await expect(args.onChange).not.toHaveBeenCalled()
    await expect(ui.getByText(m.trash_delete_confirm({ count: 2 }))).toBeVisible()
    await userEvent.click(ui.getByRole('button', { name: m.trash_delete_now() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'trash.empty',
      calendars: [journey.id],
      events: [first.uid],
    })
  },
}

/** The number asked is the number deleted: a new choice takes the question back. */
export const ChangingTheChoiceCancelsTheQuestion: Story = {
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    await userEvent.click(ui.getByRole('button', { name: m.trash_delete_selected({ count: 1 }) }))
    await expect(ui.getByText(m.trash_delete_confirm({ count: 1 }))).toBeVisible()
    await pick(canvasElement, second.title)
    await expect(ui.queryByText(m.trash_delete_confirm({ count: 1 }))).toBeNull()
    await expect(ui.getByRole('button', { name: m.trash_delete_selected({ count: 2 }) })).toBeVisible()
  },
}

/** One row goes without a question: the undo bar and History bring it back. */
export const RowDeleteRunsAtOnce: Story = {
  play: async ({ args, canvasElement }) => {
    const ui = screen(canvasElement)
    await shown(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.trash_delete_one({ title: second.title }) }))
    await expect(args.onChange).toHaveBeenCalledOnce()
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'trash.empty', events: [second.uid] })
  },
}

export const RestoreSelected: Story = {
  play: async ({ args, canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    await pick(canvasElement, second.title)
    await userEvent.click(ui.getByRole('button', { name: m.trash_restore_selected({ count: 2 }) }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'trash.restore',
      calendars: [],
      events: [first.uid, second.uid],
    })
  },
}

export const EmptyAsksWithTheCount: Story = {
  play: async ({ args, canvasElement }) => {
    const ui = screen(canvasElement)
    await shown(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.trash_empty_now() }))
    await expect(ui.getByText(m.trash_delete_confirm({ count: 3 }))).toBeVisible()
    await userEvent.click(ui.getByRole('button', { name: m.trash_delete_now() }))
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'trash.empty' })
  },
}

export const AFailedSaveKeepsTheChoice: Story = {
  args: {
    onChange: fn(async () => {
      throw new Error('offline')
    }),
  },
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    await userEvent.click(ui.getByRole('button', { name: m.trash_delete_selected({ count: 1 }) }))
    await userEvent.click(ui.getByRole('button', { name: m.trash_delete_now() }))
    await expect(await ui.findByRole('alert')).toBeVisible()
    await expect(ui.getByRole('checkbox', box(first.title))).toBeChecked()
    await expect(ui.queryByText(m.trash_delete_confirm({ count: 1 }))).toBeNull()
  },
}

function TrashThatChanges(args: ComponentProps<typeof TrashDialog>) {
  const [trash, setTrash] = useState(args.trash)
  return (
    <>
      <button type="button" onClick={() => setTrash({ ...args.trash, events: args.trash.events.slice(1) })}>
        Drop the first
      </button>
      <button type="button" onClick={() => setTrash(args.trash)}>
        Bring it back
      </button>
      <TrashDialog {...args} trash={trash} />
    </>
  )
}

/** A picked item that leaves the trash some other way leaves the choice too, and is not ticked when it returns. */
export const PickedItemsLeaveWithTheTrash: Story = {
  render: (args) => <TrashThatChanges {...args} />,
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    await userEvent.click(ui.getByRole('button', { name: 'Drop the first' }))
    await expect(await ui.findByRole('button', { name: m.trash_restore_all() })).toBeVisible()
    await userEvent.click(ui.getByRole('button', { name: 'Bring it back' }))
    await expect(await ui.findByRole('checkbox', box(first.title))).not.toBeChecked()
  },
}

function Reopens(args: ComponentProps<typeof TrashDialog>) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Reopen
      </button>
      <TrashDialog {...args} open={open} onClose={() => setOpen(false)} />
    </>
  )
}

export const ClearsOnClose: Story = {
  render: (args) => <Reopens {...args} />,
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    const close = ui.getAllByRole('button', { name: m.close() }).at(-1)
    if (close) await userEvent.click(close)
    await waitFor(() => expect(ui.queryByRole('dialog')).toBeNull())
    await userEvent.click(ui.getByRole('button', { name: 'Reopen' }))
    await expect(await ui.findByRole('checkbox', box(first.title))).not.toBeChecked()
  },
}

/** Closing takes the question back too: reopened, the trash cannot be emptied with one click. */
export const TheQuestionDoesNotOutliveTheDialog: Story = {
  render: (args) => <Reopens {...args} />,
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await shown(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.trash_empty_now() }))
    await expect(ui.getByText(m.trash_delete_confirm({ count: 3 }))).toBeVisible()
    const close = ui.getAllByRole('button', { name: m.close() }).at(-1)
    if (close) await userEvent.click(close)
    await waitFor(() => expect(ui.queryByRole('dialog')).toBeNull())
    await userEvent.click(ui.getByRole('button', { name: 'Reopen' }))
    await shown(canvasElement)
    await expect(ui.queryByText(m.trash_delete_confirm({ count: 3 }))).toBeNull()
    await expect(ui.getByRole('button', { name: m.trash_empty_now() })).toBeVisible()
  },
}

let release = () => {}

/** While one save runs, the actions wait: a double click stores one change, not two. */
export const ASecondClickWaitsForTheFirst: Story = {
  args: {
    onChange: fn(
      async () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    ),
  },
  play: async ({ args, canvasElement }) => {
    const ui = screen(canvasElement)
    await shown(canvasElement)
    const remove = ui.getByRole('button', { name: m.trash_delete_one({ title: second.title }) })
    await userEvent.dblClick(remove)
    await expect(args.onChange).toHaveBeenCalledOnce()
    await expect(ui.getByRole('button', { name: m.trash_restore_all() })).toBeDisabled()
    release()
    await waitFor(() => expect(ui.getByRole('button', { name: m.trash_restore_all() })).toBeEnabled())
  },
}

/** The question takes the focus, on Cancel, so a keyboard is not dropped out of the dialog. */
export const TheQuestionTakesTheFocus: Story = {
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, first.title)
    ui.getByRole('button', { name: m.trash_delete_selected({ count: 1 }) }).focus()
    await userEvent.keyboard('{Enter}')
    await expect(ui.getByRole('button', { name: m.cancel() })).toHaveFocus()
  },
}

const longTrash = {
  ...fixtureTrash,
  events: Array.from({ length: 14 }, (_, i) => {
    const item = itemAt(fixtureTrash.events, 0)
    return { ...item, event: { ...item.event, uid: `${item.event.uid}-${i}`, title: `${item.event.title} ${i}` } }
  }),
}

/** Taking the focus does not scroll the list: the rows stay where the person was looking. */
export const TheQuestionKeepsThePlace: Story = {
  args: { trash: longTrash },
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await pick(canvasElement, `${first.title} 0`)
    const dialog = canvasElement.ownerDocument.querySelector('dialog')
    if (!dialog) throw new Error('no dialog')
    const scroller = modalScroller(dialog)
    await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
    // A native click: the test tool's own click focuses the button with a scroll of its own, which a pointer does not.
    ui.getByRole('button', { name: m.trash_delete_selected({ count: 1 }) }).click()
    await waitFor(() => expect(ui.getByRole('button', { name: m.cancel() })).toHaveFocus())
    await expect(scroller.scrollTop).toBe(0)
  },
}

/** On a phone every row control is a 44 px target and nothing pushes the dialog sideways. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const ui = screen(canvasElement)
    await shown(canvasElement)
    await expect(window.innerWidth).toBeLessThan(768)
    const targets = titles.flatMap((title) => [
      ui.getByRole('checkbox', box(title)).closest('label'),
      ui.getByRole('button', { name: `${m.restore()}: ${title}` }),
      ui.getByRole('button', { name: m.trash_delete_one({ title }) }),
    ])
    await expect(Math.min(...targets.map((target) => target?.offsetHeight ?? 0))).toBeGreaterThanOrEqual(44)
    // The controls must leave the title room to be read.
    await expect(Math.min(...titles.map((title) => ui.getByText(title).offsetWidth))).toBeGreaterThan(150)
    const dialog = canvasElement.ownerDocument.querySelector('dialog')
    await expect(dialog?.scrollWidth ?? Infinity).toBeLessThanOrEqual(dialog?.clientWidth ?? 0)
  },
}
