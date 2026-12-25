import { m } from '@lc/i18n/messages'
import { topicOf } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { notesByKey, withRecall, questionId, type NoteVersion, type SessionNote } from '@lc/plan-domain/notes'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { NoteSaved } from '../model/source'
import type { Notes } from '../model/use-notes'
import { SessionNotes } from './SessionNotes'

/** Three parts of one module: the first done, the second open in the card */
const FIRST = 'certs-014@learning-curve'
const SECOND = 'certs-016@learning-curve'
const THIRD = 'certs-017@learning-curve'
const event = itemAt(fixturePlan.events.filter((e) => e.uid === SECOND))

const note = (key: string, markdown: string, revision = 1): SessionNote => ({
  key,
  markdown,
  created: '2026-12-01T10:00:00.000Z',
  updated: '2026-12-01T11:00:00.000Z',
  revision,
})

const earlier = note(
  FIRST,
  '## Сделано\n\n- 13:40 собрал агента локально\n\n## Дальше\n\n- начать с деплоя в Cloud Run, §3\n',
)
const mine = note(
  SECOND,
  '## Главное\n\n- `adk deploy cloud_run` берёт **сервис** из `.env`\n- [x] прочитал гайд\n- [ ] запустить\n\n## Ресурсы\n\n- <https://google.github.io/adk-docs/deploy/>\n',
)
const later = note(THIRD, '## Вопросы\n\n- Как передать секреты?\n')

/** Two earlier texts of this part's note: one a save replaced, one a clear took */
const versions: NoteVersion[] = [
  {
    ...note(SECOND, '## Сделано\n\n- 14:05 задеплоил в Cloud Run\n- 14:20 проверил логи\n', 2),
    updated: '2026-12-14T11:32:00.000Z',
    kept: '2026-12-14T11:40:00.000Z',
  },
  {
    ...note(SECOND, '## Вопросы\n\n- Сколько стоит минута Cloud Run?\n', 1),
    updated: '2026-12-12T15:10:00.000Z',
    kept: '2026-12-12T15:20:00.000Z',
    cleared: true,
  },
]

interface Options {
  canWrite?: boolean
  save?: Notes['save']
  versions?: NoteVersion[]
}

function notesOf(stored: SessionNote[], options: Options = {}): Notes {
  const save: Notes['save'] =
    options.save ??
    (async (key, markdown, revision): Promise<NoteSaved> =>
      Promise.resolve({ ok: true, note: note(key, markdown, revision + 1) }))
  const canWrite = options.canWrite ?? true
  const kept = options.versions ?? versions
  const restore = fn(async (key: string, revision: number) => {
    const back = kept.find((v) => v.revision === revision)
    return Promise.resolve(note(key, back?.markdown ?? '', 9))
  })
  return {
    byKey: notesByKey(stored),
    canWrite,
    save: fn(save),
    append: fn(async (uid: string) => Promise.resolve(note(uid, ''))),
    recall: fn(async (_uid: string, key: string) => Promise.resolve(note(key, ''))),
    ...(canWrite ? { restore } : {}),
    source: {
      notes: stored,
      canWrite,
      save,
      append: async (uid) => Promise.resolve(note(uid, '')),
      recall: async (_uid, key) => Promise.resolve(note(key, '')),
      previewImport: async () => Promise.resolve([]),
      applyImport: async () => Promise.resolve([]),
      versions: fn(async () => Promise.resolve(kept)),
      restore,
    },
  }
}

