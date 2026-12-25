import { m } from '@lc/i18n/messages'
import { isSystemCalendar, type PlanCalendar } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test'

import { CalendarsButton } from './CalendarsButton'

/** Keeps the hidden set the way the page does with `useHiddenCalendars`, without the browser storage. */
function Stateful(props: ComponentProps<typeof CalendarsButton>) {
  const [hidden, setHidden] = useState(props.hidden)
  const switchable = props.calendars.filter((c) => !isSystemCalendar(c.id)).map((c) => c.id)
  const only = (ids: readonly string[]) => {
    const others = switchable.filter((id) => !ids.includes(id))
    const already = ids.every((id) => !hidden.has(id)) && others.every((id) => hidden.has(id))
    setHidden(new Set(already ? [] : others))
  }
  return (
    <CalendarsButton
      {...props}
      hidden={hidden}
      onToggle={(id) => {
        const next = new Set(hidden)
        if (!next.delete(id)) next.add(id)
        setHidden(next)
        props.onToggle(id)
      }}
      onSolo={(id) => {
        only([id])
        props.onSolo(id)
      }}
      onOnly={(ids) => {
        only(ids)
        props.onOnly(ids)
      }}
      onShowAll={() => {
        setHidden(new Set())
        props.onShowAll()
      }}
    />
  )
}

const meta = {
  title: 'Planner/Features/CalendarsButton',
  component: CalendarsButton,
  parameters: { docs: { story: { inline: false, iframeHeight: 520 } } },
  args: {
    calendars: fixturePlan.calendars,
    hidden: new Set<string>(),
    onToggle: fn(),
    onSolo: fn(),
    onOnly: fn(),
    onShowAll: fn(),
    onManage: fn(),
  },
  argTypes: { hidden: { control: false } },
  render: (args) => <Stateful {...args} />,
} satisfies Meta<typeof CalendarsButton>

export default meta
type Story = StoryObj<typeof meta>

const trigger = (root: HTMLElement) => within(root).getByRole('button', { name: new RegExp(`^${m.calendars()}`) })
async function openList(root: HTMLElement) {
  await userEvent.click(trigger(root))
  const dialog = await within(root).findByRole('dialog', { name: m.calendars() })
  // The panel fades in: what is in it is seen once it has.
  await waitFor(() => expect(dialog).toBeVisible())
  return within(dialog)
}
/** The ✕ beside the button, not the list's own «Показать все», which may still be fading out */
const showAllX = (root: HTMLElement) =>
  within(root)
    .queryAllByRole('button', { name: m.calendars_show_all() })
    .find((button) => !button.closest('[popover]'))

/**
 * Closed, the list is one button and one Tab stop. A checkbox switches a calendar; the button then says how many are
 * shown and a ✕ beside it shows all.
 */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    await expect(canvasElement.querySelectorAll('button:not([popover] button)')).toHaveLength(1)
    const list = await openList(canvasElement)
    const python = list.getByRole('checkbox', { name: 'Practical Python' })
    await userEvent.click(python)
    await expect(args.onToggle).toHaveBeenCalledWith('pypy')
    await expect(python).not.toBeChecked()
    await userEvent.keyboard('{Escape}')
    await expect(trigger(canvasElement)).toHaveTextContent(m.calendars_shown_of({ shown: 5, total: 6 }))
    await expect(showAllX(canvasElement)).toBeVisible()
  },
}

/** «Только» leaves one calendar on screen and stays pressed; pressed again, it brings every calendar back. */
export const OnlyOne: Story = {
  play: async ({ canvasElement, args }) => {
    const list = await openList(canvasElement)
    const only = list.getByRole('button', { name: m.calendar_only({ name: 'Hugging Face: LLM Course' }) })
    await userEvent.click(only)
    await expect(args.onSolo).toHaveBeenCalledWith('hfllm')
    await expect(only).toHaveAttribute('aria-pressed', 'true')
    await expect(list.getAllByRole('checkbox', { checked: true })).toHaveLength(1)
    await userEvent.click(only)
    await expect(list.queryAllByRole('checkbox', { checked: false })).toHaveLength(0)
  },
}

