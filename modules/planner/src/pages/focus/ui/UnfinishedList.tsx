import { m } from '@lc/i18n/messages'
import { groupBar, type Plan, type SessionGroup } from '@lc/plan-domain'
import { calendarColor, Dot } from '@lc/ui'

import { SittingBar, sittingLabel } from '../../../shared/ui'

interface Props {
  /** Gives the calendars' colors */
  plan: Plan
  /** The sessions started and not finished that have nothing booked */
  groups: SessionGroup[]
  /** Continue now is not offered for the moment */
  disabled: boolean
  /** Starts a sitting of `group` now */
  onContinue: (group: SessionGroup) => void
}

/** The sessions left open, under the queue: each can be taken up again now. */
export function UnfinishedList({ plan, groups, disabled, onContinue }: Props) {
  if (!groups.length) return null
  const colorOf = (id: string) => plan.calendars.find((c) => c.id === id)?.color
  return (
    <>
      <h2 id="focus-unfinished" className="mt-5 text-[0.75rem] font-semibold tracking-wide text-muted uppercase">
        {m.unfinished_row()}
      </h2>
      <ul aria-labelledby="focus-unfinished" className="mt-2 grid gap-1">
        {groups.map((group) => (
          <li key={group.key} className="grid gap-1 px-2 py-1.5" style={calendarColor(colorOf(group.calendar))}>
            <b className="flex items-baseline gap-2 text-[0.84375rem]/[1.35] font-semibold">
              <Dot className="size-2 flex-none -translate-y-px" />
              <span className="min-w-0">{group.title}</span>
            </b>
            <div className="grid gap-1 pl-4">
              <SittingBar bar={groupBar(group)} size="bar" label={sittingLabel(group)} />
              <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-[0.78125rem] tabular-nums">
                <span className="text-muted">{sittingLabel(group)}</span>
                <button
                  type="button"
                  className="hit font-semibold text-focus hover:underline disabled:opacity-40"
                  disabled={disabled}
                  onClick={() => onContinue(group)}
                >
                  {m.sitting_continue_now()}
                </button>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
