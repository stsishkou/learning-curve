import { ExportDialog, ShareDialog } from '@lc/calendar-export'
import { m } from '@lc/i18n/messages'
import { locales, setLocale } from '@lc/i18n/runtime'
import type { Plan } from '@lc/plan-domain'
import type { RebalanceRequest } from '@lc/plan-domain/rebalance'
import { PlannerPage, parsePlannerSearch, type PlannerCommand, type PlannerSlots } from '@lc/planner'
import { createFileRoute, useRouter } from '@tanstack/react-router'

import { getBusy, getBusyFeed, saveBusyFeed } from '#/server/busy'
import {
  acceptCalendarProposals,
  disconnectCalendarFn,
  getCalendarStatuses,
  getOtherCalendars,
  rejectCalendarProposals,
  saveCalendarChoicesFn,
  saveCalendarClientFn,
  syncCalendarNow,
} from '#/server/calendars'
import { getConflicts, keepConflict } from '#/server/conflicts'
import { readCourse } from '#/server/intake'
import { getPlanFile, getPlanFiles, removeSavedPlan, renameSavedPlan, savePlanFile } from '#/server/library'
import { getNotes } from '#/server/notes'
import {
  foldPlanHistory,
  forgetPlanRoad,
  getPlanView,
  namePlanHistoryStep,
  previewPlanHistory,
  putBackPlanHistory,
  savePlanChange,
  savePlanChanges,
  savePlanChangesOver,
  tidyPlanHistory,
  travelPlanHistory,
} from '#/server/plan'
import { rebalancePlan } from '#/server/reschedule'
import { NextUp } from '#/shell/NextUp'
import { notesSource } from '#/shell/notes-source'
import { SHARES } from '#/shell/share-source'
import { STAND_URL } from '#/shell/ShellBar'
import { setTheme } from '#/shell/theme'

/** The planner module rendered at `/`; the route only wires it to the URL, the server functions and the other modules. */
export const Route = createFileRoute('/')({
  validateSearch: parsePlannerSearch,
  loader: async () => {
    const [view, feed, calendars, notes] = await Promise.all([
      getPlanView(),
      getBusyFeed(),
      getCalendarStatuses(),
      getNotes(),
    ])
    return { view, feed, calendars, notes }
  },
  component: PlannerRoute,
})

/** What the shell owns and offers in the planner's command palette: the theme and the language. */
const shellCommands = (open: (to: '/dashboard' | '/focus' | '/timeline' | '/settings') => void): PlannerCommand[] => [
  { id: 'focus', group: m.nav(), label: m.nav_today(), run: () => open('/focus') },
  { id: 'timeline', group: m.nav(), label: m.nav_courses(), run: () => open('/timeline') },
  { id: 'dashboard', group: m.nav(), label: m.dashboard(), run: () => open('/dashboard') },
  { id: 'settings-page', group: m.nav(), label: m.settings_all(), run: () => open('/settings') },
  ...(STAND_URL
    ? [{ id: 'stand', group: m.nav(), label: m.nav_components(), run: () => void window.open(STAND_URL, '_blank') }]
    : []),
  { id: 'theme-system', group: m.theme(), label: m.theme_system(), run: () => setTheme('system') },
  { id: 'theme-light', group: m.theme(), label: m.theme_light(), run: () => setTheme('light') },
  { id: 'theme-dark', group: m.theme(), label: m.theme_dark(), run: () => setTheme('dark') },
  ...locales.map((locale) => ({
    id: `language-${locale}`,
    group: m.language(),
    label: locale.toUpperCase(),
    run: () => void setLocale(locale),
  })),
]

// Outside the component, so the dialog does not ask again each time the route renders.
const renderShare: NonNullable<PlannerSlots['renderShare']> = (dialog) => <ShareDialog {...dialog} source={SHARES} />

const rebalance = async (plan: Plan, request: RebalanceRequest, options = false) =>
  rebalancePlan({ data: { plan, request, options } })

