import { DashboardPage, parseDashboardSearch } from '@lc/dashboard'
import { mondayOf, parseLocal, ymd } from '@lc/plan-domain'
import { createFileRoute, useRouter } from '@tanstack/react-router'

import { getPlanView, savePlanChanges } from '#/server/plan'

/** The dashboard module rendered at `/dashboard`: the same plan as the planner; only the streak's pause is written here. */
export const Route = createFileRoute('/dashboard')({
  validateSearch: parseDashboardSearch,
  loader: () => getPlanView(),
  component: DashboardRoute,
})

function DashboardRoute() {
  const navigate = Route.useNavigate()
  const router = useRouter()
  const { plan, access } = Route.useLoaderData()
  return (
    <DashboardPage
      plan={plan}
      onApply={
        access === 'owner'
          ? async (changes) => {
              await savePlanChanges({ data: changes })
              await router.invalidate()
            }
          : undefined
      }
      expanded={Route.useSearch().expanded === true}
      onExpandedChange={(next) => void navigate({ search: { expanded: next || undefined }, resetScroll: false })}
      onFillTimes={() => void navigate({ to: '/', search: { fill: true } })}
      onCatchUp={() => void navigate({ to: '/', search: { open: 'catchUp' } })}
      onCourses={(whatIf) => void navigate({ to: '/timeline', search: whatIf === null ? {} : { whatIf } })}
      onStudyTime={() => void navigate({ to: '/settings' })}
      onReview={(monday) => void navigate({ to: '/', search: { review: ymd(monday), week: ymd(monday) } })}
      // The planner opens on the week Reschedule starts in.
      onReschedule={({ from, calendar }) =>
        void navigate({
          to: '/',
          search: { reschedule: from, calendar, week: ymd(mondayOf(parseLocal(`${from}T00:00`))) },
        })
      }
    />
  )
}
