import { m } from '@lc/i18n/messages'
import type { Occurrence, Plan, PlanChange, PlanEvent } from '@lc/plan-domain'
import { Hint, Segmented } from '@lc/ui'
import { useState, type ReactNode } from 'react'

import { RoutinesList } from '../../../features/manage-calendars'
import { BudgetPanel } from '../../../widgets/budget-panel'
import { CourseProgress } from '../../../widgets/course-progress'
import { GoalLadder } from '../../../widgets/goal-ladder'
import { MiniMonth } from '../../../widgets/mini-month'
import { PlanMap } from '../../../widgets/plan-map'

type Tab = 'week' | 'courses' | 'map' | 'dates'

const HELP: Record<Tab, { title: () => string; text: () => string }> = {
  week: { title: m.help_budget_title, text: m.help_budget },
  courses: { title: m.help_courses_title, text: m.help_courses },
  map: { title: m.help_map_title, text: m.help_map },
  dates: { title: m.help_dates_title, text: m.help_dates },
}

interface Props {
  plan: Plan
  weekItems: Occurrence[]
  hidden: ReadonlySet<string>
  now: number | null
  weekStart: number
  /** The days the calendar shows now */
  shown: { start: number; days: number }
  onSelect: (e: PlanEvent) => void
  onPickWeek: (monday: number) => void
  onPickDay: (day: number) => void
  onReview: () => void
  /** Present where the plan can be changed and the week is not over: opens Reschedule for it */
  onReschedule?: (() => void) | undefined
  /** Present where the plan can be changed: lowers the week */
  onCapacity?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /** Present where the plan can be changed: marks a routine's occurrence done */
  onRoutine?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /** What the Week tab shows right under the week's hours */
  children?: ReactNode
}

/**
 * One card, four looks at the plan: this week's budget, progress per course, the map of all weeks, and a month
 * to jump to a date with.
 */
export function InsightTabs({
  plan,
  weekItems,
  hidden,
  now,
  weekStart,
  shown,
  onSelect,
  onPickWeek,
  onPickDay,
  onReview,
  onReschedule,
  onCapacity,
  onRoutine,
  children,
}: Props) {
  const [tab, setTab] = useState<Tab>('week')
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 lg:flex lg:h-full lg:flex-col">
      <div className="mb-3.5 grid justify-items-end gap-2 text-[0.8125rem] *:first:w-full">
        <Segmented
          label={m.insights()}
          fill
          value={tab}
          options={[
            { value: 'week', label: m.tab_week() },
            { value: 'courses', label: m.tab_courses() },
            { value: 'map', label: m.tab_map() },
            { value: 'dates', label: m.tab_dates() },
          ]}
          onChange={setTab}
        />
        <Hint title={HELP[tab].title()} text={HELP[tab].text()} />
      </div>
      {/* On a wide screen the card is as tall as its column: a long course list scrolls inside it. */}
      <div className="lc-scroll-fade lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-3">
        {tab === 'week' && (
          <BudgetPanel
            plan={plan}
            weekItems={weekItems}
            week={weekStart}
            lead={children}
            onReschedule={onReschedule}
            onCapacity={onCapacity}
            routines={<RoutinesList plan={plan} week={weekStart} onChange={onRoutine} />}
            now={now}
          >
            <GoalLadder plan={plan} weekStart={weekStart} onReview={onReview} />
          </BudgetPanel>
        )}
        {tab === 'courses' && <CourseProgress plan={plan} onSelect={onSelect} />}
        {tab === 'map' && (
          <PlanMap plan={plan} hidden={hidden} now={now} weekStart={weekStart} onPickWeek={onPickWeek} />
        )}
        {tab === 'dates' && (
          <MiniMonth
            // Back to the month on screen whenever the calendar moves.
            key={shown.start}
            plan={plan}
            hidden={hidden}
            now={now}
            shown={shown}
            onPickDay={onPickDay}
            onPickWeek={onPickWeek}
          />
        )}
      </div>
    </section>
  )
}
