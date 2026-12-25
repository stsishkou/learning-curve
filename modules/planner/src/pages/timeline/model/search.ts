/** The timeline's state in the URL */
export interface TimelineSearch {
  /** The timeline takes the whole window: the page header and its how-to are hidden */
  expanded?: true | undefined
  /** A lever to open What if with, from the forecast's advice (`leverOfHandOver` reads it); taken once, then dropped */
  whatIf?: string | undefined
  /** A second lever to set beside it as the first option (WIF-compare); taken with it */
  whatIfAgainst?: string | undefined
}

export const parseTimelineSearch = (search: Record<string, unknown>): TimelineSearch => ({
  expanded: search.expanded === true ? true : undefined,
  whatIf: typeof search.whatIf === 'string' && search.whatIf !== '' ? search.whatIf : undefined,
  whatIfAgainst:
    typeof search.whatIfAgainst === 'string' && search.whatIfAgainst !== '' ? search.whatIfAgainst : undefined,
})
