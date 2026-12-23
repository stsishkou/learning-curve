import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorSelection, EditorState } from '@codemirror/state'
import { EditorView, keymap, placeholder } from '@codemirror/view'
import { tags } from '@lezer/highlight'

export interface MarkdownEditor {
  /** Puts `text` in place of what the editor holds and the cursor at `at`, or at the end */
  replace: (text: string, at?: number) => void
  focus: () => void
  destroy: () => void
}

export interface MarkdownEditorOptions {
  text: string
  label: string
  /** Shown while the note is empty; never stored */
  hint: string
  onChange: (text: string) => void
  onBlur?: (() => void) | undefined
}

// The theme's own tokens, so the source follows the light and the dark theme.
const COLORS = HighlightStyle.define([
  { tag: tags.heading, color: 'var(--ink)', fontWeight: '650' },
  { tag: tags.strong, fontWeight: '650' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: [tags.link, tags.url], color: 'var(--focus)' },
  { tag: tags.monospace, color: 'var(--done-ink)' },
  { tag: [tags.processingInstruction, tags.list, tags.quote, tags.contentSeparator], color: 'var(--muted)' },
])

const LOOK = EditorView.theme({
  '&': { fontSize: '0.875rem', color: 'var(--ink)', backgroundColor: 'var(--surface)', borderRadius: '10px' },
  '&.cm-focused': { outline: '2px solid var(--focus)', outlineOffset: '-1px' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.55' },
  '.cm-content': { padding: '10px 12px', minHeight: '9em', caretColor: 'var(--ink)' },
  '.cm-placeholder': { color: 'var(--muted)', whiteSpace: 'pre-wrap' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: 'color-mix(in srgb, var(--focus) 22%, transparent)',
  },
})

/** A Markdown source editor mounted into `parent`: wraps long lines, continues lists on Enter, undoes with ⌘Z. */
export function mountMarkdownEditor(parent: HTMLElement, options: MarkdownEditorOptions): MarkdownEditor {
  const { text, label, hint, onChange, onBlur } = options
  // Text put in from outside is not the person's typing: it must not come back as a change to save.
  let quiet = false
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: text,
      extensions: [
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        markdown({ base: markdownLanguage }),
        syntaxHighlighting(COLORS),
        EditorView.lineWrapping,
        placeholder(hint),
        EditorView.contentAttributes.of({ 'aria-label': label, 'aria-multiline': 'true' }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !quiet) onChange(update.state.doc.toString())
          if (update.focusChanged && !update.view.hasFocus) onBlur?.()
        }),
        LOOK,
      ],
    }),
  })
  return {
    replace(next, at) {
      quiet = true
      const cursor = Math.min(at ?? next.length, next.length)
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: next },
        selection: EditorSelection.cursor(cursor),
        scrollIntoView: true,
      })
      quiet = false
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  }
}
