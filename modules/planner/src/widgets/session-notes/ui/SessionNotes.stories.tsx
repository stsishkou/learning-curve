import { m } from '@lc/i18n/messages'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { notesByKey, type SessionNote } from '@lc/plan-domain/notes'
import type { Meta, StoryObj } from '@storybook/react-vite'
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

function notesOf(stored: SessionNote[], options: { canWrite?: boolean; save?: Notes['save'] } = {}): Notes {
  const save: Notes['save'] =
    options.save ??
    (async (key, markdown, revision): Promise<NoteSaved> =>
      Promise.resolve({ ok: true, note: note(key, markdown, revision + 1) }))
  return {
    byKey: notesByKey(stored),
    canWrite: options.canWrite ?? true,
    save: fn(save),
    append: fn(async (uid: string) => Promise.resolve(note(uid, ''))),
    source: {
      notes: stored,
      canWrite: options.canWrite ?? true,
      save,
      append: async (uid) => Promise.resolve(note(uid, '')),
      previewImport: async () => Promise.resolve([]),
      applyImport: async () => Promise.resolve([]),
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
    const editor = await ui.findByRole('textbox', { name: m.notes_editor_label({ title: event.title }) })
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

/** Where notes are read only, there is no Edit. */
export const ReadOnly: Story = {
  args: { notes: notesOf([earlier, mine], { canWrite: false }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('button', { name: m.notes_edit() })).toBeNull()
  },
}
