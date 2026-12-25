import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, deadlineOf, isSession, parseLocal, type EventKind, type Plan, type PlanEvent, ymd } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { Runway } from './Runway'

const meta = {
  title: 'Planner/Widgets/Runway',
  component: Runway,
  args: { plan: fixturePlan, now: fixtureNow, onSelect: fn(), open: true, onToggle: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof Runway>

export default meta
type Story = StoryObj<typeof meta>

/** The way to the nearest deadline, the certificates' one, and the calendar that has it. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('region', { name: m.runway_label({ name: 'Gemini Certs' }) }),
    ).toBeVisible()
  },
}

const certsDay = deadlineOf(fixturePlan, 'certs') ?? ''
const hfllmName = fixturePlan.calendars.find((c) => c.id === 'hfllm')?.name ?? ''
const counting = (plan: Plan, calendar: string): Plan => ({ ...plan, meta: { ...plan.meta, countdown: calendar } })
const hfllmDeadline: PlanEvent = {
  uid: 'hfllm-deadline',
  calendar: 'hfllm',
  title: 'Дедлайн: LLM Course',
  start: '2027-02-15T00:00',
  end: '2027-02-15T00:00',
  allDay: true,
  kind: 'milestone',
  availability: 'free',
  description: '',
}

/** The bar names the course and the day it counts to; Set up opens the settings of the countdown. */
export const NamesItsCourseAndDay: Story = {
  args: { onConfigure: fn() },
  play: async ({ args, canvasElement }) => {
    const bar = within(within(canvasElement).getByRole('region', { name: m.runway_label({ name: 'Gemini Certs' }) }))
    await expect(bar.getByText('Gemini Certs')).toBeVisible()
    await expect(bar.getByText(`· ${fmtDay(parseLocal(`${certsDay}T00:00`))}`)).toBeVisible()
    await userEvent.click(bar.getByRole('button', { name: m.countdown_edit() }))
    await expect(args.onConfigure).toHaveBeenCalled()
  },
}

/** A course chosen in the settings is followed, though the certificates' deadline comes first. */
export const FollowsTheChosenCourse: Story = {
  args: { plan: counting({ ...fixturePlan, events: [...fixturePlan.events, hfllmDeadline] }, 'hfllm') },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('region', { name: m.runway_label({ name: hfllmName }) })).toBeVisible()
  },
}

/** The chosen course has no deadline yet: the bar says so and offers to set one. */
export const ChosenCourseWithoutADeadline: Story = {
  args: { plan: counting(fixturePlan, 'hfllm'), onConfigure: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(m.countdown_no_deadline({ name: hfllmName }))).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: m.countdown_set() }))
    await expect(args.onConfigure).toHaveBeenCalled()
  },
}

const certsStudy = fixturePlan.events.filter((e) => e.calendar === 'certs' && e.kind === 'study')
const asKind = (e: PlanEvent, kind: EventKind): PlanEvent => ({ ...e, kind })
const quiz = asKind(itemAt(certsStudy, 2), 'quiz')
const exam = asKind(itemAt(certsStudy, certsStudy.length - 1), 'exam')
const withTests: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => (e.uid === quiz.uid ? quiz : e.uid === exam.uid ? exam : e)),
}
const markOf = (e: PlanEvent, kind: string) =>
  m.runway_mark({ kind, number: 1, title: e.title, date: fmtDay(parseLocal(e.start)) })
const shapeOf = (mark: HTMLElement) => `${getComputedStyle(mark).borderRadius} ${getComputedStyle(mark).transform}`

/** Quizzes and exams are marked beside the labs, each kind in a shape of its own, and open their event. */
export const QuizzesAndExams: Story = {
  args: { plan: withTests },
  play: async ({ args, canvasElement }) => {
    const bar = within(within(canvasElement).getByRole('region', { name: m.runway_label({ name: 'Gemini Certs' }) }))
    const marks = [
      bar.getByRole('button', { name: markOf(quiz, m.kind_option_quiz()) }),
      bar.getByRole('button', { name: markOf(exam, m.kind_option_exam()) }),
    ]
    const lab = bar.getAllByRole('button').find((button) => button.dataset.kind === 'lab')
    if (!lab) throw new Error('no lab mark')
    await expect(marks.map((mark) => mark.dataset.kind)).toEqual(['quiz', 'exam'])
    await expect(new Set([lab, ...marks].map(shapeOf)).size).toBe(3)
    await userEvent.click(itemAt(marks, 1))
    await expect(args.onSelect).toHaveBeenCalledWith(exam)
  },
}

