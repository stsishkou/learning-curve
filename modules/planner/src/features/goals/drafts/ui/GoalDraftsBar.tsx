import { m } from '@lc/i18n/messages'
import type { Plan, PlanEvent } from '@lc/plan-domain'
import { ClipboardList } from '@lc/ui'

interface Props {
  plan: Plan
  drafts: PlanEvent[]
  onReview: () => void
}

/** Says how many sessions hold a goal an agent drafted, and opens them to answer. */
export function GoalDraftsBar({ plan, drafts, onReview }: Props) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[13.5px]">
      <ClipboardList size={15} aria-hidden className="flex-none text-muted" />
      <span role="status" className="min-w-0 flex-1">
        {draftsText(plan, drafts)}
      </span>
      <button type="button" className="font-semibold text-focus hover:underline max-md:hit-44" onClick={onReview}>
        {m.goal_drafts_review()}
      </button>
    </div>
  )
}

/** The bar's words: the course is named when every draft is in one. */
export function draftsText(plan: Plan, drafts: PlanEvent[]): string {
  const calendars = new Set(drafts.map((e) => e.calendar))
  const [only] = calendars
  const name = calendars.size === 1 ? plan.calendars.find((c) => c.id === only)?.name : undefined
  return name ? m.goal_drafts_bar_course({ count: drafts.length, name }) : m.goal_drafts_bar({ count: drafts.length })
}
