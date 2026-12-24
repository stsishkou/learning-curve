import { m } from '@lc/i18n/messages'
import { FocusPage, parseFocusSearch } from '@lc/planner'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { getBusy, getBusyFeed } from '#/server/busy'
import { getOtherCalendars } from '#/server/calendars'
import { getFocus } from '#/server/focus'
import { getNotes } from '#/server/notes'
import { getPlanView, savePlanChange, travelPlanHistory } from '#/server/plan'
import { focusSource } from '#/shell/focus-source'
import { notesSource } from '#/shell/notes-source'

/**
 * The focus page of the planner module at `/focus`: one session and a stopwatch that logs the time it took. The
 * stopwatch is the server's, the same on every screen, where the caller may command it.
 */
export const Route = createFileRoute('/focus')({
  validateSearch: parseFocusSearch,
  loader: async () => {
    const [view, feed, focus, notes] = await Promise.all([getPlanView(), getBusyFeed(), getFocus(), getNotes()])
    return { view, feed, focus, notes }
  },
  head: () => ({ meta: [{ title: m.nav_today() }] }),
  component: FocusRoute,
})

function FocusRoute() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { view, feed, focus, notes } = Route.useLoaderData()
  // One source for the life of the page: its stream outlives every re-read of the plan.
  const [source] = useState(() => focusSource(focus, () => void router.invalidate()))
  const { plan, access } = view
  const { session, expanded, start, reopen } = Route.useSearch()
  return (
    <FocusPage
      plan={plan}
      canEdit={access === 'owner'}
      focus={source}
      session={session}
      onPick={(next) =>
        void navigate({ search: (prev) => ({ ...prev, session: next }), replace: true, resetScroll: false })
      }
      onChange={async (change) => {
        await savePlanChange({ data: change })
        await router.invalidate()
      }}
      history={view.history}
      onTravel={async (cursor) => {
        const took = await travelPlanHistory({ data: { cursor, over: view.revision } })
        await router.invalidate()
        if (took === 'stale') throw new Error(m.history_stale())
      }}
      busy={{ host: feed.host, load: async (from, to) => [...(await getBusy({ data: { from, to } }))] }}
      // The owner's own calendars: where the plan is read-only, nobody else sees them.
      others={
        access === 'owner'
          ? {
              load: async (from, to) => {
                const found = await getOtherCalendars({ data: { from, to } })
                return { calendars: [...found.calendars], events: [...found.events] }
              },
            }
          : undefined
      }
      startNow={start === true}
      reopenNow={reopen === true}
      onStartHandled={() =>
        void navigate({
          search: (prev) => ({ ...prev, start: undefined, reopen: undefined }),
          replace: true,
          resetScroll: false,
        })
      }
      onStartAgain={() => void navigate({ to: '/', search: { startAgain: true } })}
      onReturn={(weeks) =>
        void navigate({ to: '/', search: { returnWeeks: weeks.map(({ share }) => share).join(',') } })
      }
      onCatchUp={() => void navigate({ to: '/', search: { open: 'catchUp' } })}
      notes={notesSource(notes, () => router.invalidate())}
      expanded={expanded === true}
      onExpandedChange={(next) =>
        void navigate({ search: (prev) => ({ ...prev, expanded: next || undefined }), resetScroll: false })
      }
    />
  )
}
