import { m } from '@lc/i18n/messages'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { notesByKey, type DeletedNote, type ImportRow, type SessionNote } from '@lc/plan-domain/notes'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { NoteSaved, NotesSource } from '../model/source'
import type { Notes } from '../model/use-notes'
import { NotesDialog } from './NotesDialog'

const FIRST = 'certs-014@learning-curve'
const SECOND = 'certs-016@learning-curve'
const THIRD = 'certs-017@learning-curve'
const first = itemAt(fixturePlan.events.filter((e) => e.uid === FIRST))
const second = itemAt(fixturePlan.events.filter((e) => e.uid === SECOND))
const third = itemAt(fixturePlan.events.filter((e) => e.uid === THIRD))
const course = itemAt(fixturePlan.calendars.filter((c) => c.id === second.calendar))

const note = (key: string, markdown: string): SessionNote => ({
  key,
  markdown,
  created: '2026-12-01T10:00:00.000Z',
  updated: '2026-12-01T11:00:00.000Z',
  revision: 1,
})
const written = [
  note(FIRST, '## Дальше\n\n- начать с деплоя в Cloud Run, §3\n'),
  note(SECOND, '## Главное\n\n- `adk deploy cloud_run` берёт сервис из `.env`\n'),
  note('gone@learning-curve', '## Сделано\n\n- занятие, которого больше нет\n'),
]
const BOTH = { actions: ['add', 'replace', 'skip'] } satisfies Pick<ImportRow, 'actions'>
const preview: ImportRow[] = [
  { name: 'gemini-certs/second.md', key: SECOND, title: second.title, status: 'diverged', ...BOTH, action: 'add' },
  { name: 'stray.md', key: null, title: '', status: 'unmatched', actions: [], action: 'skip' },
]
const choices: ImportRow[] = [
  { name: 'gemini-certs/first.md', key: FIRST, title: first.title, status: 'edited', ...BOTH, action: 'replace' },
  ...preview,
  {
    name: 'gemini-certs/third.md',
    key: THIRD,
    title: third.title,
    status: 'new',
    actions: ['add', 'skip'],
    action: 'add',
    long: true,
  },
]
/** Two cleared notes: one of a session of the plan, one of a session that is gone */
const deleted: DeletedNote[] = [
  {
    version: {
      ...note(THIRD, '## Вопросы\n\n- Как передать секреты в Cloud Run?\n'),
      revision: 2,
      kept: '2026-12-14T09:00:00.000Z',
      cleared: true,
    },
    daysLeft: 30,
  },
  {
    version: {
      ...note('lost@learning-curve', '## Сделано\n\n- старое занятие\n'),
      kept: '2026-11-17T09:00:00.000Z',
      cleared: true,
    },
    daysLeft: 3,
  },
]

interface Fails {
  /** Deleted notes cannot be read */
  deleted?: boolean
  /** What Import answers, when it differs from the preview */
  applied?: ImportRow[]
}

function notesOf(stored: SessionNote[], canWrite = true, rows: ImportRow[] = preview, fails: Fails = {}): Notes {
  const restore = fn(async (key: string) => Promise.resolve(note(key, 'back')))
  const source: NotesSource = {
    notes: stored,
    canWrite,
    save: async (): Promise<NoteSaved> => Promise.resolve({ ok: true, note: null }),
    append: async (uid) => Promise.resolve(note(uid, '')),
    recall: async (_uid, key) => Promise.resolve(note(key, '')),
    exportUrl: '/api/notes-export',
    previewImport: fn(async () => Promise.resolve(rows)),
    applyImport: fn(async () => Promise.resolve(fails.applied ?? rows)),
    deleted: fn(async () => (fails.deleted ? Promise.reject(new Error('offline')) : Promise.resolve(deleted))),
    restore,
  }
  return {
    byKey: notesByKey(stored),
    canWrite,
    save: fn(async (): Promise<NoteSaved> => Promise.resolve({ ok: true, note: null })),
    append: async (uid) => Promise.resolve(note(uid, '')),
    recall: async (_uid, key) => Promise.resolve(note(key, '')),
    ...(canWrite ? { restore } : {}),
    source,
  }
}