/** The line marks them too, in the same shapes. */
export const QuizzesAndExamsOnTheLine: Story = {
  args: { plan: withTests, open: false },
  play: async ({ canvasElement }) => {
    const bar = within(within(canvasElement).getByRole('region', { name: m.runway_label({ name: 'Gemini Certs' }) }))
    const marks = [
      bar.getByRole('button', { name: markOf(quiz, m.kind_option_quiz()) }),
      bar.getByRole('button', { name: markOf(exam, m.kind_option_exam()) }),
    ]
    await expect(marks.map((mark) => mark.dataset.kind)).toEqual(['quiz', 'exam'])
    const dots = marks.map((mark) => mark.querySelector('i'))
    await expect(new Set(dots.map((dot) => (dot ? shapeOf(dot) : ''))).size).toBe(2)
  },
}

/** The certificates' deadline moved onto the day of their last sessions. */
const onTheLastDay: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e.kind === 'milestone' && e.calendar === 'certs' ? { ...e, start: '2026-12-23T00:00', end: '2026-12-23T00:00' } : e,
  ),
}

/**
 * Sessions on the deadline day are already late, since sessions must end before it starts: the strip says the plan
 * ends a day after the deadline, as План к цели counts it, and how many sessions fall on or after that day.
 */
export const SessionsOnTheDeadlineDay: Story = {
  args: { plan: onTheLastDay, onReschedule: fn() },
  play: async ({ canvasElement }) => {
    const deadline = parseLocal('2026-12-23T00:00')
    const late = onTheLastDay.events.filter(
      (e) => e.calendar === 'certs' && isSession(e) && !e.done && parseLocal(e.end) > deadline,
    ).length
    await expect(late).toBeGreaterThan(0)
    const canvas = within(canvasElement)
    await expect(canvas.getByText(asRead(m.runway_plan_late({ days: 1 })))).toBeVisible()
    await expect(canvas.getByText(m.runway_late({ count: late }))).toBeVisible()
  },
}

/** The "today" marker close to the deadline. */
export const LastWeek: Story = { args: { now: parseLocal('2026-12-28T10:00') } }

/** Past the last deadline there is no way left to show: the strip steps aside. */
export const AfterTheDeadline: Story = {
  args: { now: parseLocal('2027-01-12T10:00') },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('section')).toBeNull()
  },
}

const noDeadline: Plan = { ...fixturePlan, events: fixturePlan.events.filter((e) => e.kind !== 'milestone') }

/** A plan without any deadline has no strip where it cannot be changed. */
export const NoDeadline: Story = {
  args: { plan: noDeadline },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('section')).toBeNull()
  },
}

/** Where the plan can be changed, a plan with nothing to count to offers to set a deadline instead of hiding the bar. */
export const NoDeadlineToCountTo: Story = {
  args: { plan: noDeadline, onConfigure: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(m.countdown_empty())).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: m.countdown_set() }))
    await expect(args.onConfigure).toHaveBeenCalled()
  },
}

/** The last session of the certificates' course ends `days` days before the last day it may stand on. */
const withSpare = (days: number): Plan => {
  const last = fixturePlan.events
    .filter((e) => e.calendar === 'certs' && isSession(e))
    .map((e) => e.start.slice(0, 10))
    .toSorted()
    .at(-1)
  const day = `${ymd(parseLocal(`${last ?? ''}T00:00`) + (days + 1) * DAY)}T00:00`
  return {
    ...fixturePlan,
    events: fixturePlan.events.map((e) =>
      e.calendar === 'certs' && e.kind === 'milestone' ? { ...e, start: day, end: day } : e,
    ),
  }
}
const deadlineLine = (plan: Plan, spare: string) =>
  asRead(`${m.deadline_on({ date: fmtDay(parseLocal(`${deadlineOf(plan, 'certs') ?? ''}T00:00`)) })} · ${spare}`)

