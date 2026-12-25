import { fmtDuration, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, HOUR, parseLocal, startOfDay, weekday, type BusyBlock, type Plan, type PlanChange } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, intakeCourses, pastedSyllabi, recordedRead } from '@lc/plan-domain/fixtures'
import { newCoursePace } from '@lc/plan-domain/insights'
import type { IntakeAnswer } from '@lc/plan-domain/intake'
import { defaultStudyHours } from '@lc/plan-domain/rebalance'
import { asRead, dateTimeField, typeDateTime } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { NewCourseDialog } from './NewCourseDialog'

const MODULES = ['Graphs and state — 1h 30m', 'Tools — 1h', 'Lab: A tool-calling agent — 1h 30m'].join('\n')

const meta = {
  title: 'Planner/Features/NewCourseDialog',
  component: NewCourseDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 900 } } },
  args: {
    plan: fixturePlan,
    now: fixtureNow,
    open: true,
    onApply: fn(async (_changes: PlanChange[]) => {}),
    onAdded: fn(),
    onClose: fn(),
  },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof NewCourseDialog>

export default meta
type Story = StoryObj<typeof meta>

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)

/** A pasted module list becomes sessions in the preview; adding the course stores them as one change. */
export const PasteAndAdd: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(await body.findByLabelText(m.course_name()), 'LangGraph')
    await userEvent.type(body.getByLabelText(m.course_modules()), MODULES)
    await expect(
      await body.findByText(
        asRead(`${m.course_modules_count({ count: 3 })}, ${fmtHours(5)} · ${m.course_labs({ count: 1 })}`),
        {
          exact: false,
        },
      ),
    ).toBeInTheDocument()
    await expect(await body.findByText(m.course_sessions({ count: 4 }), { exact: false })).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: m.course_add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'course.add', name: 'LangGraph' }),
    ])
    await expect(args.onAdded).toHaveBeenCalled()
    await expect(args.onClose).toHaveBeenCalled()
  },
}

/**
 * Each module asks how to tell it is finished and where its page is: the goal and the link go into every session of
 * the module, kept by title while the list is edited; a link that is not a web address stops the course at Add.
 */
export const ModuleGoalsGoIntoSessions: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(await body.findByLabelText(m.course_name()), 'LangGraph')
    await userEvent.type(body.getByLabelText(m.course_modules()), MODULES)
    await expect(await body.findByRole('heading', { name: m.course_goals() })).toBeInTheDocument()
    await expect(body.getByText(m.course_goals_missing({ count: 3, total: 3 }))).toBeInTheDocument()
    const [graphs] = body.getAllByLabelText(m.course_goal_done())
    const [, toolsLink] = body.getAllByLabelText(m.course_goal_link())
    if (!graphs || !toolsLink) throw new Error('No goal fields for the modules')
    await userEvent.type(graphs, 'граф из двух узлов запускается')
    await userEvent.type(toolsLink, 'tools page')
    await expect(body.getByText(m.course_goals_missing({ count: 2, total: 3 }))).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: m.course_add() }))
    await expect(args.onApply).not.toHaveBeenCalled()
    await userEvent.clear(toolsLink)
    await userEvent.type(toolsLink, 'https://academy.test/tools')
    // Editing a title above leaves each module its own goal.
    await userEvent.type(body.getByLabelText(m.course_modules()), '\nRecap — 1h')
    await userEvent.click(body.getByRole('button', { name: m.course_add() }))
    const sessions = (args.onApply.mock.lastCall?.[0] ?? []).flatMap((c) => (c.type === 'course.add' ? c.sessions : []))
    await expect(sessions.map((session) => [session.title, session.description])).toEqual(
      expect.arrayContaining([
        [
          'Graphs and state (1/2)',
          'Graphs and state (1 ч 30 мин), часть 1 из 2.\nDone: граф из двух узлов запускается',
        ],
        ['Tools', 'Module: https://academy.test/tools\nTools (1 ч).'],
        ['Recap', 'Recap (1 ч).'],
      ]),
    )
  },
}

