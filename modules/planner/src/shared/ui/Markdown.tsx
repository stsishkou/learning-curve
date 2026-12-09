import { m } from '@lc/i18n/messages'
import Markdown, { type Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'

// GFM for task lists, tables and bare addresses; a single newline stays a line break, as people type and as
// Obsidian shows it. No raw HTML plugin: HTML in the text never becomes an element.
const PLUGINS = [remarkGfm, remarkBreaks]

const HEADING = 'mt-3 mb-1 font-semibold first:mt-0'

const COMPONENTS: Components = {
  // A note's headings sit under the card's own: one level down keeps the outline of the page.
  h1: ({ node: _node, children, ...props }) => (
    <h3 className={`${HEADING} text-[1.15em]`} {...props}>
      {children}
    </h3>
  ),
  h2: ({ node: _node, children, ...props }) => (
    <h4 className={`${HEADING} text-[1.05em]`} {...props}>
      {children}
    </h4>
  ),
  h3: ({ node: _node, children, ...props }) => (
    <h5 className={HEADING} {...props}>
      {children}
    </h5>
  ),
  h4: ({ node: _node, children, ...props }) => (
    <h6 className={HEADING} {...props}>
      {children}
    </h6>
  ),
  p: ({ node: _node, ...props }) => <p className="my-1.5 first:mt-0 last:mb-0" {...props} />,
  ul: ({ node: _node, className: _task, ...props }) => <ul className="my-1.5 list-disc pl-5" {...props} />,
  ol: ({ node: _node, ...props }) => <ol className="my-1.5 list-decimal pl-5" {...props} />,
  // A task's box stands where its bullet would.
  li: ({ node: _node, className, ...props }) => (
    <li className={`my-0.5 ${className?.includes('task-list-item') ? '-ml-5 list-none' : ''}`} {...props} />
  ),
  a: ({ node: _node, href, children, ...props }) =>
    href ? (
      <a className="wrap-anywhere text-focus underline" href={href} target="_blank" rel="noreferrer" {...props}>
        {children}
      </a>
    ) : (
      <span className="underline">{children}</span>
    ),
  blockquote: ({ node: _node, ...props }) => (
    <blockquote className="my-1.5 border-l-2 border-line pl-3 text-muted" {...props} />
  ),
  code: ({ node: _node, ...props }) => (
    <code className="rounded bg-surface px-1 py-px font-mono text-[0.9em]" {...props} />
  ),
  pre: ({ node: _node, ...props }) => (
    <pre className="my-1.5 overflow-x-auto rounded-lg bg-surface p-2.5 font-mono text-[0.88em]" {...props} />
  ),
  table: ({ node: _node, ...props }) => (
    <div className="my-1.5 overflow-x-auto">
      <table className="border-collapse text-[0.95em]" {...props} />
    </div>
  ),
  th: ({ node: _node, ...props }) => <th className="border border-line px-2 py-1 text-left font-semibold" {...props} />,
  td: ({ node: _node, ...props }) => <td className="border border-line px-2 py-1" {...props} />,
  hr: ({ node: _node, ...props }) => <hr className="my-2 border-line" {...props} />,
  // The boxes of a task list, which GFM draws without a label.
  input: ({ node: _node, checked, ...props }) => (
    <input
      {...props}
      checked={checked}
      className="mr-1.5 align-[-0.1em]"
      aria-label={checked ? m.notes_task_done() : m.notes_task_open()}
    />
  ),
  img: ({ node: _node, src, alt }) =>
    // A note may link a picture; it is not loaded inside the card.
    typeof src === 'string' && src ? (
      <a className="text-focus underline" href={src} target="_blank" rel="noreferrer">
        {alt || src}
      </a>
    ) : null,
}

/**
 * Markdown as a reader sees it: CommonMark with GFM, each newline a line break, links opening in a new tab. HTML in
 * the text is never rendered and a link that is not http, https, mailto or relative loses its address.
 */
export function MarkdownText({ text, className = '' }: { text: string; className?: string | undefined }) {
  return (
    <div className={`wrap-anywhere ${className}`}>
      <Markdown remarkPlugins={PLUGINS} components={COMPONENTS}>
        {text}
      </Markdown>
    </div>
  )
}
