import { m } from '@lc/i18n/messages'
import { applyChange, applyEdits, emptyEdits, type PlanChange } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import { dateTimeField, typeDateTime } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { CalendarsDialog } from './CalendarsDialog'

const meta = {
  title: 'Planner/Features/CalendarsDialog',
  component: CalendarsDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 640 } } },
  args: {
    open: true,
    plan: fixturePlan,
    onChange: fn(async () => {}),
    undo: null,
    trashCount: 0,
    onOpenTrash: fn(),
    onClose: fn(),
  },
  argTypes: { plan: { control: false }, undo: { control: false } },
} satisfies Meta<typeof CalendarsDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** After a removal: the last change can be taken back from inside the dialog, and the trash shows its count. */
export const WithUndoAndTrash: Story = {
  args: { undo: { label: 'AI Journey moved to the trash', run: fn(async () => {}) }, trashCount: 3 },
}

/** The host rejects every change: rename a calendar to see the reason in the dialog. */
export const SaveFails: Story = {
  args: { onChange: fn(async () => Promise.reject(new Error('The plan is read-only on this host'))) },
}

/**
 * A calendar's short name is the course in a feed and in a synced calendar. It is saved with the name and the
 * color, as one change.
 */
export const AShortNameIsSavedWithTheCalendar: Story = {
  play: async ({ args }) => {
    const dialog = within(document.body)
    const fields = await dialog.findAllByLabelText<HTMLInputElement>(m.field_calendar_short())
    const named = fields.find((field) => field.value === 'HF LLM')
    if (!named) throw new Error('no calendar shows its short name')
    await userEvent.clear(named)
    await userEvent.type(named, 'LLM{Enter}')
    await expect(args.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'calendar.save', id: 'hfllm', short: 'LLM' }),
    )
  },
}

/**
 * «Личное» is the calendar of time away: it stands after the courses, under «Вне учёбы», with a lock, and
 * offers no hide, no remove and no handle to move it. It may still be renamed and recoloured.
 */
export const TheSystemCalendarIsLocked: Story = {
  play: async () => {
    const dialog = within(document.body)
    const lock = await dialog.findByRole('img', { name: m.calendar_system_locked({ name: 'Личное' }) })
    await waitFor(() => expect(lock).toBeVisible())
    await expect(dialog.queryByLabelText(m.calendar_hide({ name: 'Личное' }))).toBeNull()
    await expect(dialog.queryByLabelText(m.delete_calendar({ name: 'Личное' }))).toBeNull()
    await expect(dialog.queryByLabelText(m.calendar_move({ name: 'Личное' }))).toBeNull()
    const outside = within(dialog.getByRole('region', { name: m.calendars_outside() }))
    await expect(outside.getByLabelText(m.field_calendar_name())).toHaveValue('Личное')
  },
}

const paused = fixturePlan.calendars.find((c) => c.id === 'certs') ?? fixturePlan.calendars[1]

/**
 * A course is paused in its own row, under its name: the pause keeps its sessions off those days while the others go
 * on. Each pause is a chip that ends it; «Личное» has none.
 */
export const ACourseIsPausedInItsRow: Story = {
  args: {
    plan: {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) =>
        c.id === paused?.id ? { ...c, pauses: [{ from: '2026-12-21', to: '2026-12-23' }] } : c,
      ),
    },
  },
  play: async ({ args }) => {
    if (!paused) throw new Error('The fixture plan has no course')
    const dialog = within(document.body)
    const pauseButtons = await dialog.findAllByRole('button', { name: m.course_pause() })
    await expect(pauseButtons).toHaveLength(fixturePlan.calendars.filter((c) => !c.system).length)
    await userEvent.click(
      dialog.getByRole('button', { name: new RegExp(m.course_pause_end({ name: paused.name, days: '' })) }),
    )
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'calendar.pause', id: paused.id, pauses: [] })
    const index = fixturePlan.calendars.filter((c) => !c.system).findIndex((c) => c.id === paused.id)
    const open = pauseButtons[index]
    if (!open) throw new Error('No pause button for the course')
    await userEvent.click(open)
    await typeDateTime(dateTimeField(document.body, m.course_pause_from()), '2027-01-04')
    await typeDateTime(dateTimeField(document.body, m.course_pause_to()), '2027-01-06')
    await userEvent.click(dialog.getByRole('button', { name: m.course_pause_add() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'calendar.pause',
      id: paused.id,
      pauses: [
        { from: '2026-12-21', to: '2026-12-23' },
        { from: '2027-01-04', to: '2027-01-06' },
      ],
    })
  },
}