const meta = {
  title: 'Planner/Widgets/SessionNotes',
  component: SessionNotes,
  args: { plan: fixturePlan, event, notes: notesOf([earlier]), expanded: false },
  argTypes: { plan: { control: false }, event: { control: false }, notes: { control: false } },
  decorators: [
    (Story) => (
      <div className="max-w-[520px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SessionNotes>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing written for this part yet: where the last part said to start, and the sections to use. */
export const FromLastTime: Story = {
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await expect(ui.getByRole('region', { name: m.notes_from_last_time() })).toHaveTextContent('Cloud Run')
    await expect(ui.getByText(/Сделано · Главное · Вопросы · Дальше · Ресурсы|Done · Key notes/)).toBeVisible()
  },
}

/** A written note renders as Markdown: headings, code, a task list, a link. */
export const WithNote: Story = {
  args: { notes: notesOf([earlier, mine]) },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await expect(ui.getByRole('link', { name: 'https://google.github.io/adk-docs/deploy/' })).toHaveAttribute(
      'target',
      '_blank',
    )
    await expect(ui.getAllByRole('checkbox')).toHaveLength(2)
  },
}

/** The notes of every connected part, folded under one line; this part is marked. */
export const ConnectedNotes: Story = {
  args: { notes: notesOf([earlier, mine, later]) },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await userEvent.click(ui.getByText(m.notes_connected({ count: 3 })))
    await expect(ui.getByText('Как передать секреты?')).toBeVisible()
    await expect(ui.getByText(new RegExp(m.notes_this_session()))).toBeVisible()
  },
}

/** Edit opens the Markdown editor; typing saves itself after a pause. */
export const Editing: Story = {
  args: { notes: notesOf([earlier, mine]) },
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_edit() }))
    // The first edit loads the editor, which a busy machine takes more than the usual second for.
    const editor = await ui.findByRole(
      'textbox',
      { name: m.notes_editor_label({ title: event.title }) },
      { timeout: 5000 },
    )
    await userEvent.click(editor)
    await userEvent.keyboard('ещё')
    await waitFor(() => expect(args.notes.save).toHaveBeenCalled(), { timeout: 3000 })
    await expect(ui.getByRole('status')).toHaveTextContent(m.notes_saved())
  },
}

/** The expanded card: the editor and the rendered note side by side. */
export const EditingExpanded: Story = {
  args: { notes: notesOf([earlier, mine]), expanded: true },
  decorators: [
    (Story) => (
      <div className="w-[1100px] max-w-none">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_edit() }))
    await expect(await ui.findByLabelText(m.notes_preview())).toBeVisible()
  },
}

/** The note changed elsewhere meanwhile: both texts stay until the person picks one. */
export const Conflict: Story = {
  args: {
    notes: notesOf([earlier, mine], {
      save: async () => Promise.resolve({ ok: false, note: note(SECOND, '## Главное\n\n- с Mac: про регионы\n', 2) }),
    }),
  },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_edit() }))
    const editor = await ui.findByRole('textbox', { name: m.notes_editor_label({ title: event.title }) })
    await userEvent.click(editor)
    await userEvent.keyboard('x')
    const alert = await ui.findByRole('alert', {}, { timeout: 3000 })
    await expect(alert).toHaveTextContent('про регионы')
    await expect(within(alert).getByRole('button', { name: m.notes_keep_mine() })).toBeVisible()
    await expect(within(alert).getByRole('button', { name: m.notes_take_theirs() })).toBeVisible()
  },
}

/** Where notes are read only, there is no Edit; History reads, and offers no Restore. */
export const ReadOnly: Story = {
  args: { notes: notesOf([earlier, mine], { canWrite: false }) },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await expect(ui.queryByRole('button', { name: m.notes_edit() })).toBeNull()
    await userEvent.click(ui.getByRole('button', { name: m.notes_history() }))
    await expect(await ui.findByRole('list', { name: m.notes_history_versions() })).toBeVisible()
    await expect(ui.queryByRole('button', { name: m.notes_restore_version() })).toBeNull()
  },
}

/**
 * History lists the note's versions, newest first, with the lines each has that the note lacks now; the one picked is
 * shown, and Restore makes it the note again.
 */