/** A course that would end after its deadline says what takes the hours; put first, it is stored with what gives way. */
export const EndsLateAndGoesFirst: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(await body.findByLabelText(m.course_name()), 'LangGraph')
    await userEvent.type(body.getByLabelText(m.course_modules()), 'Graphs — 10h')
    await typeDateTime(dateTimeField(canvasElement.ownerDocument.body, m.course_first_day()), '2027-01-11')
    await typeDateTime(dateTimeField(canvasElement.ownerDocument.body, m.course_deadline()), '2027-01-29')
    const first = await body.findByRole('checkbox', { name: new RegExp(m.course_first()) })
    await expect(first).not.toBeChecked()
    await userEvent.click(first)
    await waitFor(() => expect(body.getByRole('button', { name: m.course_add() })).toBeEnabled())
    await userEvent.click(body.getByRole('button', { name: m.course_add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'course.add', name: 'LangGraph' }),
      expect.objectContaining({ type: 'events.move' }),
    ])
  },
}

/** A name a calendar already has cannot be added again. */
export const NameTaken: Story = {
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(await body.findByLabelText(m.course_name()), fixturePlan.calendars[0]?.name ?? '')
    await userEvent.type(body.getByLabelText(m.course_modules()), MODULES)
    await expect(body.getByText(m.course_name_taken())).toBeInTheDocument()
    await expect(body.getByRole('button', { name: m.course_add() })).toBeDisabled()
  },
}

const textareaOf = async (canvasElement: HTMLElement) => {
  const area = await bodyOf(canvasElement).findByLabelText(m.course_modules())
  if (!(area instanceof HTMLTextAreaElement)) throw new Error('the module list is not a textarea')
  return area
}

/** A button marks the line with the cursor as an exam: the word goes in front, the list counts it, the preview names it. */
export const MarkALineAsAnExam: Story = {
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(await body.findByLabelText(m.course_name()), 'LangGraph')
    const area = await textareaOf(canvasElement)
    await userEvent.type(area, 'Intro — 1h{Enter}Final — 2h')
    area.setSelectionRange(area.value.length - 2, area.value.length - 2)
    const marks = within(body.getByRole('group', { name: m.course_mark_line() }))
    await userEvent.click(marks.getByRole('button', { name: m.kind_option_exam() }))
    await expect(area).toHaveValue(`Intro — 1h\n${m.course_keyword_exam()}: Final — 2h`)
    await expect(area).toHaveFocus()
    await expect(
      await body.findByText(m.course_exams({ count: 1 }), { exact: false, selector: 'p' }),
    ).toBeInTheDocument()
    await expect(await body.findByText(m.kind_option_exam(), { selector: 'em' })).toBeInTheDocument()
  },
}

/** Every line a selection touches is marked; Study session takes the word off again. */
export const MarkAndUnmarkSeveralLines: Story = {
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    const area = await textareaOf(canvasElement)
    await userEvent.type(area, 'One — 1h{Enter}Two — 1h{Enter}Three — 1h')
    area.setSelectionRange(0, area.value.indexOf('Two') + 1)
    const marks = within(body.getByRole('group', { name: m.course_mark_line() }))
    await userEvent.click(marks.getByRole('button', { name: m.kind_option_quiz() }))
    const quiz = m.course_keyword_quiz()
    await expect(area).toHaveValue(`${quiz}: One — 1h\n${quiz}: Two — 1h\nThree — 1h`)
    await expect(
      await body.findByText(m.course_quizzes({ count: 2 }), { exact: false, selector: 'p' }),
    ).toBeInTheDocument()
    await userEvent.click(marks.getByRole('button', { name: m.kind_option_study() }))
    await expect(area).toHaveValue('One — 1h\nTwo — 1h\nThree — 1h')
  },
}

const readRecorded = (url: string) => Promise.resolve(recordedRead(url))

/** What the status line under the address says, in one string. */
const statusOf = (canvasElement: HTMLElement) =>
  bodyOf(canvasElement)
    .queryAllByRole('status')
    .map((line) => line.textContent)
    .join(' ')

const typeLink = async (canvasElement: HTMLElement, url: string) => {
  const field = await bodyOf(canvasElement).findByLabelText(m.course_link())
  await userEvent.clear(field)
  await userEvent.type(field, url)
}

/**
 * A course's address fills the form only on a press of **Заполнить по ссылке**: its modules and lessons go into
 * **Модули** as lines the parser reads, its name into the empty name, and one line says where they came from.
 */
