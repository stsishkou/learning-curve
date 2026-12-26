import { CARD_NAMES, type CardName } from '../../../shared/lib'

/** The dashboard's state in the URL */
export interface DashboardSearch {
  /** The charts take the whole window: the page header is hidden */
  expanded?: true | undefined
  /** The card opened large over the page */
  card?: CardName | undefined
}

export const parseDashboardSearch = (search: Record<string, unknown>): DashboardSearch => ({
  expanded: search.expanded === true ? true : undefined,
  card: CARD_NAMES.find((name) => name === search.card),
})
