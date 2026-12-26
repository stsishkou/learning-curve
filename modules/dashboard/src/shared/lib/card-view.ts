import { createContext, useContext } from 'react'

/** The cards that open large, as the address names them (`?card=hours`) */
export const CARD_NAMES = [
  'spent',
  'odds',
  'forecast',
  'hours',
  'courses',
  'modules',
  'sessions',
  'trend',
  'topics',
  'streak',
  'weeks',
  'load',
  'studied',
  'good',
  'table',
] as const

export type CardName = (typeof CARD_NAMES)[number]

interface CardView {
  /** The card is the one opened over the page: its drawing is tall and its table open */
  large: boolean
  /** Present on the page where the host keeps the open card: opens one large */
  onOpen?: ((name: CardName) => void) | undefined
}

const View = createContext<CardView>({ large: false })

/** The page gives this to its cards, and the dialog to the one it holds. */
export const CardViewProvider = View.Provider

export const useCardView = (): CardView => useContext(View)
