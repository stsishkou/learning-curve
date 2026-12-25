import { m } from '@lc/i18n/messages'
import { Button, Modal } from '@lc/ui'

interface Props {
  open: boolean
  onStay: () => void
  onLeave: () => void
}

/** Asks before a move to another page drops settings fields that were changed and not saved. */
export function LeaveSettingsDialog({ open, onStay, onLeave }: Props) {
  return (
    <Modal
      open={open}
      title={m.settings_leave_title()}
      closeLabel={m.close()}
      footer={
        <>
          <Button onClick={onLeave}>{m.timeline_leave()}</Button>
          <Button primary onClick={onStay}>
            {m.timeline_stay()}
          </Button>
        </>
      }
      onClose={onStay}
    >
      <p className="text-[0.875rem] text-muted">{m.settings_leave_text()}</p>
    </Modal>
  )
}
