import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactNode } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { Button } from './button'
import { Modal } from './modal'
import { modalScroller } from './testing'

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
    const body = modalScroller(dlg)
    body.scrollTop = (body.scrollHeight - body.clientHeight) / 2
    await waitFor(() => expect(body.scrollTop).toBeGreaterThan(0))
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
    // The `close` event comes a task after the dialog shuts, later still on a busy machine.
    await waitFor(() => expect(args.onClose).toHaveBeenCalled())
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
    const body = modalScroller(dlg)
    body.scrollTop = (body.scrollHeight - body.clientHeight) / 2
    await waitFor(() => expect(body.scrollTop).toBeGreaterThan(0))
    const under = within(dlg).getByText('Under the title').getBoundingClientRect()
    const first = dlg.querySelector('[data-row="0"]')?.getBoundingClientRect()
    // The first row has scrolled out above the dialog while the text stays under the title.
    await expect(first?.bottom ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(dlg.getBoundingClientRect().top)
    await expect(under.top).toBeGreaterThanOrEqual(dlg.getBoundingClientRect().top)
  },
}

const PHONE = { viewport: { value: 'mobile1', isRotated: false } }

/**
 * On a phone every button and link of the button row is a 44 px target, those inside a group too; a link's label
 * sits in its middle, and a line of text keeps its own height.
 */
export const PhoneFooterTargets: Story = {
  globals: PHONE,
  args: {
    footer: (
      <>
        <span className="mr-auto text-[13px] text-muted">2 without a time</span>
        <span className="mr-auto flex flex-wrap items-center gap-2">
          <Button>Restore all</Button>
          <Button>Empty</Button>
        </span>
        <Button>Cancel</Button>
        <a className="rounded-[10px] border border-ink bg-ink px-3.5 py-2 font-medium text-bg" href="#connect">
          Connect
        </a>
      </>
    ),
  },
  play: async () => {
    const dlg = dialogOf()
    await expect(dlg.clientWidth).toBeLessThan(420)
    const targets = [
      ...['Restore all', 'Empty', 'Cancel'].map((name) => within(dlg).getByRole('button', { name })),
      within(dlg).getByRole('link', { name: 'Connect' }),
    ]
    // The layout size: the box on screen is still scaled down while the dialog grows in.
    await expect(Math.min(...targets.map((target) => target.offsetHeight))).toBeGreaterThanOrEqual(44)
    await expect(within(dlg).getByText('2 without a time').offsetHeight).toBeLessThan(30)
    const link = within(dlg).getByRole('link', { name: 'Connect' })
    const label = document.createRange()
    label.selectNodeContents(link)
    const [box, text] = [link.getBoundingClientRect(), label.getBoundingClientRect()]
    await expect(Math.abs(text.top + text.height / 2 - (box.top + box.height / 2))).toBeLessThan(2)
  },
}

/** On a phone the title row keeps the title and the × side by side, and the actions go to a row of their own. */
export const PhoneActionsWrapUnderTheTitle: Story = {
  globals: PHONE,
  args: {
    title: <span className="block truncate">Study plan</span>,
    actions: (
      <>
        <Button>Choose a file…</Button>
        <Button>Back to the plan on screen</Button>
      </>
    ),
  },
  play: async () => {
    const dlg = dialogOf()
    await expect(dlg.clientWidth).toBeLessThan(420)
    const box = dlg.getBoundingClientRect()
    const close = within(dlg).getByRole('button', { name: 'Close' }).getBoundingClientRect()
    const heading = within(dlg).getByRole('heading', { level: 2 }).getBoundingClientRect()
    const back = within(dlg).getByRole('button', { name: 'Back to the plan on screen' }).getBoundingClientRect()
    await expect(close.right).toBeLessThanOrEqual(box.right)
    await expect(heading.width).toBeGreaterThan(0)
    await expect(back.top).toBeGreaterThanOrEqual(close.bottom)
    await expect(back.right).toBeLessThanOrEqual(box.right)
  },
}

/** How far the ×'s middle is from the middle of the title's first line, in layout pixels */
function closeOffTheFirstLine(dlg: HTMLElement): number {
  const heading = within(dlg).getByRole('heading', { level: 2 })
  const close = within(dlg).getByRole('button', { name: 'Close' })
  const line = Number.parseFloat(getComputedStyle(heading).lineHeight)
  return Math.abs(close.offsetTop + close.offsetHeight / 2 - (heading.offsetTop + line / 2))
}

const wrapping = { ...long, title: 'A title long enough to wrap onto a second line in the dialog '.repeat(3) }

/** The × sits on the middle of the title's first line, however many lines the title takes. */
export const CloseOnTheFirstLine: Story = {
  args: wrapping,
  play: async () => {
    await expect(closeOffTheFirstLine(dialogOf())).toBeLessThan(1.5)
  },
}

export const CloseOnTheFirstLineOfALargeTitle: Story = {
  args: { ...wrapping, titleSize: 'large' },
  play: async () => {
    await expect(closeOffTheFirstLine(dialogOf())).toBeLessThan(1.5)
  },
}

/** On a phone the × is a larger target, still on the middle of the first line. */
export const CloseOnTheFirstLineOnAPhone: Story = {
  globals: PHONE,
  args: wrapping,
  play: async () => {
    await expect(dialogOf().clientWidth).toBeLessThan(420)
    await expect(closeOffTheFirstLine(dialogOf())).toBeLessThan(1.5)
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
