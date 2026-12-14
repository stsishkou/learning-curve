import { m } from '@lc/i18n/messages'
import { isSession, type Plan, type PlanChange } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { GoalDraftsBar } from './GoalDraftsBar'
import { GoalDraftsDialog } from './GoalDraftsDialog'

const open = fixturePlan.events.filter((e) => isSession(e) && !e.done)
const certs = open.filter((e) => e.calendar === 'certs').slice(0, 2)
const hf = open.filter((e) => e.calendar === 'hfllm').slice(0, 1)
const [first, second] = certs
const [third] = hf
if (!first || !second || !third) throw new Error('The fixture plan has too few open sessions')
const GOALS: Record<string, string> = {
  [first.uid]: 'Доступ к Google Skills есть, модули пути сверены с этим планом, часы каждого записаны',
  [second.uid]: 'Агент развёрнут и отвечает на запрос',
  [third.uid]: 'Модель загружена, сохранена и перезагружена',
}
const drafted: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => {
    const goalDraft = GOALS[e.uid]
    return goalDraft ? { ...e, goalDraft } : e
  }),
}
const startOf = (uid: string) => drafted.events.find((e) => e.uid === uid)?.start ?? ''

const meta = {
  title: 'Planner/Features/GoalDraftsDialog',
  component: GoalDraftsDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 640 } } },
  args: {
    open: true,
    plan: drafted,
    onApply: fn(async (_change: Extract<PlanChange, { type: 'goal.decide' }>) => {}),
    onClose: fn(),
  },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof GoalDraftsDialog>

export default meta
type Story = StoryObj<typeof meta>

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)

/** By course, each draft checked to keep; an edited one is kept as edited, an unchecked one dropped, in one answer. */
export const KeepEditedDropUnchecked: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await expect(await body.findByRole('heading', { name: 'Gemini Certs' })).toBeInTheDocument()
    const field = body.getByRole('textbox', { name: m.goal_drafts_field({ title: second.title }) })
    await userEvent.clear(field)
    await userEvent.type(field, 'Агент отвечает из Agent Engine')
    const thirdRow = body.getByRole('textbox', { name: m.goal_drafts_field({ title: third.title }) }).closest('li')
    if (!(thirdRow instanceof HTMLElement)) throw new Error('No row for the third draft')
    await userEvent.click(within(thirdRow).getByRole('checkbox'))
    await expect(body.getByText(m.goal_drafts_dropping({ count: 1 }))).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: m.goal_drafts_keep({ count: 2 }) }))
    await expect(args.onApply).toHaveBeenCalledWith({
      type: 'goal.decide',
      keep: [
        { uid: first.uid, goal: GOALS[first.uid] },
        { uid: second.uid, goal: 'Агент отвечает из Agent Engine' },
      ],
      drop: [third.uid],
    })
    await expect(args.onClose).toHaveBeenCalled()
  },
}

/** Drop all answers every draft with no goal kept. */
export const DropAll: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(await body.findByRole('button', { name: m.goal_drafts_drop_all() }))
    await expect(args.onApply).toHaveBeenCalledWith({
      type: 'goal.decide',
      keep: [],
      drop: [first.uid, second.uid, third.uid].toSorted((a, b) => startOf(a).localeCompare(startOf(b))),
    })
  },
}

/** A failed save says why and keeps the dialog open. */
export const FailedSaveStaysOpen: Story = {
  args: {
    onApply: fn(async (_change: Extract<PlanChange, { type: 'goal.decide' }>) =>
      Promise.reject(new Error('read-only')),
    ),
  },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(await body.findByRole('button', { name: m.goal_drafts_keep({ count: 3 }) }))
    await expect(await body.findByRole('alert')).toHaveTextContent('read-only')
    await expect(args.onClose).not.toHaveBeenCalled()
  },
}

/** The notice in Ждут ответа: the course is named when all drafts are in one. */
export const Bar: StoryObj<typeof GoalDraftsBar> = {
  render: () => (
    <div className="grid gap-2 p-4">
      <GoalDraftsBar plan={drafted} drafts={certs} onReview={fn()} />
      <GoalDraftsBar plan={drafted} drafts={[...certs, ...hf]} onReview={fn()} />
    </div>
  ),
  parameters: { dialog: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const name = drafted.calendars.find((c) => c.id === 'certs')?.name ?? ''
    await expect(canvas.getByText(m.goal_drafts_bar_course({ count: 2, name }))).toBeInTheDocument()
    await expect(canvas.getByText(m.goal_drafts_bar({ count: 3 }))).toBeInTheDocument()
  },
}

/**
 * On a phone each draft is read whole: its field wraps and grows with the text instead of showing a slice of one
 * line, and a line break typed or pasted stays one line of goal.
 */
export const PhoneShowsTheWholeDraft: Story = {
  parameters: {
    viewport: { options: { phone: { name: 'Phone', styles: { width: '375px', height: '740px' }, type: 'mobile' } } },
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await expect(window.innerWidth).toBeLessThan(400)
    const field = await body.findByRole('textbox', { name: m.goal_drafts_field({ title: first.title }) })
    await expect(field.tagName).toBe('TEXTAREA')
    await expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth)
    await expect(field.scrollHeight).toBeLessThanOrEqual(field.clientHeight + 1)
    const short = body.getByRole('textbox', { name: m.goal_drafts_field({ title: second.title }) })
    await expect(field.clientHeight).toBeGreaterThan(short.clientHeight)
    await userEvent.clear(short)
    await userEvent.type(short, 'Агент{Enter}отвечает')
    await userEvent.click(body.getByRole('button', { name: m.goal_drafts_keep({ count: 3 }) }))
    const answer = args.onApply.mock.lastCall?.[0]
    await expect(answer?.keep).toContainEqual({ uid: second.uid, goal: 'Агент отвечает' })
    const dialog = canvasElement.ownerDocument.querySelector('dialog')
    await expect(dialog?.scrollWidth ?? Infinity).toBeLessThanOrEqual(dialog?.clientWidth ?? 0)
  },
}