export const History: Story = {
  args: { notes: notesOf([earlier, mine]) },
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_history() }))
    await expect(ui.getByRole('button', { name: m.notes_history() })).toHaveAttribute('aria-pressed', 'true')
    const list = await ui.findByRole('list', { name: m.notes_history_versions() })
    const rows = within(list).getAllByRole('button')
    await expect(rows).toHaveLength(2)
    await expect(rows[0]).toHaveAttribute('aria-pressed', 'true')
    await expect(rows[0]).toHaveTextContent(m.notes_version_gone({ count: 3 }))
    await expect(rows[1]).toHaveTextContent(m.notes_version_cleared())
    await expect(ui.getByText(/проверил логи/)).toBeVisible()
    const older = rows[1]
    if (!older) throw new Error('No second version')
    await userEvent.click(older)
    await expect(ui.getByText(/Сколько стоит минута/)).toBeVisible()
    await userEvent.click(ui.getByRole('button', { name: m.notes_restore_version() }))
    await expect(args.notes.restore).toHaveBeenCalledWith(SECOND, 1)
    // The button may be gone or disabled once the note is the version: focus goes to what the restore did.
    await waitFor(() => expect(ui.getByText(m.notes_restored())).toHaveFocus())
  },
}

/** A card whose note changes as a restore stores it, as the planner's does. */
function LiveNotes(props: Omit<ComponentProps<typeof SessionNotes>, 'notes'>) {
  const [current, setCurrent] = useState<SessionNote>({ ...mine, revision: 4 })
  // Newest first, as the server answers them
  const [kept, setKept] = useState<NoteVersion[]>([
    {
      ...note(SECOND, '## Сделано\n\n- 14:05 задеплоил\n', 3),
      updated: '2026-12-14T11:32:40.000Z',
      kept: '2026-12-14T11:50:00.000Z',
    },
    ...versions,
  ])
  const restore = async (key: string, revision: number) => {
    const back = kept.find((v) => v.revision === revision)
    const next = note(key, back?.markdown ?? '', current.revision + 10)
    setKept((now) => [{ ...current, kept: '2026-12-14T12:00:00.000Z' }, ...now])
    setCurrent(next)
    return Promise.resolve(next)
  }
  const base = notesOf([earlier, current])
  const notes: Notes = { ...base, restore, source: { ...base.source, versions: async () => Promise.resolve(kept) } }
  return <SessionNotes {...props} notes={notes} />
}

/**
 * After a restore the list is read again: it stays on screen meanwhile, the restored version stays picked, focus goes
 * to what was done, and two versions written in one minute tell their seconds apart.
 */
export const HistoryKeepsItsPlace: Story = {
  render: (args) => <LiveNotes plan={args.plan} event={args.event} expanded={args.expanded} />,
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_history() }))
    const list = await ui.findByRole('list', { name: m.notes_history_versions() })
    await expect(list).toHaveTextContent('14:32:00')
    await expect(list).toHaveTextContent('14:32:40')
    const cleared = within(list).getByRole('button', { name: new RegExp(m.notes_version_cleared()) })
    await userEvent.click(cleared)
    await userEvent.click(ui.getByRole('button', { name: m.notes_restore_version() }))
    await waitFor(() => expect(ui.getByText(m.notes_restored())).toHaveFocus())
    await waitFor(() => expect(within(list).getAllByRole('button')).toHaveLength(4))
    await expect(within(list).getByRole('button', { name: new RegExp(m.notes_version_cleared()) })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

/** A note with no versions yet says how they are kept. */
export const HistoryEmpty: Story = {
  args: { notes: notesOf([earlier, mine], { versions: [] }) },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_history() }))
    await expect(await ui.findByText(m.notes_history_empty())).toBeVisible()
    await userEvent.click(ui.getByRole('button', { name: m.notes_history_close() }))
    await expect(ui.queryByText(m.notes_history_empty())).toBeNull()
    await expect(ui.getByRole('button', { name: m.notes_history() })).toHaveFocus()
  },
}

/**
 * Ask a tutor copies a prompt for the person's own chat: the course, the topic, the goal and the note, asking to be
 * quizzed with a hint first and the answer on request; the chat apps open from the same press.
 */
