import { m } from '@lc/i18n/messages'
import type { CalendarProvider, Plan, PlanChange } from '@lc/plan-domain'
import { Button, PAGE_TITLE, PAGE_WIDTH, PageHeading } from '@lc/ui'
import { useId, useState, type ReactNode } from 'react'

import { ConnectionRows, type CalendarSyncStatus } from '../../../features/calendar-sync'
import { SettingsForm } from '../../../features/plan-settings'
import { useReminders } from '../../../features/reminders'
import { useNow } from '../../../shared/lib'
import { BackupPanel, type BackupSource } from './BackupPanel'
import { WeeksAtAFraction } from './WeeksAtAFraction'

interface Props {
  plan: Plan
  /** Present where the plan can be changed: stores the changes in order, rejecting with the reason */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /** What the host keeps in this browser: the language, the theme and its switches */
  browser: ReactNode
  /** Reminders with the app closed for this device, given the usual lead; absent where the host offers none */
  push?: ((lead: number) => ReactNode) | undefined
  /** The addresses given to others, from the module that writes the calendar files */
  share?: ReactNode
  /** The calendar connections of the plan; none where it cannot change */
  apps: CalendarSyncStatus[]
  onApp: (connection: string) => void
  onAdd: (provider: CalendarProvider) => void
  onReview: () => void
  /** Opens everything the plan meets other calendars with */
  onIntegrations: () => void
  onPlanFile: () => void
  /** Download and restore of the person's data; absent where the host offers neither */
  backup?: BackupSource | undefined
}

const NONE: never[] = []
const idle = () => false

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-2xl border border-line bg-surface p-4 md:p-5">
      <h3 id={id} className="text-[0.9375rem]/[1.3] font-semibold">
        {title}
      </h3>
      {hint && <p className="mt-0.5 mb-3 text-[0.78125rem] text-pretty text-muted">{hint}</p>}
      {children}
    </section>
  )
}

/** Everything that is set once and left alone, on one page behind the gear: the plan's limits, then what is around it. */
export function SettingsPage(props: Props) {
  const { plan, onApply, browser, push, share, apps, onApp, onAdd, onReview, onIntegrations, onPlanFile, backup } =
    props
  const formId = useId()
  const now = useNow()
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  // The switch and the lead alone: the planner shows the reminders themselves.
  const reminders = useReminders(NONE)
  // Its fields start from what is stored, so they start again when that changes, by this Save or elsewhere, and once
  // the browser has said what it remembers of the reminders.
  const stored = JSON.stringify([
    plan.meta.weeklyBudgetHours,
    plan.meta.dayLimit,
    plan.meta.studyTime,
    plan.meta.away,
    reminders.supported,
  ])
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] gap-4 px-3 pt-3.5 pb-10 md:px-5 md:pt-5 md:pb-12 ${PAGE_WIDTH}`}>
      <h1 className="sr-only">{m.settings()}</h1>
      <PageHeading title={<h2 className={PAGE_TITLE}>{m.settings()}</h2>} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        <Section title={m.settings_plan()} hint={onApply ? m.settings_hint() : m.settings_read_only()}>
          <SettingsForm
            key={stored}
            id={formId}
            plan={plan}
            now={now ?? undefined}
            onApply={onApply}
            reminder={reminders.supported ? reminders : undefined}
            onBusy={(next) => {
              setBusy(next)
              if (next) setSaved(false)
            }}
            onSaved={() => setSaved(true)}
          />
          {reminders.blocked && <p className="mt-3 text-[0.8125rem] text-today-ink">{m.reminders_blocked()}</p>}
          {push && <div className="mt-4 border-t border-line-soft pt-4">{push(reminders.lead)}</div>}
          {(onApply !== undefined || reminders.supported) && (
            <div className="mt-4 flex items-center gap-3">
              <Button primary type="submit" form={formId} disabled={busy}>
                {m.save()}
              </Button>
              <span role="status" className="text-[0.8125rem] text-done-ink">
                {saved && !busy ? m.settings_saved() : ''}
              </span>
            </div>
          )}
        </Section>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Section title={m.week_cap_settings()} hint={m.week_cap_settings_hint()}>
            <WeeksAtAFraction plan={plan} now={now} onApply={onApply} />
          </Section>
          <Section title={m.settings_browser()} hint={m.settings_browser_hint()}>
            {browser}
          </Section>
          <Section title={m.integrations_title()} hint={m.integrations_hint()}>
            <ConnectionRows apps={apps} working={idle} onApp={onApp} onAdd={onAdd} onReview={onReview} />
            <Button className="mt-3" onClick={onIntegrations}>
              {m.settings_integrations_more()}
            </Button>
          </Section>
          {share && (
            <Section title={m.share_calendar()} hint={m.share_hint()}>
              {share}
            </Section>
          )}
          {backup && (
            <Section title={m.backup_title()} hint={m.backup_hint()}>
              <BackupPanel source={backup} canRestore={onApply !== undefined} />
            </Section>
          )}
          <Section title={m.open_plan_file()} hint={m.settings_file_hint()}>
            <Button onClick={onPlanFile}>{m.settings_file_open()}</Button>
          </Section>
        </div>
      </div>
    </div>
  )
}
