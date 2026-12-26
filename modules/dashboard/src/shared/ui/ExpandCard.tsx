import { m } from '@lc/i18n/messages'
import { Maximize2 } from '@lc/ui'

import { useCardView, type CardName } from '../lib'

/** Opens a card large; nothing where the host cannot, or in the large card itself. */
export function ExpandCard({ name, title }: { name: CardName | undefined; title: string }) {
  const { large, onOpen } = useCardView()
  if (large || !onOpen || !name) return null
  return (
    <button
      type="button"
      data-card={name}
      aria-haspopup="dialog"
      // The page has an Expand of its own, so the name says of what.
      aria-label={m.dash_card_expand({ title })}
      data-tip={m.expand()}
      className="hit -mt-1 -mr-1.5 grid size-7 flex-none place-items-center rounded-lg text-muted transition-colors duration-100 hover:bg-surface-2 hover:text-ink"
      onClick={() => onOpen(name)}
    >
      <Maximize2 size={15} aria-hidden />
    </button>
  )
}
