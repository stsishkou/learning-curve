import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { REPEAT_SCOPES, parseLocal, type RepeatScope } from '@lc/plan-domain'
import { Button, Modal } from '@lc/ui'

const LABELS: Record<RepeatScope, () => string> = {
  this: m.repeat_scope_this,
  following: m.repeat_scope_following,
  all: m.repeat_scope_all,
}

const HINTS: Record<RepeatScope, (inputs: { date: string }) => string> = {
  this: m.repeat_scope_this_hint,
  following: m.repeat_scope_following_hint,
  all: m.repeat_scope_all_hint,
}

interface Props {
  /** What is about to happen to the repeat; null keeps the dialog closed */
  what: 'change' | 'remove' | null
  /** The day of the repeat the change was made on, `YYYY-MM-DD` */
  day: string
  /** The scopes offered, in this order; all three when left out */
  scopes?: readonly RepeatScope[] | undefined
  onPick: (scope: RepeatScope) => void
  onClose: () => void
}

/** Asks which repeats of a series a change is for, before anything is stored. */
export function RepeatScopeDialog({ what, day, scopes = REPEAT_SCOPES, onPick, onClose }: Props) {
  const date = fmtDay(parseLocal(`${day}T00:00`))
  return (
    <Modal
      title={what === 'remove' ? m.repeat_scope_remove() : m.repeat_scope_change()}
      closeLabel={m.close()}
      open={what !== null}
      onClose={onClose}
      footer={<Button onClick={onClose}>{m.cancel()}</Button>}
    >
      <div className="grid gap-2">
        {scopes.map((scope) => (
          <button
            key={scope}
            type="button"
            className="grid gap-0.5 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-left transition-colors duration-150 hover:border-ink max-md:min-h-11"
            onClick={() => onPick(scope)}
          >
            <span className="text-[0.875rem] font-semibold">{LABELS[scope]()}</span>
            <span className="text-[0.78125rem] text-muted">{HINTS[scope]({ date })}</span>
          </button>
        ))}
      </div>
    </Modal>
  )
}