const spareInside = async (canvasElement: HTMLElement) => {
  const card = within(canvasElement).getByRole('region')
  const inner = card.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(card).paddingRight)
  const line = within(card).getByText(deadlineLine(withSpare(3), m.timeline_spare({ days: 3 })))
  await expect(line.getBoundingClientRect().right).toBeLessThanOrEqual(inner + 1)
  await expect(card.querySelector('[data-spare]')).not.toBeNull()
  await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
}

/** The days to spare stand in the deadline's line, which ends with the strip (RWY-spare-line). */
export const SpareInTheDeadlineLine: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  args: { plan: withSpare(3) },
  play: async ({ canvasElement }) => spareInside(canvasElement),
}

/** On a phone too, where the strip is short. */
export const SpareInTheDeadlineLineOnAPhone: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  args: { plan: withSpare(3) },
  play: async ({ canvasElement }) => spareInside(canvasElement),
}

/** The last session on the last day it may stand on: nothing is hatched, and the line says there is no spare. */
export const NoSpareDays: Story = {
  args: { plan: withSpare(0) },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement).getByRole('region')
    await expect(within(card).getByText(deadlineLine(args.plan, m.runway_no_spare()))).toBeVisible()
    await expect(card.querySelector('[data-spare]')).toBeNull()
  },
}

const certsName = fixturePlan.calendars.find((c) => c.id === 'certs')?.name ?? ''
const runwayOf = (root: HTMLElement) => within(root).getByRole('region', { name: m.runway_label({ name: certsName }) })

/** The default: one line with the days, the course, the date and a thin strip. Its button opens the card. */
export const Line: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  args: { open: false },
  play: async ({ args, canvasElement }) => {
    const line = runwayOf(canvasElement)
    await expect(line.getBoundingClientRect().height).toBeLessThanOrEqual(48)
    await expect(within(line).queryByText(new RegExp(m.deadline_on({ date: '' }).trim()))).toBeNull()
    await expect(within(line).queryByRole('button', { name: m.countdown_edit() })).toBeNull()
    const more = within(line).getByRole('button', { name: m.runway_expand() })
    await expect(more).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(more)
    await expect(args.onToggle).toHaveBeenCalledOnce()
  },
}

/** Keeps the form as the page does. */
function Toggling(props: ComponentProps<typeof Runway>) {
  const [open, setOpen] = useState(false)
  return <Runway {...props} open={open} onToggle={() => setOpen(!open)} />
}

/** The button that changes the form keeps the keyboard's place: after a press it is still the focused control. */
export const ToggleKeepsFocus: Story = {
  render: (args) => <Toggling {...args} />,
  play: async ({ canvasElement }) => {
    const more = within(runwayOf(canvasElement)).getByRole('button', { name: m.runway_expand() })
    more.focus()
    await userEvent.keyboard('{Enter}')
    const less = await within(runwayOf(canvasElement)).findByRole('button', { name: m.runway_collapse() })
    await waitFor(() => expect(less).toHaveFocus())
    await userEvent.keyboard('{Enter}')
    await waitFor(() =>
      expect(within(runwayOf(canvasElement)).getByRole('button', { name: m.runway_expand() })).toHaveFocus(),
    )
  },
}

/** The card goes back to the line by the same button. */
export const CardCollapses: Story = {
  args: { onConfigure: fn() },
  play: async ({ args, canvasElement }) => {
    const less = within(runwayOf(canvasElement)).getByRole('button', { name: m.runway_collapse() })
    await expect(less).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(less)
    await expect(args.onToggle).toHaveBeenCalledOnce()
  },
}

// A session booked three days after the deadline of its course.
const lateDay = ymd(parseLocal(`${certsDay}T00:00`) + 3 * DAY)
const lateUid = fixturePlan.events.findLast((e) => e.calendar === 'certs' && isSession(e) && !e.done)?.uid
const behind: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e.uid === lateUid ? { ...e, start: `${lateDay}T18:00`, end: `${lateDay}T19:00` } : e,
  ),
}