const labelled: PlanCalendar[] = fixturePlan.calendars.map((c, i) => (i < 2 ? { ...c, labels: ['Сертификаты'] } : c))

/**
 * A label is a quick pick at the top of the list: it leaves its calendars on screen and stays pressed, though the
 * system calendar stays too; pressed again, it shows every calendar.
 */
export const ALabelPickStaysPressed: Story = {
  args: { calendars: labelled },
  play: async ({ canvasElement, args }) => {
    const list = await openList(canvasElement)
    const picks = within(list.getByRole('group', { name: m.labels_only_group() }))
    const certs = picks.getByRole('button', { name: 'Сертификаты' })
    await userEvent.click(certs)
    await expect(args.onOnly).toHaveBeenCalledWith(['certs', 'hfllm'])
    await expect(certs).toHaveAttribute('aria-pressed', 'true')
    await expect(picks.getByRole('button', { name: m.label_none() })).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(certs)
    await expect(certs).toHaveAttribute('aria-pressed', 'false')
    await expect(list.queryAllByRole('checkbox', { checked: false })).toHaveLength(0)
  },
}

/** Without labels there are no picks. */
export const NoLabels: Story = {
  play: async ({ canvasElement }) => {
    const list = await openList(canvasElement)
    await expect(list.queryByRole('group', { name: m.labels_only_group() })).toBeNull()
  },
}

/** The system calendar is no course: it stands apart after them, with a lock and no switch, and the filter never hides it. */
export const TheSystemCalendarIsLocked: Story = {
  play: async ({ canvasElement }) => {
    const list = await openList(canvasElement)
    await expect(list.queryByRole('checkbox', { name: /Личное/ })).toBeNull()
    const outside = within(list.getByRole('region', { name: m.calendars_outside() }))
    await expect(outside.getByText(new RegExp(m.calendar_always_shown()))).toBeVisible()
    await expect(list.getAllByRole('checkbox')).toHaveLength(5)
  },
}

/** The courses that are over are folded under the ones that count, shut, and open to the same switches (LIFE-fold). */
export const OverCoursesAreFolded: Story = {
  args: { over: new Set(['pypy', 'hfagents']) },
  play: async ({ canvasElement }) => {
    const list = await openList(canvasElement)
    const folded = list.getByText(m.calendars_over({ count: 2 }))
    await expect(folded.closest('details')?.open).toBe(false)
    await userEvent.click(folded)
    await expect(list.getByRole('checkbox', { name: /Practical Python/ })).toBeVisible()
    await expect(list.getAllByRole('checkbox')).toHaveLength(5)
  },
}

const long = 'Certified Partner Specialist: Gemini Agent Development and the Advanced Track'

/** A long name wraps in the list rather than being cut. */
export const ALongNameWraps: Story = {
  args: { calendars: fixturePlan.calendars.map((c, i) => (i === 0 ? { ...c, name: long } : c)) },
  play: async ({ canvasElement }) => {
    const list = await openList(canvasElement)
    const name = list.getByText(long)
    await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth)
    await expect(name.getBoundingClientRect().height).toBeGreaterThan(24)
  },
}

/**
 * With calendars filtered out, the ✕ beside the button shows all of them in one press, without opening the list, and
 * the focus moves to the button instead of the page's start.
 */
export const ShowAllInOnePress: Story = {
  args: { hidden: new Set(['journey', 'pypy']) },
  play: async ({ canvasElement, args }) => {
    await expect(trigger(canvasElement)).toHaveTextContent(m.calendars_shown_of({ shown: 4, total: 6 }))
    const x = showAllX(canvasElement)
    if (!x) throw new Error('no ✕ beside the button')
    x.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onShowAll).toHaveBeenCalledOnce()
    await expect(document.activeElement).toBe(trigger(canvasElement))
    await waitFor(() => expect(showAllX(canvasElement)).toBeUndefined())
    await expect(trigger(canvasElement)).toHaveTextContent(new RegExp(`^${m.calendars()}$`))
  },
}

