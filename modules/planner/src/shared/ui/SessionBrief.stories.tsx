import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { withGoal, type PlanChange } from '@lc/plan-domain'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { SessionBrief } from './SessionBrief'

const GEMINI = {
  uid: 'gemini-3@learning-curve',
  title: 'Craft ADK Agents with Persistent Memories (3/8)',
  description:
    'Course: https://partner.skills.google/paths/4740\nCraft ADK Agents with Persistent Memories (7 ч 15 мин), часть 3 из 8.',
}
const HF = {
  uid: 'hf-2@learning-curve',
  title: 'Ch 2: Using Transformers (2/4)',
  description:
    'Course: https://huggingface.co/learn/llm-course\nModule: https://huggingface.co/learn/llm-course/chapter2/1\nPipeline изнутри: токенизатор, модель, постобработка.\nDone: модель загружена, сохранена и перезагружена с диска.',
}

const meta = {
  title: 'Planner/Shared/SessionBrief',
  component: SessionBrief,
  args: { event: HF, density: 'focus', links: true },
  decorators: [
    (Story) => (
      <div className="max-w-[520px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SessionBrief>

export default meta
type Story = StoryObj<typeof meta>

/** The goal first, then the free lines, the place in the module and the links: module before course. */
export const Full: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('region', { name: m.brief_title() })).toBeInTheDocument()
    await expect(canvas.getByText('модель загружена, сохранена и перезагружена с диска.')).toBeInTheDocument()
    const links = canvas.getAllByRole('link').map((a) => a.textContent.trim())
    await expect(links).toEqual([m.open_module(), m.open_course()])
    await expect(canvas.getByText(m.brief_part({ index: 2, count: 4 }))).toBeInTheDocument()
  },
}

/** A session with no goal and no lines keeps only its place and its link, in one row and no box. */
export const Collapsed: Story = {
  args: { event: GEMINI },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('region')).toBeNull()
    await expect(
      canvas.getByText(
        asRead(
          `${m.brief_part({ index: 3, count: 8 })} · ${m.brief_module_length({ time: fmtDuration(435 * 60_000) })}`,
        ),
      ),
    ).toBeInTheDocument()
    await expect(canvas.getByRole('link', { name: m.open_course() })).toBeInTheDocument()
  },
}

const DRAFTED = {
  event: { ...GEMINI, goalDraft: 'Агент сохраняет и находит факт в Memory Bank' },
  onDecide: fn(async (_change: Extract<PlanChange, { type: 'goal.decide' }>) => {}),
}

/** A drafted goal: Keep stores it as it is, Edit then Enter stores the edited text, Drop takes it off. */
export const DraftKeepEditDrop: Story = {
  args: DRAFTED,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const { uid } = GEMINI
    await expect(canvas.getByText(m.brief_draft_title())).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: m.brief_keep() }))
    await expect(args.onDecide).toHaveBeenLastCalledWith({
      type: 'goal.decide',
      keep: [{ uid, goal: 'Агент сохраняет и находит факт в Memory Bank' }],
      drop: [],
    })
    await userEvent.click(canvas.getByRole('button', { name: m.brief_edit_goal() }))
    const field = canvas.getByRole('textbox', { name: m.brief_draft_title() })
    await userEvent.clear(field)
    await userEvent.type(field, 'Факт из прошлой беседы найден{Enter}')
    await expect(args.onDecide).toHaveBeenLastCalledWith({
      type: 'goal.decide',
      keep: [{ uid, goal: 'Факт из прошлой беседы найден' }],
      drop: [],
    })
    await userEvent.click(canvas.getByRole('button', { name: m.brief_drop() }))
    await expect(args.onDecide).toHaveBeenLastCalledWith({ type: 'goal.decide', keep: [], drop: [uid] })
  },
}

/** Esc leaves the edit without an answer. */
export const DraftEditCancelled: Story = {
  args: DRAFTED,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: m.brief_edit_goal() }))
    await userEvent.type(canvas.getByRole('textbox', { name: m.brief_draft_title() }), ' и ещё{Escape}')
    await expect(canvas.queryByRole('textbox')).toBeNull()
    await expect(canvas.getByText('«Агент сохраняет и находит факт в Memory Bank»')).toBeInTheDocument()
    await expect(args.onDecide).not.toHaveBeenCalled()
  },
}

/** Answers the draft the way the plan does: a kept goal becomes the `Done:` line, and the draft goes. */
function Answered(props: ComponentProps<typeof SessionBrief>) {
  const [event, setEvent] = useState(props.event)
  return (
    <SessionBrief
      {...props}
      event={event}
      onDecide={async (change) => {
        await props.onDecide?.(change)
        const goal = change.keep.at(0)?.goal
        setEvent(({ goalDraft: _draft, ...rest }) =>
          goal ? { ...rest, description: withGoal(rest.description, goal) } : rest,
        )
      }}
    />
  )
}

/**
 * Its edit button says what it edits, apart from the card's own Edit. Cancel and Esc give the focus back to it; a
 * kept goal gives it to the brief, which now reads that goal.
 */
export const DraftAnswerKeepsTheFocus: Story = {
  args: DRAFTED,
  render: (args) => <Answered {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const edit = () => canvas.getByRole('button', { name: m.brief_edit_goal() })
    await userEvent.click(edit())
    await userEvent.keyboard('{Escape}')
    await expect(edit()).toHaveFocus()
    await userEvent.click(edit())
    await userEvent.click(canvas.getByRole('button', { name: m.cancel() }))
    await expect(edit()).toHaveFocus()
    await userEvent.click(edit())
    await userEvent.type(canvas.getByRole('textbox', { name: m.brief_draft_title() }), ' за минуту')
    await userEvent.click(canvas.getByRole('button', { name: m.brief_keep() }))
    const brief = canvas.getByRole('region', { name: m.brief_title() })
    await waitFor(() => expect(brief).toHaveFocus())
    await expect(within(brief).getByText('Агент сохраняет и находит факт в Memory Bank за минуту')).toBeInTheDocument()
  },
}

/** Someone who cannot edit sees the draft and no way to answer it. */
export const DraftReadOnly: Story = {
  args: {
    event: { ...GEMINI, goalDraft: 'Агент сохраняет и находит факт в Memory Bank' },
    density: 'card',
    links: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(m.brief_draft_title())).toBeInTheDocument()
    await expect(canvas.queryByRole('button')).toBeNull()
    await expect(canvas.queryByRole('link')).toBeNull()
  },
}

/** In Now and Next: the goal alone, cut at two lines; nothing without a goal. */
export const Line: Story = {
  args: { density: 'line' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByText(m.brief_goal_line({ goal: 'модель загружена, сохранена и перезагружена с диска.' })),
    ).toBeInTheDocument()
    await expect(canvas.queryByRole('link')).toBeNull()
  },
}
