import { m } from '@lc/i18n/messages'
import { Button, Modal } from '@lc/ui'
import { useId, useState } from 'react'

import { useKept } from '../../../shared/lib'
import { SettingsForm, type SettingsFormProps } from './SettingsForm'

interface Props extends Pick<SettingsFormProps, 'plan' | 'onApply' | 'reminder' | 'now' | 'onIntoHours'> {
  open: boolean
  onClose: () => void
}

/** The plan's settings over the page they were asked for on. The Settings page has the same form in its place. */
export function SettingsDialog({ open, ...form }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <Shown key={kept.generation} open={kept.open} {...form} />
}

function Shown({ open, onClose, ...form }: Props) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  return (
    <Modal
      open={open}
      title={m.settings()}
      closeLabel={m.close()}
      meta={m.settings_hint()}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button primary type="submit" form={id} disabled={busy}>
            {m.save()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <SettingsForm id={id} onBusy={setBusy} onSaved={onClose} {...form} />
    </Modal>
  )
}
