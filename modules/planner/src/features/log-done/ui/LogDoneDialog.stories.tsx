import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { doneWithoutTime, isSession, parseLocal, type PlanChange } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { LogDoneDialog } from './LogDoneDialog'

const MINUTE = 60_000
const open = fixturePlan.events.filter((e) => isSession(e) && !e.done && parseLocal(e.start) > fixtureNow).slice(0, 3)
const uids = open.map((e) => e.uid)
const [first] = open
const unlogged = fixturePlan.events.filter(doneWithoutTime).slice(-3)
const plannedOf = (start: string, end: string) => (parseLocal(end) - parseLocal(start)) / MINUTE

const meta = {
  title: 'Planner/Features/LogDoneDialog',
  component: LogDoneDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 560 } } },
  args: { plan: fixturePlan, uids, onChange: fn(async (_change: PlanChange) => {}), onClose: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof LogDoneDialog>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Several sessions marked done at once each start with their planned length chosen (R4), so a quick «Выполнено»
 * records a time for every one; a row's time is one click to change. All of it is one step to undo.
 */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const rows = await body.findAllByRole('listitem')
    const [row] = rows
    if (!row || !first) throw new Error('No session to log')
    for (const each of rows) {
      await expect(within(each).getByRole('button', { name: m.spent_as_planned() })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    }
    await expect(body.queryByText(m.log_done_unlogged({ count: uids.length }))).toBeNull()
    await userEvent.click(
      within(row).getByRole('button', { name: m.spent_over_plan({ time: fmtDuration(15 * MINUTE) }) }),
    )
    await userEvent.click(body.getByRole('button', { name: m.mark_done() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'events.done',
      uids,
      done: true,
      actual: Object.fromEntries(open.map((e) => [e.uid, plannedOf(e.start, e.end) + (e.uid === first.uid ? 15 : 0)])),
    })
  },
}

/**
 * The chosen time pressed again is taken back: that session is marked done without a time, as a choice the
 * dialog counts in its footer.
 */
export const ATimeTakenBackLeavesTheSessionWithoutOne: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const [row] = await body.findAllByRole('listitem')
    if (!row || !first) throw new Error('No session to log')
    await waitFor(() => expect(row).toBeVisible())
    const planned = within(row).getByRole('button', { name: m.spent_as_planned() })
    await userEvent.click(planned)
    await expect(planned).toHaveAttribute('aria-pressed', 'false')
    await expect(within(row).getByText(m.spent_not_logged(), { exact: false })).toBeVisible()
    await expect(body.getByText(m.log_done_unlogged({ count: 1 }))).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.mark_done() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'events.done',
      uids,
      done: true,
      actual: Object.fromEntries(open.slice(1).map((e) => [e.uid, plannedOf(e.start, e.end)])),
    })
  },
}

/**
 * Done sessions without a time, opened from the planner's bar or the dashboard: only the rows given a time are
 * stored, the rest stay as they are.
 */
export const FillTimes: Story = {
  args: { uids: unlogged.map((e) => e.uid) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const [row] = await body.findAllByRole('listitem')
    const [done] = unlogged
    if (!row || !done) throw new Error('No done session to log')
    await waitFor(() => expect(row).toBeVisible())
    await userEvent.click(within(row).getByRole('button', { name: m.spent_as_planned() }))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'events.done',
      uids: [done.uid],
      done: true,
      actual: { [done.uid]: plannedOf(done.start, done.end) },
    })
  },
}

/** Saving with no time chosen stores nothing: the done sessions stay as they were. */
export const FillNothing: Story = {
  args: { uids: unlogged.map((e) => e.uid) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.save() }))
    await expect(args.onChange).not.toHaveBeenCalled()
    await expect(args.onClose).toHaveBeenCalled()
  },
}

/** Nothing to mark: the dialog stays closed. */
export const Closed: Story = { args: { uids: [] } }

function OpensFromAButton(args: ComponentProps<typeof LogDoneDialog>) {
  const [shown, setShown] = useState<string[]>([])
  return (
    <>
      <button type="button" onClick={() => setShown(uids)}>
        Open
      </button>
      <LogDoneDialog {...args} uids={shown} onClose={() => setShown([])} />
    </>
  )
}