/** A course behind its deadline says so on the line too, with the way to fix it. */
export const LineBehind: Story = {
  args: { plan: behind, open: false, onReschedule: fn() },
  play: async ({ args, canvasElement }) => {
    const line = runwayOf(canvasElement)
    await expect(within(line).getByText(m.runway_late({ count: 1 }))).toBeVisible()
    await userEvent.click(within(line).getByRole('button', { name: m.reschedule_course({ name: certsName }) }))
    await expect(args.onReschedule).toHaveBeenCalledWith('certs')
  },
}

/** On a phone the line keeps the days, the course and the date; the strip is left to the card. */
export const LineOnAPhone: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  args: { open: false },
  play: async ({ canvasElement }) => {
    const line = runwayOf(canvasElement)
    await expect(within(line).getByText(new RegExp(fmtDay(parseLocal(`${certsDay}T00:00`))))).toBeVisible()
    await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth)
  },
}

const LONG_NAME = 'Certified Partner Specialist: Gemini Agent Development and Deployment on Vertex AI Agent Engine'
const behindLong: Plan = {
  ...behind,
  calendars: behind.calendars.map((c) => (c.id === 'certs' ? { ...c, name: LONG_NAME } : c)),
}
const middle = (el: Element) => {
  const { top, bottom } = el.getBoundingClientRect()
  return (top + bottom) / 2
}
const lines = (el: Element) => {
  const text = document.createRange()
  text.selectNodeContents(el)
  return text.getClientRects().length
}
const phoneLine = (root: HTMLElement) => {
  const line = within(root).getByRole('region', { name: m.runway_label({ name: LONG_NAME }) })
  const days = line.querySelector('b')
  if (!days) throw new Error('no days')
  return {
    line,
    days,
    name: within(line).getByText(LONG_NAME),
    toggle: within(line).getByRole('button', { name: m.runway_expand() }),
    late: within(line).getByText(m.runway_late({ count: 1 })),
    fix: within(line).getByRole('button', { name: m.reschedule_course({ name: LONG_NAME }) }),
  }
}

/**
 * On a phone a course behind its deadline takes two lines, not a column of words: the days, the course and its day
 * share the first with the toggle, and what is late sits under them beside the way to fix it.
 */
export const LineBehindOnAPhone: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  args: { plan: behindLong, open: false, onReschedule: fn() },
  play: async ({ canvasElement }) => {
    const { days, name, toggle, late, fix } = phoneLine(canvasElement)
    await expect(Math.abs(middle(days) - middle(name))).toBeLessThan(6)
    await expect(Math.abs(middle(toggle) - middle(name))).toBeLessThan(6)
    await expect(Math.abs(middle(late) - middle(fix))).toBeLessThan(6)
  },
}

/** On the narrowest phone the first line still holds; what is late may go under it, but only as whole phrases. */
export const LineBehindOnTheNarrowestPhone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { plan: behindLong, open: false, onReschedule: fn() },
  play: async ({ canvasElement }) => {
    const { line, days, name, toggle, late, fix } = phoneLine(canvasElement)
    await expect(Math.abs(middle(days) - middle(name))).toBeLessThan(6)
    await expect(Math.abs(middle(toggle) - middle(name))).toBeLessThan(6)
    await expect(lines(late)).toBe(1)
    await expect(lines(fix)).toBe(1)
    await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth)
  },
}

/** The stages of the certificates' course in the order they start. */
const certsSessions = fixturePlan.events
  .filter((e) => e.calendar === 'certs' && isSession(e))
  .toSorted((a, b) => a.start.localeCompare(b.start))
const stageOf = (e: PlanEvent) => e.title.slice(0, Math.max(0, e.title.indexOf(' — '))) || certsName
const stages = [...new Set(certsSessions.map(stageOf))]
/** What a stage's name opens in `plan`: its first open session, else its first */
const nextOfStage = (plan: Plan, stage: string) => {
  const own = plan.events
    .filter((e) => e.calendar === 'certs' && isSession(e) && stageOf(e) === stage)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  return own.find((e) => !e.done) ?? own[0]
}
/** The button whose description is `text`: the stage names and the other deadlines are named by what they show. */
const described = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll<HTMLButtonElement>('button[aria-description]')].find(
    (b) => b.getAttribute('aria-description') === text,
  ) ?? null
