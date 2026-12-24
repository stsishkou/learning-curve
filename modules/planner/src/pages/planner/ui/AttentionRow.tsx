import { m } from '@lc/i18n/messages'
import { Check, ChevronDown, Hint } from '@lc/ui'
import { Fragment, useState, type ReactNode } from 'react'

/** One thing on the attention row: what the closed line says of it, and the bar it opens to */
export interface Notice {
  key: string
  title: string
  bar: ReactNode
}

interface Props {
  /** Questions that wait for the person's answer, first */
  asks: Notice[]
  /** What has drifted and is worth a look */
  warnings: Notice[]
  /** What was achieved: last, never counted with what waits */
  results: Notice[]
  /** The row opens with its bars showing, as a link that names one of them asks */
  opened?: boolean | undefined
}

/**
 * Everything that waits, warns or reports takes one line above the calendar until it is opened, so the calendar keeps
 * its room whatever the day brings: the asks first, then the warnings, then the results, which are not counted with
 * what waits. Opened, each shows its bar with its buttons, in that order.
 */
export function AttentionRow({ asks, warnings, results, opened = false }: Props) {
  const [open, setOpen] = useState(opened)
  const waiting = [...asks, ...warnings]
  if (!waiting.length && !results.length) return null
  const done = results.length > 0 && (
    <span className="flex flex-none items-center gap-1 font-semibold text-done-ink">
      <Check size={15} aria-hidden />
      {m.attention_results({ count: results.length })}
    </span>
  )
  const titles = (waiting.length ? waiting : results).map((notice) => notice.title).join(' · ')
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          data-attention
          aria-expanded={open}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-left text-[0.84375rem] hover:bg-surface-2 md:min-h-0"
          onClick={() => setOpen(!open)}
        >
          {waiting.length > 0 ? (
            <span className="flex-none font-semibold">{m.notices_waiting({ count: waiting.length })}</span>
          ) : (
            done
          )}
          <span className="min-w-0 flex-1 truncate text-muted">{titles}</span>
          {waiting.length > 0 && done}
          <ChevronDown size={16} aria-hidden className={`flex-none text-muted ${open ? 'rotate-180' : ''}`} />
        </button>
        <Hint title={m.help_attention_title()} text={m.help_attention()} />
        {results.length > 0 && <Hint title={m.help_results_title()} text={m.help_results()} />}
      </div>
      {open && (
        <div data-attention-open>
          {waiting.map((notice) => (
            <Fragment key={notice.key}>{notice.bar}</Fragment>
          ))}
          {results.length > 0 && (
            <section
              aria-label={m.results_label()}
              className="mb-3 grid grid-cols-[minmax(0,1fr)] gap-1.5 rounded-xl bg-[color-mix(in_srgb,var(--done)_8%,var(--surface))] px-3.5 py-2"
            >
              {results.map((notice) => (
                <div key={notice.key}>{notice.bar}</div>
              ))}
            </section>
          )}
        </div>
      )}
    </>
  )
}