export const AskATutor: Story = {
  args: { notes: notesOf([earlier, mine]) },
  play: async ({ canvasElement }) => {
    const written = fn(async (_text: string) => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: written }, configurable: true })
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_tutor() }))
    await userEvent.click(ui.getByRole('button', { name: m.notes_tutor_copy() }))
    await waitFor(() => expect(written).toHaveBeenCalledTimes(1))
    const prompt = String(written.mock.calls.at(0)?.at(0))
    await expect(prompt).toContain(event.title)
    await expect(prompt).toContain('adk deploy cloud_run')
    await expect(prompt).toContain(fixturePlan.calendars.find((c) => c.id === event.calendar)?.name ?? '')
    await expect(ui.getByRole('link', { name: /Claude/ })).toHaveAttribute('target', '_blank')
  },
}

/** Draft questions copies a prompt asking for questions in the syntax a note reads back. */
export const DraftQuestions: Story = {
  args: { notes: notesOf([earlier, mine]) },
  play: async ({ canvasElement }) => {
    const written = fn(async (_text: string) => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: written }, configurable: true })
    const ui = within(canvasElement)
    await userEvent.click(ui.getByRole('button', { name: m.notes_questions() }))
    await userEvent.click(ui.getByRole('button', { name: m.notes_tutor_copy() }))
    await waitFor(() => expect(written).toHaveBeenCalledTimes(1))
    const prompt = String(written.mock.calls.at(0)?.at(0))
    await expect(prompt).toContain('? ')
    await expect(prompt).toContain('adk deploy cloud_run')
  },
}

const REVIEW = 'review-1'
const reviewEvent = {
  ...event,
  uid: REVIEW,
  title: `Повтор: ${topicOf(event)} (1/3)`,
  kind: 'review' as const,
  start: '2026-12-30T10:00',
  end: '2026-12-30T10:30',
}
const reviewPlan = { ...fixturePlan, events: [...fixturePlan.events, reviewEvent] }
const asked = note(
  SECOND,
  '## Вопросы\n\n- Откуда `adk deploy cloud_run` берёт сервис?\n  Из `.env`, переменная `SERVICE`.\n- Что проверить после деплоя?\n',
)

function Returning() {
  const [stored, setStored] = useState<SessionNote[]>([earlier, asked])
  const base = notesOf(stored)
  const notes: Notes = {
    ...base,
    recall: async (_uid, key, question, verdict) => {
      const kept = stored.find((n) => n.key === key) ?? asked
      const next = withRecall(kept, questionId(question), { at: reviewEvent.start, verdict })
      setStored((now) => now.map((n) => (n.key === key ? next : n)))
      return Promise.resolve(next)
    },
  }
  return <SessionNotes plan={reviewPlan} event={reviewEvent} notes={notes} expanded={false} />
}

/** A review of the module brings back the questions written in its notes: the answer waits until it is asked for. */
export const QuestionsComeBack: Story = {
  render: () => <Returning />,
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    const region = ui.getByRole('region', { name: m.recall_title() })
    await expect(within(region).getByText(/берёт сервис/)).toBeVisible()
    await expect(within(region).queryByText(/переменная/)).toBeNull()
    // only the question with no answer written offers Got it before anything is shown
    await expect(within(region).getAllByRole('button', { name: m.recall_got() })).toHaveLength(1)
    const [show] = within(region).getAllByRole('button', { name: m.recall_show() })
    if (!show) throw new Error('no Show the answer button')
    await userEvent.click(show)
    await expect(within(region).getByText(/переменная/)).toBeVisible()
    await expect(within(region).getAllByRole('button', { name: m.recall_got() })).toHaveLength(2)
    const [got] = within(region).getAllByRole('button', { name: m.recall_got() })
    if (!got) throw new Error('no Got it button')
    await userEvent.click(got)
    await expect(await within(region).findByText(m.recall_got_done())).toBeVisible()
  },
}
