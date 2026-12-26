import { DashboardPage, parseDashboardSearch, type CardName } from '@lc/dashboard'
import { mondayOf, parseLocal, ymd } from '@lc/plan-domain'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useCallback, useRef } from 'react'

import { getKnowledge } from '#/server/notes'
import { getPlanView, savePlanChanges } from '#/server/plan'

/** The dashboard module rendered at `/dashboard`: the same plan as the planner; only a few offers write here (the streak's pause, a recall). */
export const Route = createFileRoute('/dashboard')({
  validateSearch: parseDashboardSearch,
  loader: async () => ({ ...(await getPlanView()), knowledge: await getKnowledge() }),
  component: DashboardRoute,
})

function DashboardRoute() {
  const navigate = Route.useNavigate()
  const router = useRouter()
  const { plan, access, knowledge } = Route.useLoaderData()
  const { expanded, card } = Route.useSearch()
  // Whether the open card has an entry of its own in the history, which closing it then goes back over.
  const pushed = useRef(false)
  const onCardChange = useCallback(
    (next: CardName | null) => {
      if (next === null && pushed.current) {
        pushed.current = false
        router.history.back()
        return
      }
      pushed.current = next !== null
      void navigate({
        search: (prev) => ({ ...prev, card: next ?? undefined }),
        replace: next === null,
        resetScroll: false,
      })
    },
    [navigate, router],
  )
  return (
    <DashboardPage
      plan={plan}
      knowledge={knowledge}
      onOpenSession={({ uid, start }) =>
        void navigate({ to: '/', search: { event: uid, week: ymd(mondayOf(parseLocal(start))) } })
      }
      onApply={
        access === 'owner'
          ? async (changes) => {
              await savePlanChanges({ data: changes })
              await router.invalidate()
            }
          : undefined
      }
      expanded={expanded === true}
      onExpandedChange={(next) =>
        void navigate({ search: (prev) => ({ ...prev, expanded: next || undefined }), resetScroll: false })
      }
      card={card}
      onCardChange={onCardChange}
      onFillTimes={() => void navigate({ to: '/', search: { fill: true } })}
      logUrl="/api/plan-log.csv"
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
