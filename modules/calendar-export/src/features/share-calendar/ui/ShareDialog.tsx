import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { Button, Modal } from '@lc/ui'

import { ShareAddresses, type ShareSource } from './ShareAddresses'

interface Props {
  plan: Plan
  open: boolean
  source: ShareSource
  onClose: () => void
}

/** The addresses given to others, over the page they were asked for on. The Settings page has them in its place. */
export function ShareDialog({ plan, open, source, onClose }: Props) {
  return (
    <Modal
      open={open}
      title={m.share_calendar()}
      closeLabel={m.close()}
      meta={m.share_hint()}
      footer={<Button onClick={onClose}>{m.close()}</Button>}
      onClose={onClose}
    >
      {open && <ShareAddresses plan={plan} source={source} />}
    </Modal>
  )
}
