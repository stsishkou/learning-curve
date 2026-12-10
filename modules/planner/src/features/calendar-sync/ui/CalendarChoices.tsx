import { m } from '@lc/i18n/messages'
import { modeOf, type CalendarChoice, type SyncChoices } from '@lc/plan-domain/sync'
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
  onSave: (choices: ChoicesDraft) => void
}

const draftOf = (calendars: Props['calendars'], choices: SyncChoices): Record<string, CalendarChoice> =>
  Object.fromEntries(calendars.map((c) => [c.id, modeOf(choices, c.id) ?? 'off']))

const SELECT =
  'rounded-lg border border-line-soft bg-bg px-2 py-1 text-[13px] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus'

/**
 * The plan calendars one connection receives: a tick for each, Two-way or One-way, and whether new plan calendars are
 * sent too. A save that stops sending a calendar first names the copies it deletes from that account.
 */
export function CalendarChoices(props: Props) {
  const { calendars, choices, app, target, first, saving, saveLabel, onSave } = props
  const [draft, setDraft] = useState(() => draftOf(calendars, choices))
  const [sendNew, setSendNew] = useState(choices.sendNew)
  const [asking, setAsking] = useState(false)
  const hintId = useId()
  const sent = draftOf(calendars, choices)
  const removed = first ? [] : calendars.filter((c) => sent[c.id] !== 'off' && draft[c.id] === 'off')
  const changed = !choices.saved || sendNew !== choices.sendNew || calendars.some((c) => sent[c.id] !== draft[c.id])

  const choose = (id: string, choice: CalendarChoice) => {
    setDraft((prev) => ({ ...prev, [id]: choice }))
    setAsking(false)
  }
  const save = () => {
    setAsking(false)
    onSave({ calendars: { ...draft }, sendNew })
  }

  return (
    <section className="mt-3.5" aria-describedby={hintId}>
      <h3 className="text-[12px] font-semibold tracking-wide text-muted uppercase">{m.sync_to_app({ app })}</h3>
      <p className="mb-1.5 text-[12.5px] text-muted">{m.sync_to_app_hint()}</p>
      <ul className="grid gap-0.5">
        {calendars.map((calendar) => {
          const choice = draft[calendar.id] ?? 'off'
          return (
            <li key={calendar.id} className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-surface-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 text-[14px]">
                <input
                  type="checkbox"
                  checked={choice !== 'off'}
                  onChange={(e) => choose(calendar.id, e.target.checked ? 'two-way' : 'off')}
                />
                <span className="truncate">{calendar.name}</span>
              </label>
              <select
                className={SELECT}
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
      <label className="mt-1.5 flex items-center gap-2 px-1 text-[14px]">
        <input type="checkbox" checked={sendNew} onChange={(e) => setSendNew(e.target.checked)} />
        {m.sync_send_new()}
      </label>
      <p id={hintId} className="mt-2 text-[12.5px]/[1.45] text-pretty text-muted">
        {m.sync_modes_hint({ app })}
      </p>
      {asking ? (
        <div
          className="mt-2.5 grid gap-2 rounded-[10px] border border-today/40 bg-surface-2 px-3.5 py-2.5 text-[13.5px]"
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
