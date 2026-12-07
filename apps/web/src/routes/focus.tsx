import { m } from '@lc/i18n/messages'
import { FocusPage, parseFocusSearch } from '@lc/planner'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { getBusy, getBusyFeed } from '#/server/busy'
import { getFocus } from '#/server/focus'
import { getPlanView, savePlanChange } from '#/server/plan'
import { focusSource } from '#/shell/focus-source'

/**
 * The focus page of the planner module at `/focus`: one session and a stopwatch that logs the time it took. The
 * stopwatch is the server's, the same on every screen, where the caller may command it.
 */
export const Route = createFileRoute('/focus')({
  validateSearch: parseFocusSearch,
  loader: async () => {
    const [view, feed, focus] = await Promise.all([getPlanView(), getBusyFeed(), getFocus()])
    return { view, feed, focus }
  },
  head: () => ({ meta: [{ title: m.focus() }] }),
  component: FocusRoute,
})

function FocusRoute() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { view, feed, focus } = Route.useLoaderData()
  // One source for the life of the page: its stream outlives every re-read of the plan.
  const [source] = useState(() => focusSource(focus, () => void router.invalidate()))
  const { plan, access } = view
  const { session, expanded, start } = Route.useSearch()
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
      busy={{ host: feed.host, load: async (from, to) => [...(await getBusy({ data: { from, to } }))] }}
      startNow={start === true}
      onStartHandled={() =>
        void navigate({ search: (prev) => ({ ...prev, start: undefined }), replace: true, resetScroll: false })
      }
      expanded={expanded === true}
      onExpandedChange={(next) =>
        void navigate({ search: (prev) => ({ ...prev, expanded: next || undefined }), resetScroll: false })
      }
    />
  )
}