export const FillFromALink: Story = {
  args: { intake: fn(readRecorded) },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeLink(canvasElement, intakeCourses.deepLearningAi)
    // IN-press: typing the address reads nothing.
    await expect(args.intake).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.course_read() }))
    await expect(args.intake).toHaveBeenCalledWith(intakeCourses.deepLearningAi)
    const area = await textareaOf(canvasElement)
    await expect(area.value).toContain('AI Agents in LangGraph\n  Introduction — 6 мин')
    await expect(body.getByLabelText(m.course_name())).toHaveValue('AI Agents in LangGraph')
    // IN-source-line
    const what = [
      m.course_modules_count({ count: 1 }),
      m.course_lessons_count({ count: 10 }),
      fmtDuration(103 * 60_000),
    ]
    await expect(statusOf(canvasElement)).toContain(
      m.course_read_done({ host: 'learn.deeplearning.ai', what: what.join(', ') }),
    )
    await userEvent.click(body.getByRole('button', { name: m.course_add() }))
    const sessions = (args.onApply.mock.lastCall?.[0] ?? []).flatMap((c) => (c.type === 'course.add' ? c.sessions : []))
    await expect(sessions.filter((session) => session.kind !== 'milestone').map((session) => session.title)).toEqual([
      'AI Agents in LangGraph (1/2)',
      'AI Agents in LangGraph (2/2)',
    ])
  },
}

/** A list that has text is replaced only after **Заменить**; **Оставить мои** keeps it (IN-fill). */
export const AskBeforeReplacing: Story = {
  args: { intake: fn(readRecorded) },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(body.getByLabelText(m.course_modules()), MODULES)
    await typeLink(canvasElement, intakeCourses.deepLearningAi)
    await userEvent.click(body.getByRole('button', { name: m.course_read() }))
    await expect(await body.findByText(m.course_read_replace())).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: m.course_read_replace_no() }))
    const area = await textareaOf(canvasElement)
    await expect(area.value).toBe(MODULES)
    await userEvent.click(body.getByRole('button', { name: m.course_read() }))
    await userEvent.click(await body.findByRole('button', { name: m.course_read_replace_yes() }))
    await expect(area.value).toContain('  Introduction — 6 мин')
  },
}

/** A read in progress says what it reads and stops on **Отменить** or Esc, which leaves the dialog open (IN-press). */
export const CancelARead: Story = {
  args: { intake: fn((_url: string) => new Promise<IntakeAnswer>(() => undefined)) },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeLink(canvasElement, intakeCourses.huggingFace)
    await userEvent.click(body.getByRole('button', { name: m.course_read() }))
    await expect(statusOf(canvasElement)).toContain(m.course_reading({ host: 'huggingface.co' }))
    await userEvent.click(body.getByRole('button', { name: m.course_read_cancel() }))
    await expect(body.getByRole('button', { name: m.course_read() })).toBeInTheDocument()
    await expect(statusOf(canvasElement)).not.toContain(m.course_reading({ host: 'huggingface.co' }))
    await userEvent.click(body.getByRole('button', { name: m.course_read() }))
    await userEvent.keyboard('{Escape}')
    await expect(body.getByRole('button', { name: m.course_read() })).toBeInTheDocument()
    await expect(args.onClose).not.toHaveBeenCalled()
  },
}