/** Every control of a row is inside the dialog, and the name keeps the most room: a row never runs out of it. */
export const ARowFitsTheDialog: Story = {
  play: async () => {
    const dialog = within(document.body)
    const names = await dialog.findAllByLabelText<HTMLInputElement>(m.field_calendar_name())
    const name = names.find((field) => field.value === 'Hugging Face: LLM Course')
    const row = name?.closest('form')
    const box = name?.closest('dialog')?.getBoundingClientRect()
    if (!name || !row || !box) throw new Error('no row of the calendar')
    const short = within(row).getByLabelText(m.field_calendar_short())
    await expect(name.getBoundingClientRect().width).toBeGreaterThan(short.getBoundingClientRect().width)
    const outside = [...row.querySelectorAll<HTMLElement>('input, button')]
      .map((control) => control.getBoundingClientRect())
      .filter((at) => at.left < box.left || at.right > box.right)
    await expect(outside).toEqual([])
  },
}

/** The dialog over a plan that takes each change as the server would, so a move shows where it lands. */
function Stored(args: ComponentProps<typeof CalendarsDialog>) {
  const [edits, setEdits] = useState(emptyEdits)
  const plan = applyEdits(args.plan, edits).plan
  async function onChange(change: PlanChange) {
    await args.onChange(change)
    setEdits((sofar) => applyChange(args.plan, sofar, change))
  }
  return <CalendarsDialog {...args} plan={plan} onChange={onChange} />
}

const queueOf = (body: HTMLElement) =>
  [...body.querySelectorAll<HTMLElement>('[data-queue] li')].map((row) => row.dataset['id'])

const nameOf = (id: string) => fixturePlan.calendars.find((c) => c.id === id)?.name ?? id

/**
 * The queue order stands under the calendars, apart from their list: only the courses with open sessions, AI Journey
 * left out. ↓ moves a course one place and stores it as one change; the focus stays on the button pressed, and an
 * end's button stays reachable but does nothing (SC-queue-shown).
 */
export const TheQueueIsSetApartFromTheList: Story = {
  render: (args) => <Stored {...args} />,
  play: async ({ args, canvasElement }) => {
    const body = canvasElement.ownerDocument.body
    const dialog = within(body)
    await dialog.findByRole('heading', { name: m.queue_title() })
    await expect(queueOf(body)).toEqual(['certs', 'hfllm', 'hfagents', 'pypy'])
    const down = dialog.getByRole('button', { name: m.queue_down({ name: nameOf('certs') }) })
    await userEvent.click(down)
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'queue.order',
      ids: ['hfllm', 'certs', 'hfagents', 'pypy', 'journey'],
    })
    await waitFor(() => expect(queueOf(body)).toEqual(['hfllm', 'certs', 'hfagents', 'pypy']))
    await waitFor(() => expect(down).toHaveFocus())
    await dialog.findByText(m.queue_moved({ name: nameOf('certs'), position: 2, count: 4 }))
    const top = dialog.getByRole('button', { name: m.queue_up({ name: nameOf('hfllm') }) })
    await expect(top).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(top)
    await expect(args.onChange).toHaveBeenCalledTimes(1)
  },
}

/** The keyboard alone: Tab reaches the arrows, Enter and Space press them, and the focus rides with the course. */
export const TheQueueByKeyboard: Story = {
  render: (args) => <Stored {...args} />,
  play: async ({ args, canvasElement }) => {
    const body = canvasElement.ownerDocument.body
    const dialog = within(body)
    const up = await dialog.findByRole('button', { name: m.queue_up({ name: nameOf('pypy') }) })
    up.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(queueOf(body)).toEqual(['certs', 'hfllm', 'pypy', 'hfagents']))
    await waitFor(() => expect(up).toHaveFocus())
    await userEvent.keyboard(' ')
    await waitFor(() => expect(queueOf(body)).toEqual(['certs', 'pypy', 'hfllm', 'hfagents']))
    await expect(up).toHaveFocus()
    await userEvent.tab()
    await expect(dialog.getByRole('button', { name: m.queue_down({ name: nameOf('pypy') }) })).toHaveFocus()
    await expect(args.onChange).toHaveBeenCalledTimes(2)
  },
}

/**
 * Moving a calendar in the list above changes how the list is shown, never the queue order: the first such move
 * keeps the queue as it was (SC-queue-change).
 */
