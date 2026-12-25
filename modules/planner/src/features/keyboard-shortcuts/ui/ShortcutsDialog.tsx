import { m } from '@lc/i18n/messages'
import { Button, isCharacterKey, Kbd, Modal, useLetterKeys } from '@lc/ui'
import { useId } from 'react'

interface Props {
  /** The parent owns it and sets it to false in `onClose` */
  open: boolean
  /** Key label and what it does, in the order to show */
  rows: { keys: string; label: string }[]
  onClose: () => void
}

/**
 * The list of keyboard shortcuts. The page builds `rows` from the same actions it registers with `useShortcuts`,
 * so the list cannot drift from what the keys do. The letter keys switch heads it; while it is off each character
 * shortcut's row says so.
 */
export function ShortcutsDialog({ open, rows, onClose }: Props) {
  const [letters, setLetters] = useLetterKeys()
  const hintId = useId()
  return (
    <Modal
      open={open}
      title={m.shortcuts()}
      closeLabel={m.close()}
      footer={<Button onClick={onClose}>{m.close()}</Button>}
      onClose={onClose}
    >
      <div className="mt-2 rounded-lg border border-line-soft p-2.5 text-[0.84375rem]">
        <label className="flex items-center gap-2.5 font-semibold">
          <input
            type="checkbox"
            role="switch"
            className="size-4 flex-none"
            checked={letters}
            aria-checked={letters}
            aria-describedby={hintId}
            onChange={(e) => setLetters(e.currentTarget.checked)}
          />
          {m.letter_keys()}
        </label>
        <p id={hintId} className="mt-1 pl-[26px] text-muted">
          {m.letter_keys_hint()}
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[0.875rem] md:grid-cols-2">
        {rows.map((row) => {
          const off = !letters && isCharacterKey(row.keys)
          return (
            // Moving one event and moving the selection share their keys.
            <div
              key={`${row.keys} ${row.label}`}
              data-off={off || undefined}
              className={`flex items-center justify-between gap-3 border-b border-line-soft py-1.5 ${off ? 'text-muted' : ''}`}
            >
              <dt>{row.label}</dt>
              <dd className="flex items-center gap-2">
                {off && <span className="text-[0.78125rem]">{m.letter_keys_off()}</span>}
                <Kbd>{row.keys}</Kbd>
              </dd>
            </div>
          )
        })}
      </dl>
    </Modal>
  )
}