/** A site that may not be read, or a read that failed, says why and what to do; the link and the list stay. */
export const RefusedAndFailedReads: Story = {
  args: {
    intake: fn((url: string) =>
      url.includes('server.test')
        ? Promise.reject(new Error('Internal server error'))
        : url.includes('timeout.test')
          ? Promise.resolve<IntakeAnswer>({ kind: 'failed', reason: 'timeout', host: 'timeout.test' })
          : readRecorded(url),
    ),
  },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(body.getByLabelText(m.course_modules()), MODULES)
    const cases: [string, string][] = [
      ['https://www.coursera.org/learn/machine-learning', m.course_read_terms({ site: 'Coursera' })],
      ['https://www.udemy.com/course/langgraph/', m.course_read_unknown_site({ host: 'www.udemy.com' })],
      ['https://partner.skills.google/course_templates/536', m.course_read_robots({ host: 'partner.skills.google' })],
      [
        'https://learn.microsoft.com/en-us/training/modules/get-started-with-ai-in-azure/',
        m.course_read_page({ host: 'learn.microsoft.com', takes: 'learn.microsoft.com/…/training/paths/…' }),
      ],
      ['курс по агентам', m.course_read_invalid()],
      ['https://server.test/course', m.course_read_failed()],
      ['https://timeout.test/course', m.course_read_timeout({ host: 'timeout.test' })],
    ]
    for (const [url, line] of cases) {
      // oxlint-disable-next-line no-await-in-loop -- one read after another in the same form
      await typeLink(canvasElement, url)
      // oxlint-disable-next-line no-await-in-loop -- one read after another in the same form
      await userEvent.click(body.getByRole('button', { name: m.course_read() }))
      // oxlint-disable-next-line no-await-in-loop -- one read after another in the same form
      await expect(await body.findByText(asRead(line), { exact: false })).toBeInTheDocument()
    }
    await expect(body.queryByText(/Internal server error|address is required/)).toBeNull()
    await expect(body.getByLabelText(m.course_link())).toHaveValue('https://timeout.test/course')
    const area = await textareaOf(canvasElement)
    await expect(area.value).toBe(MODULES)
  },
}

/**
 * A page that names its chapters but no lengths: **Часов на модуль** starts at the rate the page states, quoted, and
 * writes it into every module line without a length as one change (IN-hours-fill).
 */
export const HoursFromTheStatedRate: Story = {
  args: { intake: fn(readRecorded) },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeLink(canvasElement, intakeCourses.huggingFace)
    await userEvent.click(body.getByRole('button', { name: m.course_read() }))
    await expect(await body.findByText(m.course_read_no_lengths(), { exact: false })).toBeInTheDocument()
    await expect(body.getByLabelText(m.course_hours_each())).toHaveValue(7)
    await expect(
      body.getByText(m.course_hours_quote({ quote: 'approximately 6-8 hours of work per week' })),
    ).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: m.course_hours_fill({ count: 14 }) }))
    const area = await textareaOf(canvasElement)
    const lines = area.value.split('\n').filter((line) => !line.startsWith(' '))
    await expect(lines).toHaveLength(14)
    await expect(lines.every((line) => line.includes(' — 7 ч'))).toBe(true)
    await expect(body.queryByLabelText(m.course_hours_each())).not.toBeInTheDocument()
  },
}

const offered = newCoursePace(fixturePlan, fixtureNow)

/** Once the list has a length, the pace shows with what it came from, and the person may change it (IN-pace-shown). */
export const PaceShown: Story = {
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(await body.findByLabelText(m.course_modules()), 'Long module — 4h')
    const field = body.getByLabelText(m.course_pace())
    await expect(field).toHaveValue(Math.round(offered.pace * 20) / 20)
    await expect(
      body.getByText(
        offered.basis === 'all'
          ? m.course_pace_all({ count: offered.logged, minutes: Math.round(offered.pace * 60) })
          : m.course_pace_plan({ count: offered.logged }),
        { exact: false },
      ),
    ).toBeInTheDocument()
    await userEvent.clear(field)
    await userEvent.type(field, '1.5')
    await expect(body.getByText(m.course_pace_own(), { exact: false })).toBeInTheDocument()
    await expect(
      body.getByText(asRead(`${m.course_modules_count({ count: 1 })}, ${fmtHours(6)}`), { exact: false }),
    ).toBeInTheDocument()
  },
}

/** A plan with nothing in its weeks ahead, so every session would go at the start time but for the meeting */
const clearPlan: Plan = { ...fixturePlan, events: [] }
const opening = startOfDay(fixtureNow) + DAY
const [hours = 0, minutes = 0] = defaultStudyHours(clearPlan).from.split(':').map(Number)
/** A connected calendar's meeting at the form's start time, every weekday of the twelve weeks ahead */
const meetings: BusyBlock[] = Array.from({ length: 84 }, (_, i) => opening + i * DAY)
  .filter((day) => weekday(day) % 6 !== 0)
  .map((day) => day + hours * HOUR + minutes * 60_000)
  .map((s) => ({ title: 'Планёрка', s, e: s + HOUR }))