const stageOpen = (e: PlanEvent) => m.runway_stage_open({ title: e.title, date: fmtDay(parseLocal(e.start)) })
const lastStage = stages.at(-1) ?? ''
const lastStageSessions = certsSessions.filter((e) => stageOf(e) === lastStage)
/** The last stage with its first session done, and with all of them done */
const withDone = (count: number): Plan => {
  const done = new Set(lastStageSessions.slice(0, count).map((e) => e.uid))
  return { ...fixturePlan, events: fixturePlan.events.map((e) => (done.has(e.uid) ? { ...e, done: true } : e)) }
}
const opensFrom = async (canvasElement: HTMLElement, plan: Plan, onSelect: unknown) => {
  const next = nextOfStage(plan, lastStage)
  if (!next) throw new Error('no stage in the fixture')
  const button = described(runwayOf(canvasElement), stageOpen(next))
  if (!button) throw new Error('no button on the stage name')
  await expect(button).toHaveTextContent(lastStage)
  await userEvent.click(button)
  await expect(onSelect).toHaveBeenCalledWith(next)
  return next
}

/**
 * A stage's name opens the stage's next open session, as a checkpoint's mark opens its event: with its first one
 * done, the second (RWY-stage-opens).
 */
export const StageNameOpensItsNextSession: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  args: { plan: withDone(1) },
  play: async ({ args, canvasElement }) => {
    const next = await opensFrom(canvasElement, args.plan, args.onSelect)
    await expect(next.uid).toBe(lastStageSessions[1]?.uid)
  },
}

/** A stage whose sessions are all done opens its first one. */
export const StageNameOfADoneStageOpensItsFirst: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  args: { plan: withDone(lastStageSessions.length) },
  play: async ({ args, canvasElement }) => {
    const next = await opensFrom(canvasElement, args.plan, args.onSelect)
    await expect(next.uid).toBe(lastStageSessions[0]?.uid)
  },
}

/**
 * Nothing drawn over the strip takes the pointer: at the middle of every stage name and every mark, the element
 * under it is that button or inside it (RWY-layers-pass).
 */
export const LabelsUnderLayersTakeClicks: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const card = runwayOf(canvasElement)
    const names = stages.flatMap((stage) => {
      const next = nextOfStage(fixturePlan, stage)
      return next ? [stageOpen(next)] : []
    })
    const shown = [...card.querySelectorAll('button[aria-description]')].map((b) => b.getAttribute('aria-description'))
    await expect(shown).toEqual(names)
    for (const button of card.querySelectorAll<HTMLElement>('button[data-kind], button[aria-description]')) {
      const { left, top, width, height } = button.getBoundingClientRect()
      const hit = canvasElement.ownerDocument.elementFromPoint(left + Math.min(width / 2, 6), top + height / 2)
      await expect(hit && button.contains(hit)).toBe(true)
    }
  },
}

/**
 * Another course's deadline under the card makes the line follow that course, where the plan can be changed
 * (RWY-deadline-follows); read-only, it stays text.
 */
export const AnotherDeadlineSwitchesTheLine: Story = {
  args: { plan: { ...fixturePlan, events: [...fixturePlan.events, hfllmDeadline] }, onFollow: fn() },
  play: async ({ args, canvasElement }) => {
    const button = described(runwayOf(canvasElement), m.runway_follow({ name: hfllmName }))
    if (!button) throw new Error('no button on the other deadline')
    await userEvent.click(button)
    await expect(args.onFollow).toHaveBeenCalledWith('hfllm')
  },
}

/** Without a way to change the plan the other deadlines are only read. */
export const OtherDeadlinesReadOnly: Story = {
  args: { plan: { ...fixturePlan, events: [...fixturePlan.events, hfllmDeadline] } },
  play: async ({ canvasElement }) => {
    const card = within(runwayOf(canvasElement))
    await expect(card.getByText(hfllmName)).toBeVisible()
    await expect(described(runwayOf(canvasElement), m.runway_follow({ name: hfllmName }))).toBeNull()
  },
}

