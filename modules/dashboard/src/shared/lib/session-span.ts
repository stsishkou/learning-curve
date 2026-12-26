import type { DaySpan } from '@lc/plan-domain/insights'

/** The sessions behind a number: those of a span, of one course or all, only the done ones where the number counts them */
export interface SessionSpan extends DaySpan {
  /** What the span is called: `Декабрь 2026`, `21 дек – 27 дек` */
  title: string
  calendar?: string | undefined
  doneOnly?: boolean | undefined
}
