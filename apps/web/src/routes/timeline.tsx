import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { leverOfHandOver } from '@lc/plan-domain/insights'
import type { RebalanceRequest } from '@lc/plan-domain/rebalance'
import { parseTimelineSearch, TimelinePage } from '@lc/planner'
import { createFileRoute, useBlocker, useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { getBusy, getBusyFeed } from '#/server/busy'
import { getOtherCalendars } from '#/server/calendars'
import { readCourse } from '#/server/intake'
import { getPlanView, previewPlanHistory, savePlanChanges, travelPlanHistory } from '#/server/plan'
import { rebalancePlan } from '#/server/reschedule'
import { exploreWhatIf, keepWhatIf } from '#/server/what-if'

/** The timeline page of the planner module at `/timeline`: every course on its lane, changed as a draft. */
export const Route = createFileRoute('/timeline')({
  validateSearch: parseTimelineSearch,
  loader: async () => {
    const [view, feed] = await Promise.all([getPlanView(), getBusyFeed()])
    return { view, feed }
  },
  head: () => ({ meta: [{ title: m.nav_courses() }] }),
  component: TimelineRoute,
})

// Outside the component: the page works its draft out again whenever this changes.
const planAt = async (point: number): Promise<Plan> => {
  const { preview } = await previewPlanHistory({ data: point })
  return preview.after
}

const rebalance = async (plan: Plan, request: RebalanceRequest, options = false) =>
  rebalancePlan({ data: { plan, request, options } })

function TimelineRoute() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { view, feed } = Route.useLoaderData()
  const { expanded, whatIf, whatIfAgainst } = Route.useSearch()
  const [dirty, setDirty] = useState(false)
  // The page asks itself before the browser leaves it; this holds a move to another section of the app, not a change
  // of this page's own state such as Expand.
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => dirty && current.routeId !== next.routeId,
    enableBeforeUnload: false,
    withResolver: true,
  })
  return (
    <TimelinePage
      view={view}
      busy={{ host: feed.host, load: async (from, to) => [...(await getBusy({ data: { from, to } }))] }}
      // The owner's own calendars: where the plan is read-only, nobody else sees them.
      others={
        view.access === 'owner'
          ? {
              load: async (from, to) => {
                const found = await getOtherCalendars({ data: { from, to } })
                return { calendars: [...found.calendars], events: [...found.events] }
              },
            }
          : undefined
      }
      intake={view.access === 'owner' ? (url) => readCourse({ data: url }) : undefined}
      onChangeAll={async (changes) => {
        await savePlanChanges({ data: changes })
        await router.invalidate()
      }}
      onTravel={async (cursor) => {
        await travelPlanHistory({ data: { cursor } })
        await router.invalidate()
      }}
      planAt={planAt}
      whatIf={
        view.access === 'owner'
          ? {
              explore: async (levers) => await exploreWhatIf({ data: { levers } }),
              keep: async (levers, name, over) => {
                const kept = await keepWhatIf({ data: { levers, name, over } })
                if (kept === 'stale') throw new Error(m.whatif_stale())
                await router.invalidate()
              },
            }
          : undefined
      }
      whatIfHandOver={whatIf === undefined ? undefined : (leverOfHandOver(whatIf) ?? undefined)}
      whatIfAgainst={whatIfAgainst === undefined ? undefined : (leverOfHandOver(whatIfAgainst) ?? undefined)}
      onWhatIfHandOverTaken={() =>
        void navigate({ search: (prev) => ({ ...prev, whatIf: undefined, whatIfAgainst: undefined }), replace: true })
      }
      rebalance={rebalance}
      onOpenNotes={() => void navigate({ to: '/', search: { open: 'notes' } })}
      onDraftChange={setDirty}
      expanded={expanded === true}
      onExpandedChange={(next) => void navigate({ search: { expanded: next || undefined }, resetScroll: false })}
      leaving={blocker.status === 'blocked' ? { onStay: blocker.reset, onLeave: blocker.proceed } : undefined}
    />
  )
}
