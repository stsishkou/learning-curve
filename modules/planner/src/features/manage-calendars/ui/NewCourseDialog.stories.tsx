import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import type { PlanChange } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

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
        `${m.course_modules_count({ count: 3 })}, ${fmtHours(5)} · ${m.course_labs({ count: 1 })}`,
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