const meta = {
  title: 'Planner/Widgets/NotesDialog',
  component: NotesDialog,
  args: { plan: fixturePlan, notes: notesOf(written), open: true, onClose: fn(), onOpen: fn() },
  argTypes: { plan: { control: false }, notes: { control: false } },
} satisfies Meta<typeof NotesDialog>

export default meta
type Story = StoryObj<typeof meta>

/** The notes by course, each session's under its title; Open the session goes to its card. */
export const ByCourse: Story = {
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    const own = ui.getByRole('region', { name: course.name })
    const row = within(own).getByText(second.title).closest('li')
    if (!row) throw new Error('No row for the session')
    await userEvent.click(within(row).getByText(second.title))
    await waitFor(() => expect(within(row).getByText(/берёт сервис/)).toBeVisible())
    await userEvent.click(within(row).getByRole('button', { name: m.notes_open_session() }))
    await expect(args.onOpen).toHaveBeenCalledWith(SECOND)
    await expect(ui.getByRole('link', { name: m.notes_export() })).toHaveAttribute('href', '/api/notes-export')
  },
}

/** A note whose session is gone is kept, listed apart, and can be deleted. */
export const RemovedApart: Story = {
  play: async ({ canvasElement, args }) => {
    const gone = within(canvasElement).getByRole('region', { name: m.notes_removed_group() })
    await expect(gone).toHaveTextContent('занятие, которого больше нет')
    await userEvent.click(within(gone).getByRole('button', { name: m.notes_delete() }))
    await expect(args.notes.save).toHaveBeenCalledWith('gone@learning-curve', '', 1)
    await waitFor(() => expect(within(canvasElement).getByText(m.notes_deleted_removed())).toHaveFocus())
  },
}

/** Import reads the files, shows what it would do, and changes nothing until Import N. */
export const ImportPreviewsFirst: Story = {
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    const text = '---\nuid: "certs-016@learning-curve"\n---\n\n- new text\n'
    const file = new File([text], 'second.md', { type: 'text/markdown' })
    await userEvent.upload(ui.getByLabelText(m.notes_import()), file)
    const shown = await ui.findByRole('status', { name: m.notes_import_preview() })
    await expect(shown).toHaveTextContent(m.notes_import_diverged())
    await expect(shown).toHaveTextContent(m.notes_import_unmatched())
    await expect(shown).toHaveTextContent(m.notes_import_rule())
    const choice = within(shown).getByRole('combobox', { name: m.notes_import_action_label({ title: second.title }) })
    await expect(choice).toHaveValue('add')
    await expect(args.notes.source.applyImport).not.toHaveBeenCalled()
    await userEvent.click(within(shown).getByRole('button', { name: m.notes_import_apply({ count: 1 }) }))
    await expect(args.notes.source.applyImport).toHaveBeenCalledWith([{ name: 'second.md', text }])
    await expect(await ui.findByText(m.notes_import_done({ count: 1 }))).toBeInTheDocument()
  },
}

/** The preview of an import with a file of each kind, before Import: what each does, and the choice where there is one. */
export const ImportPreview: Story = {
  args: { notes: notesOf(written, true, choices) },
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    const files = ['first.md', 'second.md', 'stray.md', 'third.md'].map(
      (name) => new File(['---\nuid: "x"\n---\n\ntext\n'], name, { type: 'text/markdown' }),
    )
    await userEvent.upload(ui.getByLabelText(m.notes_import()), files)
    const shown = await ui.findByRole('status', { name: m.notes_import_preview() })
    await expect(within(shown).getAllByRole('combobox')).toHaveLength(3)
    await expect(shown).toHaveTextContent(m.notes_import_long())
    const apply = within(shown).getByRole('button', { name: m.notes_import_apply({ count: 3 }) })
    await waitFor(() => expect(apply).toBeVisible())
    await expect(args.notes.source.applyImport).not.toHaveBeenCalled()
  },
}

/**
 * A file of a note unchanged since its export replaces it; one of a note that changed is added under a divider; each
 * can be switched to Replace, Add or Skip, and Import counts what is left.
 */
