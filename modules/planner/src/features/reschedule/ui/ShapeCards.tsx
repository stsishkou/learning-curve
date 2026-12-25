import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import type { RebalanceRepair, RebalanceReport, RepairOffer } from '@lc/plan-domain/rebalance'

/** What each named answer is called */
export const SHAPES: Record<RebalanceRepair, () => string> = {
  slide: () => m.reschedule_how_slide(),
  soonest: () => m.shape_soonest(),
  'fewest-moves': () => m.shape_fewest_moves(),
}

interface Props {
  /** The report of the answer asked for: the first card, chosen by default */
  asked: RebalanceReport
  /** What the first card is called; null: as asked, at a rhythm the person named */
  evenly: string | null
  /** The named answers beside it, each different from it and from the others */
  offers: RepairOffer[]
  value: RebalanceRepair | 'search'
  working: boolean
  onChange: (value: RebalanceRepair | 'search') => void
}

/** The answers to choose from, by the same few numbers; nothing while there is one answer. */
export function ShapeCards({ asked, evenly, offers, value, working, onChange }: Props) {
  if (!offers.length) return null
  const cards = [
    { kind: 'search' as const, name: evenly ?? m.shape_asked(), report: asked },
    ...offers.map(({ kind, report }) => ({ kind, name: SHAPES[kind](), report })),
  ]
  return (
    <div
      role="group"
      aria-label={m.shape_title()}
      aria-busy={working}
      className={`grid gap-2 md:auto-cols-fr md:grid-flow-col ${working ? 'opacity-60' : ''}`}
      data-shapes
    >
      {cards.map(({ kind, name, report }) => (
        <button
          key={kind}
          type="button"
          aria-pressed={kind === value}
          className="grid content-start gap-0.5 rounded-xl border border-line-soft px-3 py-2 text-left text-[0.8125rem] text-muted hover:border-line aria-pressed:border-focus aria-pressed:bg-surface-2"
          onClick={() => onChange(kind)}
        >
          <span className="text-[0.84375rem] font-medium text-ink">{name}</span>
          {report.finish && (
            <span>{m.reschedule_option_ends({ day: fmtDay(parseLocal(`${report.finish}T00:00`)) })}</span>
          )}
          <span>{m.shape_day({ hours: fmtHours(report.peakDay) })}</span>
          <span>{m.reschedule_moves({ count: report.moved })}</span>
          {report.late > 0 && <span className="text-today-ink">{m.reschedule_late({ count: report.late })}</span>}
          {report.unplaced > 0 && (
            <span className="text-today-ink">{m.reschedule_unplaced({ count: report.unplaced })}</span>
          )}
        </button>
      ))}
    </div>
  )
}