const todayClear = async (canvasElement: HTMLElement) => {
  const card = within(runwayOf(canvasElement))
  const today = card.getByText(m.today()).getBoundingClientRect()
  const dates = card.getByText(new RegExp(m.deadline_on({ date: '' }).trim())).parentElement
  if (!dates) throw new Error('no dates row')
  await expect(today.bottom).toBeLessThanOrEqual(dates.getBoundingClientRect().top)
}

/** Two days after the course starts, at 375 px: «сегодня» stands in a row over the dates (RWY-today-clear). */
export const TodayClearOfTheStartOnAPhone: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  args: { now: parseLocal(itemAt(certsSessions, 0).start) + 2 * DAY },
  play: async ({ canvasElement }) => todayClear(canvasElement),
}

/** Days before the deadline on a wide screen, where «сегодня» lay on the deadline's date. */
export const TodayClearOfTheDeadline: Story = {
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  args: { now: parseLocal(`${certsDay}T10:00`) - 3 * DAY },
  play: async ({ canvasElement }) => todayClear(canvasElement),
}

const OWNER_NAME = 'Certified Partner Specialist: Gemini Agent Development'
/** The owner's plan: the certificates' sessions carry no stage name, so the course's long name is the only stage. */
const oneLongStage: Plan = {
  ...fixturePlan,
  calendars: fixturePlan.calendars.map((c) => (c.id === 'certs' ? { ...c, name: OWNER_NAME, short: '' } : c)),
  events: fixturePlan.events.map((e) =>
    e.calendar === 'certs' && e.title.includes(' — ') ? { ...e, title: e.title.slice(e.title.indexOf(' — ') + 3) } : e,
  ),
}

/** On a phone a long stage name is cut at the end of the strip (RWY-stage-cut). */
export const ALongStageIsCutAtTheEnd: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  args: { plan: oneLongStage },
  decorators: [
    (Story) => (
      <div className="md:w-[640px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole('region', { name: m.runway_label({ name: OWNER_NAME }) })
    const stage = within(card).getByRole('button', { name: new RegExp(OWNER_NAME.slice(0, 20)) })
    await expect(stage.getBoundingClientRect().right).toBeLessThanOrEqual(card.getBoundingClientRect().right)
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
  },
}

/** The same at 640 px beside the count, where nothing cut the name before. */
export const ALongStageIsCutBesideTheCount: Story = {
  ...ALongStageIsCutAtTheEnd,
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
}

/**
 * Beside the page title the closed line may be narrow: the bar steps aside and the course name gives way, so the
 * count, its words and the deadline's day stay whole inside the line.
 */
export const TheLineKeepsItsDayWhenNarrow: Story = {
  args: { open: false },
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  decorators: [
    (Story) => (
      <div style={{ width: 420 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const line = within(canvasElement).getByRole('region', { name: m.runway_label({ name: 'Gemini Certs' }) })
    const day = within(line).getByText(`· ${fmtDay(parseLocal(`${certsDay}T00:00`))}`)
    await expect(day.getBoundingClientRect().right).toBeLessThanOrEqual(line.getBoundingClientRect().right)
    await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth + 1)
    await expect(line.querySelector('.min-w-\\[120px\\]')).not.toBeVisible()
  },
}

/** Wider, a long course name is cut with an ellipsis and the bar keeps its room beside the day. */
export const ALongNameGivesWayOnTheLine: Story = {
  args: {
    open: false,
    plan: {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) =>
        c.id === 'certs' ? { ...c, name: 'Certified Partner Specialist: Gemini Agent Development' } : c,
      ),
    },
  },
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  decorators: [
    (Story) => (
      <div style={{ width: 640 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const line = within(canvasElement).getByRole('region', {
      name: m.runway_label({ name: 'Certified Partner Specialist: Gemini Agent Development' }),
    })
    const bar = line.querySelector<HTMLElement>('.min-w-\\[120px\\]')
    if (!bar) throw new Error('no bar')
    await expect(bar.getBoundingClientRect().width).toBeGreaterThanOrEqual(119)
    await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth + 1)
  },
}