/** The sessions go around the busy time of the person's calendars from the first day on, as far as they reach. */
export const GoesAroundTheBusyTime: Story = {
  args: {
    plan: clearPlan,
    around: fn((from: number, to: number) => Promise.resolve(meetings.filter((b) => b.s < to && b.e > from))),
  },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.type(await body.findByLabelText(m.course_name()), 'LangGraph')
    await userEvent.type(body.getByLabelText(m.course_modules()), MODULES)
    await expect(await body.findByText(m.course_sessions({ count: 4 }), { exact: false })).toBeInTheDocument()
    await waitFor(() => expect(args.around).toHaveBeenCalledWith(opening, expect.any(Number)))
    await userEvent.click(body.getByRole('button', { name: m.course_add() }))
    await waitFor(() => expect(args.onApply).toHaveBeenCalled())
    const sessions = (args.onApply.mock.lastCall?.[0] ?? []).flatMap((c) => (c.type === 'course.add' ? c.sessions : []))
    const studied = sessions.filter((session) => session.kind !== 'milestone')
    await expect(studied).toHaveLength(4)
    const onMeeting = studied.filter((session) =>
      meetings.some((b) => b.s < parseLocal(session.end) && parseLocal(session.start) < b.e),
    )
    await expect(onMeeting).toEqual([])
  },
}

/**
 * A refused address offers the paste beside its reason and keeps the link; a pasted syllabus becomes the module list
 * and the name through the same review as a read page, the lines with no length take the default and are counted, and
 * the course adds as one `course.add`. A photo or a PDF goes through the person's own chat: the request is copied
 * and nothing is sent from here (IN-paste-dialog, IN-paste-refused, IN-paste-chat).
 */
export const PasteASyllabus: Story = {
  args: { intake: fn(readRecorded) },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeLink(canvasElement, 'https://www.coursera.org/learn/machine-learning')
    await userEvent.click(body.getByRole('button', { name: m.course_read() }))
    await expect(
      await body.findByText(asRead(m.course_read_terms({ site: 'Coursera' })), { exact: false }),
    ).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: m.course_paste_here() }))
    const text = await body.findByLabelText(m.course_paste_label())
    await userEvent.click(text)
    await userEvent.paste(pastedSyllabi.school)
    await userEvent.click(body.getByRole('button', { name: m.course_paste_make() }))
    const area = await textareaOf(canvasElement)
    await expect(area.value).toContain('Клетка — основа жизни — 2 ч')
    await expect(area.value).toContain('Эволюция — 1 ч')
    await expect(body.getByLabelText(m.course_name())).toHaveValue('Биология, 9 класс — программа')
    await expect(body.getByLabelText(m.course_link())).toHaveValue('https://www.coursera.org/learn/machine-learning')
    await expect(body.getByText(asRead(m.course_paste_guessed({ count: 2 })), { exact: false })).toBeInTheDocument()

    const written = fn(async (_text: string) => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: written }, configurable: true })
    await userEvent.click(body.getByRole('button', { name: m.course_scan_open() }))
    await userEvent.click(body.getByRole('button', { name: m.course_scan_copy() }))
    await waitFor(() => expect(written).toHaveBeenCalledWith(m.course_scan_prompt()))
    await expect(body.getByRole('link', { name: /Claude/ })).toHaveAttribute('target', '_blank')

    await waitFor(() => expect(body.getByRole('button', { name: m.course_add() })).toBeEnabled())
    await userEvent.click(body.getByRole('button', { name: m.course_add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'course.add', name: 'Биология, 9 класс — программа' }),
    ])

    // Short times stay a guess: read as hours and minutes first, and one switch re-reads the same text.
    await userEvent.clear(text)
    await userEvent.click(text)
    await userEvent.paste(pastedSyllabi.clips)
    await userEvent.click(body.getByRole('button', { name: m.course_paste_make() }))
    await userEvent.click(await body.findByRole('button', { name: m.course_read_replace_yes() }))
    await expect(area.value).toContain('Intro — 3 ч 20 мин')
    await expect(body.getByRole('radio', { name: (name) => name === m.course_paste_clock_hm() })).toBeChecked()
    await userEvent.click(body.getByRole('radio', { name: (name) => name === m.course_paste_clock_ms() }))
    await expect(area.value).toContain('Intro — 4 мин')
  },
}