/** Closing runs through the dialog's own close, so the focus goes back to the button that opened it. */
export const ClosingReturnsTheFocus: Story = {
  render: (args) => <OpensFromAButton {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const opener = await body.findByRole('button', { name: 'Open' })
    await userEvent.click(opener)
    await userEvent.click(await body.findByRole('button', { name: m.cancel() }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(opener).toHaveFocus()
  },
}

/** A day card in small: a tick per open session, gone once it is done, under the card's **Сегодня** heading. */
function DayCardTicks(args: ComponentProps<typeof LogDoneDialog>) {
  const [done, setDone] = useState<string[]>([])
  const [ticked, setTicked] = useState<string[]>([])
  return (
    <>
      <section aria-label="Day">
        <h3 tabIndex={-1} data-today-heading>
          {m.today_title()}
        </h3>
        <ul>
          {open.slice(0, 2).map((e) => (
            <li key={e.uid}>
              {!done.includes(e.uid) && (
                <button
                  type="button"
                  data-tick
                  aria-label={m.tick_done({ title: e.title })}
                  onClick={() => setTicked([e.uid])}
                >
                  ○
                </button>
              )}
              <button type="button">{e.title}</button>
            </li>
          ))}
        </ul>
      </section>
      <LogDoneDialog
        {...args}
        uids={ticked}
        onChange={async (change) => {
          if (change.type === 'events.done') setDone((sofar) => [...sofar, ...change.uids])
        }}
        onClose={() => setTicked([])}
      />
    </>
  )
}

/**
 * A tick takes its control away with it: after «Выполнено» the focus goes to the next session's tick, and after the
 * last one to the card's **Сегодня** heading, never to the page.
 */
export const DoneGivesTheFocusToTheNextTick: Story = {
  render: (args) => <DayCardTicks {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const [one, two] = open
    if (!one || !two) throw new Error('No two sessions to tick')
    await userEvent.click(await body.findByRole('button', { name: m.tick_done({ title: one.title }) }))
    await userEvent.click(await body.findByRole('button', { name: m.mark_done() }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(body.getByRole('button', { name: m.tick_done({ title: two.title }) })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await userEvent.click(await body.findByRole('button', { name: m.mark_done() }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(canvasElement.querySelector('[data-today-heading]')).toHaveFocus()
  },
}

/** A notice in small: it goes once its sessions are marked done, and the next control stays. */
function NoticeThatGoes(args: ComponentProps<typeof LogDoneDialog>) {
  const [answered, setAnswered] = useState(false)
  const [ticked, setTicked] = useState<string[]>([])
  return (
    <>
      <button type="button">{m.close()}</button>
      {!answered && (
        <div role="status">
          <button type="button" onClick={() => setTicked(uids)}>
            {m.overdue_mark()}
          </button>
        </div>
      )}
      <button type="button">{m.catchup()}</button>
      <LogDoneDialog {...args} uids={ticked} onChange={async () => setAnswered(true)} onClose={() => setTicked([])} />
    </>
  )
}

/** Marked done from a notice that then goes, the focus goes to the control after where it stood. */
export const DoneFromANoticeThatGoes: Story = {
  render: (args) => <NoticeThatGoes {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.overdue_mark() }))
    await userEvent.click(await body.findByRole('button', { name: m.mark_done() }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(body.getByRole('button', { name: m.catchup() })).toHaveFocus()
  },
}

/** The `min-height` the stylesheets give `el` where the pointer is coarse, in px: 0 when they give none. */
function coarseMinHeight(el: HTMLElement): number {
  const heights: string[] = []
  const matches = (selector: string | null) => {
    try {
      return selector !== null && el.matches(selector)
    } catch {
      return false
    }
  }
  const walk = (rules: CSSRuleList, selector: string | null, coarse: boolean) => {
    for (const rule of rules) {
      if (rule instanceof CSSMediaRule) {
        walk(rule.cssRules, selector, coarse || rule.conditionText.includes('pointer: coarse'))
      } else if (rule instanceof CSSStyleRule) {
        if (coarse && matches(rule.selectorText) && rule.style.minHeight) heights.push(rule.style.minHeight)
        walk(rule.cssRules, rule.selectorText, coarse)
      } else if (rule instanceof CSSGroupingRule) {
        walk(rule.cssRules, selector, coarse)
      } else if (coarse && matches(selector) && 'style' in rule && rule.style instanceof CSSStyleDeclaration) {
        // The declarations of a media query nested in a style rule
        if (rule.style.minHeight) heights.push(rule.style.minHeight)
      }
    }
  }
  for (const sheet of el.ownerDocument.styleSheets) {
    // A sheet from another origin, such as a font's, cannot be read and holds no rule of ours.
    if (sheet.href === null || new URL(sheet.href).origin === location.origin) walk(sheet.cssRules, null, false)
  }
  const probe = el.ownerDocument.createElement('div')
  el.parentElement?.append(probe)
  const px = heights.map((height) => {
    probe.style.minHeight = height
    return Number.parseFloat(getComputedStyle(probe).minHeight)
  })
  probe.remove()
  return Math.max(0, ...px)
}

/** Where the pointer is coarse, as on a phone or a tablet, each time chip is a 44 px target. */
export const ChipsAreTouchTargets: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const [row] = await body.findAllByRole('listitem')
    if (!row) throw new Error('No session to log')
    for (const chip of within(row).getAllByRole('button')) {
      await expect(coarseMinHeight(chip)).toBeGreaterThanOrEqual(44)
    }
  },
}
