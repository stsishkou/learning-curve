import { m } from '@lc/i18n/messages'
import type { ReactNode } from 'react'

interface Props {
  /** The results to show, each a row; nothing is drawn without one */
  results: { key: string; row: ReactNode }[]
}

/**
 * What was achieved, kept apart from what waits for an answer: above Ждут ответа and never counted in it, so a finished
 * week or module reads as a result, not a duty.
 */
export function ResultsLine({ results }: Props) {
  if (!results.length) return null
  return (
    <section
      aria-label={m.results_label()}
      className="mb-3 grid grid-cols-[minmax(0,1fr)] gap-1.5 rounded-xl bg-[color-mix(in_srgb,var(--done)_8%,var(--surface))] px-3.5 py-2"
    >
      {results.map(({ key, row }) => (
        <div key={key}>{row}</div>
      ))}
    </section>
  )
}
