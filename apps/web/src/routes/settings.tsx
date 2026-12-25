import { ShareAddresses } from '@lc/calendar-export'
import { m } from '@lc/i18n/messages'
import { SettingsPage } from '@lc/planner'
import { createFileRoute, useBlocker, useRouter } from '@tanstack/react-router'
import { useState } from 'react'

import { getCalendarStatuses } from '#/server/calendars'
import { getPlanView, savePlanChanges } from '#/server/plan'
import { BACKUP } from '#/shell/backup-source'
import { BrowserChoices, BrowserSwitches } from '#/shell/BrowserSettings'
import { PushReminders } from '#/shell/PushReminders'
import { SHARES } from '#/shell/share-source'

const pushReminders = (lead: number) => <PushReminders lead={lead} />

/** The settings at `/settings`, behind the gear on every page: the plan's, this browser's and the calendars around it. */
export const Route = createFileRoute('/settings')({
  loader: async () => {
    const [view, calendars] = await Promise.all([getPlanView(), getCalendarStatuses()])
    return { view, calendars }
  },
  head: () => ({ meta: [{ title: m.settings() }] }),
  component: SettingsRoute,
})

function SettingsRoute() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { view, calendars } = Route.useLoaderData()
  const { plan, access } = view
  const owner = access === 'owner'
  const [dirty, setDirty] = useState(false)
  // Unsaved fields are dropped by a move to another section of the app; the browser's own ask covers a reload.
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => dirty && current.routeId !== next.routeId,
    enableBeforeUnload: false,
    withResolver: true,
  })
  return (
    <SettingsPage
      onDirty={setDirty}
      leaving={blocker.status === 'blocked' ? { onStay: blocker.reset, onLeave: blocker.proceed } : undefined}
      plan={plan}
      onApply={
        owner
          ? async (changes) => {
              await savePlanChanges({ data: changes })
              await router.invalidate()
            }
          : undefined
      }
      browser={
        <div className="grid gap-2.5 text-[0.84375rem]">
          <BrowserChoices />
          <BrowserSwitches />
        </div>
      }
      push={owner ? pushReminders : undefined}
      share={owner && <ShareAddresses plan={plan} source={SHARES} />}
      apps={calendars.filter((status) => status.writable)}
      onApp={(link) => void navigate({ to: '/', search: { link } })}
      onAdd={(provider) => window.location.assign(`/api/${provider}/connect`)}
      onReview={() => void navigate({ to: '/', search: { open: 'integrations' } })}
      onIntegrations={() => void navigate({ to: '/', search: { open: 'integrations' } })}
      onPlanFile={() => void navigate({ to: '/', search: { open: 'planFile' } })}
      onIntoHours={() => void navigate({ to: '/', search: { intoHours: true } })}
      backup={BACKUP}
    />
  )
}