/** The last line opens the calendars dialog and says how many calendars the plan itself hides. */
export const HiddenInThePlan: Story = {
  args: { hiddenInPlan: 2 },
  play: async ({ canvasElement, args }) => {
    const list = await openList(canvasElement)
    await expect(list.getByText(m.calendars_hidden_in_plan({ count: 2 }))).toBeVisible()
    await userEvent.click(list.getByRole('button', { name: m.calendars_manage_link() }))
    await expect(args.onManage).toHaveBeenCalledOnce()
  },
}

/** Without `onManage` there is no way to the calendars dialog. */
export const ReadOnly: StoryObj<typeof CalendarsButton> = {
  args: { onManage: undefined },
  play: async ({ canvasElement }) => {
    const list = await openList(canvasElement)
    await expect(list.queryByRole('button', { name: m.calendars_manage_link() })).toBeNull()
  },
}

/** Alt + click on a row's box leaves that calendar alone, as on its name: it does not switch the calendar as well. */
export const AltClickOnTheBox: Story = {
  play: async ({ canvasElement, args }) => {
    const list = await openList(canvasElement)
    const box = list.getByRole('checkbox', { name: 'Hugging Face: LLM Course' })
    await fireEvent.click(box, { altKey: true })
    await expect(args.onSolo).toHaveBeenCalledWith('hfllm')
    await expect(args.onToggle).not.toHaveBeenCalled()
    await expect(box).toBeChecked()
    await expect(list.getAllByRole('checkbox', { checked: true })).toHaveLength(1)
  },
}

/**
 * A pick never leaves every course off the screen: with every course labelled there is no No label, though the system
 * calendar has none, and a label the system calendar alone carries is no pick.
 */
export const APickNeverEmptiesTheScreen: Story = {
  args: {
    calendars: fixturePlan.calendars.map((c) =>
      isSystemCalendar(c.id) ? { ...c, labels: ['Личное'] } : { ...c, labels: ['Курсы'] },
    ),
  },
  play: async ({ canvasElement }) => {
    const list = await openList(canvasElement)
    const picks = within(list.getByRole('group', { name: m.labels_only_group() }))
    await expect(picks.getAllByRole('button')).toHaveLength(1)
    await expect(picks.getByRole('button', { name: 'Курсы' })).toBeVisible()
  },
}

/**
 * «Показать все» in the list shows every calendar and keeps the list open, so the switches can be seen back on; the
 * focus stays on it, though there is nothing left to show.
 */
export const ShowAllKeepsTheListOpen: Story = {
  args: { hidden: new Set(['journey', 'pypy']) },
  play: async ({ canvasElement, args }) => {
    const list = await openList(canvasElement)
    const showAll = list.getByRole('button', { name: m.calendars_show_all() })
    await expect(showAll).toHaveAttribute('aria-disabled', 'false')
    await userEvent.click(showAll)
    await expect(args.onShowAll).toHaveBeenCalledOnce()
    await expect(within(canvasElement).getByRole('dialog', { name: m.calendars() })).toBeVisible()
    await expect(list.queryAllByRole('checkbox', { checked: false })).toHaveLength(0)
    await expect(showAll).toHaveAttribute('aria-disabled', 'true')
    await expect(document.activeElement).toBe(showAll)
    await userEvent.click(showAll)
    await expect(args.onShowAll).toHaveBeenCalledOnce()
  },
}

/** Another app's calendar switched off is a filter that is on: the button counts it, and its ✕ shows it again. */
export const AnOtherAppsCalendarIsCounted: Story = {
  args: { others: { shown: 1, total: 2 } },
  play: async ({ canvasElement, args }) => {
    await expect(trigger(canvasElement)).toHaveTextContent(m.calendars_shown_of({ shown: 7, total: 8 }))
    const x = showAllX(canvasElement)
    if (!x) throw new Error('no ✕ beside the button')
    await userEvent.click(x)
    await expect(args.onShowAll).toHaveBeenCalledOnce()
    const list = await openList(canvasElement)
    await expect(list.getByRole('button', { name: m.calendars_show_all() })).toHaveAttribute('aria-disabled', 'false')
  },
}