export const MovingTheListLeavesTheQueue: Story = {
  render: (args) => <Stored {...args} />,
  play: async ({ args, canvasElement }) => {
    const body = canvasElement.ownerDocument.body
    const dialog = within(body)
    const handle = await dialog.findByLabelText(m.calendar_move({ name: nameOf('pypy') }))
    handle.focus()
    await userEvent.keyboard('{ArrowUp}')
    await expect(args.onChange).toHaveBeenCalledWith(expect.objectContaining({ type: 'calendars.order' }))
    const listed = () => [...body.querySelectorAll<HTMLElement>('[data-handle]')].map((h) => h.dataset['handle'])
    await waitFor(() => expect(listed()).toEqual(['certs', 'hfllm', 'pypy', 'hfagents', 'journey']))
    await expect(queueOf(body)).toEqual(['certs', 'hfllm', 'hfagents', 'pypy'])
  },
}

/**
 * On a phone the arrows stay 44 px targets, a long name wraps whole on its row, so two courses of one school tell
 * apart, and nothing scrolls sideways (SC-queue-shown).
 */
export const TheQueueOnAPhone: Story = {
  args: {
    plan: {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) =>
        c.id === 'pypy' ? { ...c, name: 'Certified Partner Specialist: Gemini Agent Development', hidden: true } : c,
      ),
    },
  },
  parameters: {
    viewport: { options: { phone: { name: 'Phone', styles: { width: '375px', height: '740px' }, type: 'mobile' } } },
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  play: async ({ args, canvasElement }) => {
    const body = canvasElement.ownerDocument.body
    const dialog = within(body)
    const section = await dialog.findByRole('region', { name: m.queue_title() })
    await expect(window.innerWidth).toBeLessThan(400)
    const arrows = within(section).getAllByRole('button')
    await expect(Math.min(...arrows.map((arrow) => arrow.offsetHeight))).toBeGreaterThanOrEqual(44)
    const hidden = within(section).getByText(m.calendar_hidden())
    await waitFor(() => expect(hidden).toBeVisible())
    await expect(hidden.getClientRects()).toHaveLength(1)
    for (const id of ['hfllm', 'hfagents', 'pypy']) {
      const row = section.querySelector<HTMLElement>(`li[data-id="${id}"]`)
      const course = args.plan.calendars.find((c) => c.id === id)
      const name = row && course && within(row).getByText(course.name, { exact: false })
      if (!row || !name) throw new Error(`no row for ${id}`)
      await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth)
      // The number stands on the name's first line, as the dot does, however many lines the name takes.
      const number = within(row).getByText(/^\d+\.$/)
      await expect(Math.abs(number.getBoundingClientRect().top - name.getBoundingClientRect().top)).toBeLessThanOrEqual(
        3,
      )
    }
    const scroller = canvasElement.ownerDocument.querySelector('dialog .overflow-y-auto')
    await expect(scroller?.scrollWidth ?? Infinity).toBeLessThanOrEqual(scroller?.clientWidth ?? 0)
    const box = section.getBoundingClientRect()
    const outside = arrows.map((arrow) => arrow.getBoundingClientRect()).filter((at) => at.right > box.right)
    await expect(outside).toEqual([])
  },
}

/**
 * Opened from Reschedule's link, the dialog opens at the course priority: its title takes the focus, which brings the
 * section into view below the calendars (SC-queue-from-reschedule).
 */
export const OpensAtTheCoursePriority: Story = {
  args: { at: 'queue' },
  play: async () => {
    const title = await within(document.body).findByRole('heading', { name: m.queue_title() })
    await waitFor(() => expect(title).toHaveFocus())
    const box = title.closest('dialog')?.querySelector('.overflow-y-auto')?.getBoundingClientRect()
    if (!box) throw new Error('no scrolling body')
    const at = title.getBoundingClientRect()
    await expect(at.top).toBeGreaterThanOrEqual(box.top)
    await expect(at.bottom).toBeLessThanOrEqual(box.bottom)
  },
}

/** One course with open sessions has no order to set: the section is not there. */
export const NoQueueForOneCourse: Story = {
  args: {
    plan: {
      ...fixturePlan,
      events: fixturePlan.events.filter((e) => e.calendar === 'certs' || e.kind === 'milestone' || e.done),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body)
    await dialog.findAllByLabelText(m.field_calendar_name())
    await expect(dialog.queryByRole('heading', { name: m.queue_title() })).toBeNull()
  },
}