export const ImportChoosesPerFile: Story = {
  args: { notes: notesOf(written, true, choices) },
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    const text = '---\nuid: "x"\n---\n\ntext\n'
    const files = ['first.md', 'second.md', 'stray.md', 'third.md'].map(
      (name) => new File([text], name, { type: 'text/markdown' }),
    )
    await userEvent.upload(ui.getByLabelText(m.notes_import()), files)
    const shown = await ui.findByRole('status', { name: m.notes_import_preview() })
    await expect(shown).toHaveTextContent(m.notes_import_edited())
    const edited = within(shown).getByRole('combobox', { name: m.notes_import_action_label({ title: first.title }) })
    await expect(edited).toHaveValue('replace')
    await userEvent.selectOptions(edited, 'skip')
    await expect(within(shown).getByRole('option', { name: m.notes_import_add_new() })).toBeInTheDocument()
    await userEvent.click(within(shown).getByRole('button', { name: m.notes_import_apply({ count: 2 }) }))
    // Only the choice the person changed goes with its file: the server decides the rest again, against the note as
    // it is when Import is pressed.
    await expect(args.notes.source.applyImport).toHaveBeenCalledWith([
      { name: 'first.md', text, action: 'skip' },
      { name: 'second.md', text },
      { name: 'stray.md', text },
      { name: 'third.md', text },
    ])
  },
}

/** A cleared note waits in Deleted notes with its days left, and Restore brings it back. */
export const DeletedNotes: Story = {
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    const bin = await ui.findByRole('region', { name: m.notes_deleted_group() })
    await expect(bin).toHaveTextContent(third.title)
    await expect(bin).toHaveTextContent(asRead(m.trash_days_left({ count: 30 })))
    await expect(bin).toHaveTextContent(m.notes_deleted_no_session())
    await expect(bin).toHaveTextContent(asRead(m.trash_days_left({ count: 3 })))
    const row = within(bin).getByText(third.title).closest('li')
    if (!row) throw new Error('No row for the deleted note')
    await userEvent.click(within(row).getByText(third.title))
    await waitFor(() => expect(within(row).getByText(/Как передать секреты/)).toBeVisible())
    await userEvent.click(within(row).getByRole('button', { name: m.notes_restore() }))
    await expect(args.notes.restore).toHaveBeenCalledWith(THIRD, 2)
    await waitFor(() => expect(ui.getByText(m.notes_deleted_restored())).toHaveFocus())
  },
}

/** Deleted notes that cannot be read say so, and can be read again. */
export const DeletedNotesFail: Story = {
  args: { notes: notesOf(written, true, preview, { deleted: true }) },
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    const alert = await ui.findByRole('alert')
    await expect(alert).toHaveTextContent(m.notes_deleted_failed({ reason: 'offline' }))
    await userEvent.click(within(alert).getByRole('button', { name: m.notes_retry() }))
    await expect(args.notes.source.deleted).toHaveBeenCalledTimes(2)
  },
}

/** A file whose note changed while it was written is said apart from the files that were written. */
export const ImportPartly: Story = {
  args: {
    notes: notesOf(written, true, choices, {
      applied: choices.map((r) => (r.key === FIRST ? { ...r, failed: true } : r)),
    }),
  },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    const file = new File(['---\nuid: "x"\n---\n\ntext\n'], 'first.md', { type: 'text/markdown' })
    await userEvent.upload(ui.getByLabelText(m.notes_import()), file)
    const shown = await ui.findByRole('status', { name: m.notes_import_preview() })
    await userEvent.click(within(shown).getByRole('button', { name: m.notes_import_apply({ count: 3 }) }))
    const partly = await ui.findByText(m.notes_import_partly({ count: 2, failed: 1 }))
    await waitFor(() => expect(partly).toBeVisible())
  },
}

/** Read only: the notes, Deleted notes and Export, no Import, no Delete and no Restore. */
export const ReadOnly: Story = {
  args: { notes: notesOf(written, false) },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    const bin = await ui.findByRole('region', { name: m.notes_deleted_group() })
    await waitFor(() => expect(bin).toBeVisible())
    await expect(ui.queryByLabelText(m.notes_import())).toBeNull()
    await expect(ui.queryByRole('button', { name: m.notes_delete() })).toBeNull()
    await expect(ui.queryByRole('button', { name: m.notes_restore() })).toBeNull()
  },
}

/** No notes yet. */
export const Empty: Story = {
  args: { notes: notesOf([]) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.notes_dialog_empty())).toBeInTheDocument()
  },
}
