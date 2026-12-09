import { m } from '@lc/i18n/messages'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { notesByKey, type ImportRow, type SessionNote } from '@lc/plan-domain/notes'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { NoteSaved, NotesSource } from '../model/source'
import type { Notes } from '../model/use-notes'
import { NotesDialog } from './NotesDialog'

const FIRST = 'certs-014@learning-curve'
const SECOND = 'certs-016@learning-curve'
const second = itemAt(fixturePlan.events.filter((e) => e.uid === SECOND))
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
const preview: ImportRow[] = [
  { name: 'gemini-certs/second.md', key: SECOND, title: second.title, status: 'changed' },
  { name: 'stray.md', key: null, title: '', status: 'unmatched' },
]

function notesOf(stored: SessionNote[], canWrite = true): Notes {
  const source: NotesSource = {
    notes: stored,
    canWrite,
    save: async (): Promise<NoteSaved> => Promise.resolve({ ok: true, note: null }),
    append: async (uid) => Promise.resolve(note(uid, '')),
    exportUrl: '/api/notes-export',
    previewImport: fn(async () => Promise.resolve(preview)),
    applyImport: fn(async () => Promise.resolve(preview)),
  }
  return {
    byKey: notesByKey(stored),
    canWrite,
    save: fn(async (): Promise<NoteSaved> => Promise.resolve({ ok: true, note: null })),
    append: async (uid) => Promise.resolve(note(uid, '')),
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
  },
}

/** Import reads the files, shows what it would do, and changes nothing until Import N. */
export const ImportPreviewsFirst: Story = {
  play: async ({ canvasElement, args }) => {
    const ui = within(canvasElement)
    const file = new File(['---\nuid: "certs-016@learning-curve"\n---\n\n- new text\n'], 'second.md', {
      type: 'text/markdown',
    })
    await userEvent.upload(ui.getByLabelText(m.notes_import()), file)
    const shown = await ui.findByRole('status', { name: m.notes_import_preview() })
    await expect(shown).toHaveTextContent(m.notes_import_changed())
    await expect(shown).toHaveTextContent(m.notes_import_unmatched())
    await expect(args.notes.source.applyImport).not.toHaveBeenCalled()
    await userEvent.click(within(shown).getByRole('button', { name: m.notes_import_apply({ count: 1 }) }))
    await expect(args.notes.source.applyImport).toHaveBeenCalledWith([expect.objectContaining({ name: 'second.md' })])
    await expect(await ui.findByText(m.notes_import_done({ count: 1 }))).toBeInTheDocument()
  },
}

/** Read only: the notes and Export, no Import and no Delete. */
export const ReadOnly: Story = {
  args: { notes: notesOf(written, false) },
  play: async ({ canvasElement }) => {
    const ui = within(canvasElement)
    await expect(ui.queryByLabelText(m.notes_import())).toBeNull()
    await expect(ui.queryByRole('button', { name: m.notes_delete() })).toBeNull()
  },
}

/** No notes yet. */
export const Empty: Story = {
  args: { notes: notesOf([]) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(m.notes_dialog_empty())).toBeInTheDocument()
  },
}
