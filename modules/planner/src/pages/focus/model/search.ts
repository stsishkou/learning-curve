/** The focus page's state in the URL */
export interface FocusSearch {
  /** uid of the session to time, so a link from the planner opens the one that was picked */
  session?: string | undefined
  /** The stopwatch takes the whole window: the page header is hidden */
  expanded?: true | undefined
  /** Start the stopwatch on `session` as the page opens, as Continue now asks; dropped once the page acted on it */
  start?: true | undefined
  /** Open the done `session` again as the page opens, as Continue in the event's card asks; dropped once acted on */
  reopen?: true | undefined
}

export const parseFocusSearch = (search: Record<string, unknown>): FocusSearch => ({
  session: typeof search.session === 'string' && search.session ? search.session : undefined,
  expanded: search.expanded === true ? true : undefined,
  start: search.start === true ? true : undefined,
  reopen: search.reopen === true ? true : undefined,
})
