import { m } from '@lc/i18n/messages'
import { Modal } from '@lc/ui'
import { useEffect, useState, type ReactNode } from 'react'

import { CardViewProvider, type CardName } from '../../../shared/lib'

const TITLES: Record<CardName, () => string> = {
  spent: m.dash_spent,
  odds: m.dash_odds_title,
  courses: m.dash_courses,
  topics: m.know_title,
  streak: m.dash_streak,
  good: m.dash_good_title,
  forecast: m.dash_forecast_title,
  hours: m.dash_burnup,
  modules: m.dash_modules_title,
  sessions: m.dash_strip_title,
  trend: m.dash_trend_title,
  weeks: m.dash_outcomes,
  load: m.dash_weekly,
  studied: m.dash_hours_title,
  table: m.dash_table,
}

const LARGE = { large: true }

/** Cards of a few sentences: larger letters in a dialog of a reading width, where a drawing takes the window */
const WORDS = new Set<CardName>(['odds', 'good'])

interface Props {
  card: CardName | null
  cards: Record<CardName, ReactNode>
  onClose: () => void
}

/** One card of the page across the window, its drawing tall and its table open under it. */
export function CardDialog({ card, cards, onClose }: Props) {
  // The dialog fades out with the card it held.
  const [shown, setShown] = useState(card)
  if (card && card !== shown) setShown(card)
  // A card with nothing to show, or turned off, is not on the page: its address opens nothing.
  const [here, setHere] = useState(false)
  useEffect(() => {
    setHere(card !== null && document.querySelector(`[data-card="${card}"]`) !== null)
  }, [card, cards])
  const words = shown !== null && WORDS.has(shown)
  return (
    <Modal
      open={card !== null && here}
      // Closed from the address (Back), the dialog still says so: there is nothing left to tell the host.
      onClose={() => card && onClose()}
      size={words ? 'wide' : 'window'}
      title={shown && TITLES[shown]()}
      closeLabel={m.close()}
      // The first control may be the chart, whose readout would cover it on opening.
      focusClose
    >
      <CardViewProvider value={LARGE}>
        {shown && <div className={words ? '[zoom:1.15]' : 'contents'}>{cards[shown]}</div>}
      </CardViewProvider>
    </Modal>
  )
}