function PlannerRoute() {
  const navigate = Route.useNavigate()
  const router = useRouter()
  const { view, feed, calendars, notes } = Route.useLoaderData()
  // A round that took edits made in the app into the plan changed it: the page reads it again.
  const readAgain = async <T extends { connection: string; takenAt: number | null }>(next: T) => {
    const before = calendars.find((status) => status.connection === next.connection)
    if (next.takenAt !== before?.takenAt) await router.invalidate()
    return next
  }
  return (
    <PlannerPage
      plan={{
        view,
        change: async (change) => {
          await savePlanChange({ data: change })
          await router.invalidate()
        },
        changeAll: async (changes) => {
          await savePlanChanges({ data: [...changes] })
          await router.invalidate()
        },
        // Read again either way: a stale answer means the plan on the page is not the one stored.
        changeOver: async (changes, over) => {
          const answer = await savePlanChangesOver({ data: { changes: [...changes], over } })
          await router.invalidate()
          return answer
        },
        // A history call refused reads the plan again too: the window then shows the history as it is.
        travel: async (cursor, over) => {
          try {
            return await travelPlanHistory({ data: { cursor, over } })
          } finally {
            await router.invalidate()
          }
        },
        previewTravel: (cursor) => previewPlanHistory({ data: cursor }),
        tidyHistory: async (recipes, over) => {
          try {
            return await tidyPlanHistory({ data: { recipes: [...recipes], over } })
          } finally {
            await router.invalidate()
          }
        },
        putBackHistory: async () => {
          try {
            await putBackPlanHistory()
          } finally {
            await router.invalidate()
          }
        },
        nameStep: async (index, name, over) => {
          try {
            return await namePlanHistoryStep({ data: { index, name, over } })
          } finally {
            await router.invalidate()
          }
        },
        foldHistory: async (cursor, over) => {
          try {
            return await foldPlanHistory({ data: { cursor, over } })
          } finally {
            await router.invalidate()
          }
        },
        forgetRoad: async (id) => {
          try {
            await forgetPlanRoad({ data: id })
          } finally {
            await router.invalidate()
          }
        },
      }}
      url={{
        search: Route.useSearch(),
        // The same page with another week, view or open event: the router would otherwise scroll it back to the top.
        onSearchChange: (patch, hint) =>
          void navigate({
            search: (prev) => ({ ...prev, ...patch }),
            resetScroll: false,
            // Another view or period fades in, or slides the way it goes; opening an event must not, or the grid
            // would blink under its card. A period turned under a drag changes in place: a transition freezes the
            // page while the pointer is down.
            viewTransition: hint?.live
              ? false
              : hint
                ? { types: ['lc-slide', `lc-${hint.slide}`, `lc-axis-${hint.axis}`] }
                : 'view' in patch || 'week' in patch || 'day' in patch,
          }),
      }}
      abilities={{
        library:
          view.access === 'owner'
            ? {
                list: async () => [...(await getPlanFiles())],
                read: (id, version) => getPlanFile({ data: { id, version } }),
                save: (file) => savePlanFile({ data: file }),
                rename: async (id, name) => void (await renameSavedPlan({ data: { id, name } })),
                remove: async (id, version) => void (await removeSavedPlan({ data: { id, version } })),
              }
            : undefined,
        rebalance,
        intake: view.access === 'owner' ? (url) => readCourse({ data: url }) : undefined,
        busy: {
          host: feed.host,
          load: async (from, to) => [...(await getBusy({ data: { from, to } }))],
          save: feed.canSet
            ? async (url) => {
                await saveBusyFeed({ data: url })
                await router.invalidate()
              }
            : undefined,
        },
        // The owner's own calendars: where the plan is read-only, nobody else sees them.
        others:
          view.access === 'owner'
            ? {
                load: async (from, to) => {
                  const found = await getOtherCalendars({ data: { from, to } })
                  return { calendars: [...found.calendars], events: [...found.events] }
                },
              }
            : undefined,
        // The sessions a meeting of those calendars sits on, offered a new place; moved only when the person accepts.
        conflicts:
          view.access === 'owner'
            ? {
                load: () => getConflicts(),
                keep: (key) => keepConflict({ data: key }),
              }
            : undefined,
        sync: calendars
          .filter((status) => status.writable)
          .map((status) => {
            const { provider, connection } = status
            return {
              status,
              connectUrl: `/api/${provider}/connect?connection=${connection}`,
              addUrl: `/api/${provider}/connect`,
              callbackPath: `/api/${provider}/callback`,
              // The dialog goes on to the app's sign-in right after, which reloads the page.
              saveClient: async (id, secret) => {
                await saveCalendarClientFn({ data: { provider, id, secret } })
              },
              sync: async () => readAgain(await syncCalendarNow({ data: connection })),
              accept: async (ids) => readAgain(await acceptCalendarProposals({ data: { connection, ids } })),
              reject: async (ids) => readAgain(await rejectCalendarProposals({ data: { connection, ids } })),
              saveChoices: async (choices) => {
                const next = await saveCalendarChoicesFn({ data: { connection, ...choices } })
                await router.invalidate()
                return next
              },
              disconnect: async () => {
                await disconnectCalendarFn({ data: connection })
                await router.invalidate()
              },
            }
          }),
        whatIf: (lever, against) =>
          void router.navigate({ to: '/timeline', search: { whatIf: lever, whatIfAgainst: against } }),
        focus: (session, ask) =>
          void router.navigate({
            to: '/focus',
            search: { session, start: ask === true || undefined, reopen: ask === 'reopen' || undefined },
          }),
        notes: notesSource(notes, () => router.invalidate()),
      }}
      slots={{
        renderExport: (dialog) => <ExportDialog {...dialog} />,
        renderShare: view.access === 'owner' ? renderShare : undefined,
        next: <NextUp />,
        commands: shellCommands((to) => void router.navigate({ to })),
      }}
    />
  )
}
