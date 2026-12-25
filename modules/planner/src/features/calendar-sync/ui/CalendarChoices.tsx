import { m } from '@lc/i18n/messages'
import { modeOf, type AccountCalendar, type CalendarChoice, type SyncChoices } from '@lc/plan-domain/sync'
import { Button } from '@lc/ui'
import { useId, useState } from 'react'

import type { ChoicesDraft } from '../model/source'

interface Props {
  /** The plan's calendars, in the plan's order */
  calendars: readonly { readonly id: string; readonly name: string }[]
  /** What the connection receives now */
  choices: SyncChoices
  /** The app's name in a sentence, for what each direction means */
  app: string
  /** The connection's name in a sentence: the copies a save deletes are in its account */
  target: string
  /** Nothing was sent yet, so unticking deletes nothing and nothing is asked */
  first: boolean
  /** The save, or the round after it, runs */
  saving: boolean
  saveLabel: string
  /** The account's own calendars it can show, as last read; null before the first read */
  accountCalendars: readonly AccountCalendar[] | null
  /** Where the browser goes for the sign-in that may read the account's calendars; null when it reads already */
  readUrl: string | null
  onSave: (choices: ChoicesDraft) => void
}

const draftOf = (calendars: Props['calendars'], choices: SyncChoices): Record<string, CalendarChoice> =>
  Object.fromEntries(calendars.map((c) => [c.id, modeOf(choices, c.id) ?? 'off']))

const SELECT =
  'rounded-lg border border-line-soft bg-bg px-2 py-1 text-[0.8125rem] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus'

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id))

/**
 * The plan calendars one connection receives: a tick for each, Two-way or One-way, and whether new plan calendars are
 * sent too. A save that stops sending a calendar first names the copies it deletes from that account. Under them, the
 * account's own calendars it shows beside the plan, read-only, saved by the same Save; a change there deletes nothing,
 * so it asks nothing.
 */
export function CalendarChoices(props: Props) {
  const { calendars, choices, app, target, first, saving, saveLabel, accountCalendars, readUrl, onSave } = props
  const [draft, setDraft] = useState(() => draftOf(calendars, choices))
  const [sendNew, setSendNew] = useState(choices.sendNew)
  const [shown, setShown] = useState<readonly string[]>(() => (readUrl ? [] : choices.shown))
  const [asking, setAsking] = useState(false)
  const hintId = useId()
  const sent = draftOf(calendars, choices)
  const removed = first ? [] : calendars.filter((c) => sent[c.id] !== 'off' && draft[c.id] === 'off')
  const changed =
    !choices.saved ||
    sendNew !== choices.sendNew ||
    calendars.some((c) => sent[c.id] !== draft[c.id]) ||
    !sameSet(shown, readUrl ? [] : choices.shown)

  const choose = (id: string, choice: CalendarChoice) => {
    setDraft((prev) => ({ ...prev, [id]: choice }))
    setAsking(false)
  }
  const save = () => {
    setAsking(false)
    onSave({ calendars: { ...draft }, sendNew, shown: [...shown] })
  }
  const toggle = (id: string, on: boolean) => {
    setShown((prev) => (on ? [...prev.filter((s) => s !== id), id] : prev.filter((s) => s !== id)))
    setAsking(false)
  }

  return (
    <section className="mt-3.5" aria-describedby={hintId}>
      <h3 className="text-[0.75rem] font-semibold tracking-wide text-muted uppercase">{m.sync_to_app({ app })}</h3>
      <p className="mb-1.5 text-[0.78125rem] text-muted">{m.sync_to_app_hint()}</p>
      <ul className="grid gap-0.5">
        {calendars.map((calendar) => {
          const choice = draft[calendar.id] ?? 'off'
          return (
            <li key={calendar.id} className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 hover:bg-surface-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 text-[0.875rem]">
                <input
                  type="checkbox"
                  checked={choice !== 'off'}
                  onChange={(e) => choose(calendar.id, e.target.checked ? 'two-way' : 'off')}
                />
                <span className="min-w-0 truncate">{calendar.name}</span>
              </label>
              <select
                className={`${SELECT} flex-none`}
                aria-label={m.sync_mode_of({ name: calendar.name })}
                disabled={choice === 'off'}
                value={choice === 'off' ? 'two-way' : choice}
                onChange={(e) => choose(calendar.id, e.target.value === 'one-way' ? 'one-way' : 'two-way')}
              >
                <option value="two-way">{m.sync_two_way()}</option>
                <option value="one-way">{m.sync_one_way()}</option>
              </select>
            </li>
          )
        })}
      </ul>
      <label className="mt-1.5 flex items-center gap-2 px-1 text-[0.875rem]">
        <input type="checkbox" checked={sendNew} onChange={(e) => setSendNew(e.target.checked)} />
        {m.sync_send_new()}
      </label>
      <p id={hintId} className="mt-2 text-[0.78125rem]/[1.45] text-pretty text-muted">
        {m.sync_modes_hint({ app })}
      </p>
      <FromApp app={app} calendars={accountCalendars} readUrl={readUrl} shown={shown} onToggle={toggle} />
      {asking ? (
        <div
          className="mt-2.5 grid gap-2 rounded-[10px] border border-today/40 bg-surface-2 px-3.5 py-2.5 text-[0.84375rem]"
          role="alert"
        >
          <p className="text-pretty">
            {m.sync_untick_confirm({ target, names: removed.map((c) => c.name).join(', ') })}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setAsking(false)}>
              {m.sync_back()}
            </Button>
            <Button primary type="button" className="bg-today-ink" disabled={saving} onClick={save}>
              {m.sync_untick_delete()}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 flex justify-end">
          <Button
            primary
            type="button"
            disabled={saving || !changed}
            onClick={() => (removed.length ? setAsking(true) : save())}
          >
            {saving ? m.sync_syncing() : changed ? saveLabel : m.sync_saved_choices()}
          </Button>
        </div>
      )}
    </section>
  )
}

