import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactNode } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { Button } from './button'
import { Modal } from './modal'

const meta = {
  title: 'UI kit/Modal',
  component: Modal,
  parameters: {
    dialog: true,
    docs: {
      // A modal dialog covers the whole document, so on a docs page each one gets its own frame.
      story: { inline: false, iframeHeight: 420 },
    },
  },
  args: {
    open: true,
    onClose: fn(),
    title: 'Remove the calendar?',
    closeLabel: 'Close',
    meta: 'Its 12 events go to the trash and can be restored for 30 days.',
    footer: (
      <>
        <Button>Cancel</Button>
        <Button primary>Remove</Button>
      </>
    ),
    children: null,
  },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof Modal>

export default meta
type Story = StoryObj<typeof meta>

/** 560 px: a question or a short form. */
export const Normal: Story = {}

/** 760 px: a list or a comparison. */
export const Wide: Story = { args: { size: 'wide' } }

/** Fills the window up to 1120 px: a document to read. */
export const Full: Story = { args: { size: 'full' } }

/** Anchored near the top, so the box does not jump while the results under a search field change height. */
export const Top: Story = {
  args: {
    top: true,
    title: 'Search',
    meta: undefined,
    footer: undefined,
    children: <input className="w-full bg-transparent text-[17px] outline-none" placeholder="Type to search…" />,
  },
}

/**
 * Beside the element it is about, with the page behind left readable: for a form whose result shows on the page
 * while it is filled in, such as a new event drawn on the calendar. Here the element is the page's first button.
 */
export const Anchored: Story = { args: { anchor: () => document.querySelector('button') } }

function rows(first?: ReactNode) {
  return (
    <>
      {first}
      {Array.from({ length: 60 }, (_, i) => (
        <p key={i} data-row={i}>
          Row {i}
        </p>
      ))}
    </>
  )
}

const long = {
  title: 'Settings',
  closeLabel: 'Close',
  footer: <Button>Done</Button>,
  children: rows(),
}

const pause = async (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function dialogOf() {
  return within(document.body).getByRole('dialog')
}

/** The title row and the button row stay in view while the body scrolls under them. */
export const FrameStaysInView: Story = {
  args: { ...long },
  play: async () => {
    const dlg = dialogOf()
    dlg.scrollTop = (dlg.scrollHeight - dlg.clientHeight) / 2
    await waitFor(() => expect(dlg.scrollTop).toBeGreaterThan(0))
    const box = dlg.getBoundingClientRect()
    const heading = within(dlg).getByRole('heading', { name: 'Settings' }).getBoundingClientRect()
    const done = within(dlg).getByRole('button', { name: 'Done' }).getBoundingClientRect()
    await expect(heading.top).toBeGreaterThanOrEqual(box.top)
    await expect(done.bottom).toBeLessThanOrEqual(box.bottom)
  },
}

export const NamedByItsTitle: Story = {
  args: { ...long },
  play: async () => {
    const dlg = within(document.body).getByRole('dialog', { name: 'Settings' })
    await expect(within(dlg).getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument()
  },
}

export const CloseButtonClosesOnce: Story = {
  args: { ...long },
  play: async ({ args }) => {
    const dlg = dialogOf()
    await userEvent.click(within(dlg).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(dlg).not.toHaveAttribute('open'))
    // A second call would come from the `close` event or later: waiting for the first one alone would miss it.
    await pause(50)
    await expect(args.onClose).toHaveBeenCalledTimes(1)
  },
}

/** The focus goes to the first control of the body, not to the close button before it. */
export const OpensOnTheBody: Story = {
  args: { ...long, children: rows(<input aria-label="Name" />) },
  play: async () => {
    await expect(within(dialogOf()).getByRole('textbox', { name: 'Name' })).toHaveFocus()
  },
}

/** An element marked `data-autofocus` wins over the first control of the body. */
export const AutofocusWinsOverFirstControl: Story = {
  args: {
    ...long,
    children: (
      <>
        <input aria-label="First" />
        <input aria-label="Wanted" data-autofocus />
      </>
    ),
  },
  play: async () => {
    await expect(within(dialogOf()).getByRole('textbox', { name: 'Wanted' })).toHaveFocus()
  },
}

/** A hidden input is not a control: the focus skips it. */
export const HiddenInputIsSkipped: Story = {
  args: {
    ...long,
    children: (
      <>
        <input type="hidden" name="id" value="1" />
        <input aria-label="Name" />
      </>
    ),
  },
  play: async () => {
    await expect(within(dialogOf()).getByRole('textbox', { name: 'Name' })).toHaveFocus()
  },
}

export const HeadContentStaysUnderTitle: Story = {
  args: { ...long, head: <p>Under the title</p> },
  play: async () => {
    const dlg = dialogOf()
    dlg.scrollTop = (dlg.scrollHeight - dlg.clientHeight) / 2
    await waitFor(() => expect(dlg.scrollTop).toBeGreaterThan(0))
    const under = within(dlg).getByText('Under the title').getBoundingClientRect()
    const first = dlg.querySelector('[data-row="0"]')?.getBoundingClientRect()
    // The first row has scrolled out above the dialog while the text stays under the title.
    await expect(first?.bottom ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(dlg.getBoundingClientRect().top)
    await expect(under.top).toBeGreaterThanOrEqual(dlg.getBoundingClientRect().top)
  },
}

export const LongTitleKeepsTheClose: Story = {
  args: { ...long, title: 'W'.repeat(200) },
  play: async () => {
    const dlg = dialogOf()
    const box = dlg.getBoundingClientRect()
    const close = within(dlg).getByRole('button', { name: 'Close' }).getBoundingClientRect()
    await expect(close.right).toBeLessThanOrEqual(box.right)
    await expect(close.top).toBeGreaterThanOrEqual(box.top)
  },
}
