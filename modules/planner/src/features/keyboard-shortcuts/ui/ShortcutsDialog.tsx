import { m } from '@lc/i18n/messages'
import { Button, Kbd, Modal } from '@lc/ui'

interface Props {
  /** The parent owns it and sets it to false in `onClose` */
  open: boolean
  /** Key label and what it does, in the order to show */
  rows: { keys: string; label: string }[]
  onClose: () => void
}

/**
 * The list of keyboard shortcuts. The page builds `rows` from the same actions it registers with `useShortcuts`,
 * so the list cannot drift from what the keys do.
 */
export function ShortcutsDialog({ open, rows, onClose }: Props) {
  return (
    <Modal
      open={open}
      title={m.shortcuts()}
      closeLabel={m.close()}
      footer={<Button onClick={onClose}>{m.close()}</Button>}
      onClose={onClose}
    >
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[14px] md:grid-cols-2">
        {rows.map((row) => (
          // Moving one event and moving the selection share their keys.
          <div
            key={`${row.keys} ${row.label}`}
            className="flex items-center justify-between gap-3 border-b border-line-soft py-1.5"
          >
            <dt>{row.label}</dt>
            <dd>
              <Kbd>{row.keys}</Kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