/** The account's own calendars a connection shows beside the plan, and what showing one does. */
function FromApp(props: {
  app: string
  calendars: readonly AccountCalendar[] | null
  readUrl: string | null
  shown: readonly string[]
  onToggle: (id: string, on: boolean) => void
}) {
  const { app, calendars, readUrl, shown, onToggle } = props
  const headingId = useId()
  return (
    <section className="mt-4 border-t border-line-soft pt-3" aria-labelledby={headingId}>
      <h3 id={headingId} className="text-[0.75rem] font-semibold tracking-wide text-muted uppercase">
        {m.sync_from_app({ app })}
      </h3>
      <p className="mb-1.5 text-[0.78125rem] text-muted">{m.sync_from_app_hint()}</p>
      {readUrl ? (
        <div className="grid justify-items-start gap-2 text-[0.84375rem]/[1.45]">
          <p className="text-pretty">{m.sync_from_no_read({ app })}</p>
          <a className="font-medium text-focus hover:underline" href={readUrl}>
            {m.sync_from_allow()}
          </a>
        </div>
      ) : calendars === null ? (
        <p className="text-[0.84375rem] text-muted">{m.sync_from_loading()}</p>
      ) : calendars.length === 0 ? (
        <p className="text-[0.84375rem] text-muted">{m.sync_from_none({ app })}</p>
      ) : (
        <ul className="grid gap-0.5">
          {calendars.map((calendar) => (
            <li key={calendar.id} className="min-w-0 rounded-lg px-1 py-1 hover:bg-surface-2">
              <label className="flex min-w-0 items-center gap-2 text-[0.875rem]">
                <input
                  type="checkbox"
                  checked={shown.includes(calendar.id)}
                  onChange={(e) => onToggle(calendar.id, e.target.checked)}
                />
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: calendar.color ?? 'var(--muted)' }}
                />
                <span className="min-w-0 truncate">{calendar.name}</span>
                {calendar.main && <span className="ml-auto text-[0.75rem] text-muted">{m.sync_from_main()}</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      {!readUrl && <p className="mt-2 text-[0.78125rem]/[1.45] text-pretty text-muted">{m.sync_from_hint()}</p>}
      <details className="mt-2 text-[0.8125rem]/[1.45]">
        <summary className="cursor-pointer text-muted hover:text-ink">{m.sync_from_what()}</summary>
        <ul className="mt-1.5 grid list-disc gap-1 pl-5 text-[0.78125rem] text-muted">
          <li>{m.sync_from_what_read_only({ app })}</li>
          <li>{m.sync_from_what_blocks()}</li>
          <li>{m.sync_from_what_budget()}</li>
          <li>{m.sync_from_what_titles()}</li>
          <li>{m.sync_from_what_cycle()}</li>
          <li>{m.sync_from_what_hide()}</li>
          <li>{m.sync_from_what_stop({ app })}</li>
        </ul>
      </details>
    </section>
  )
}
