/** The timeline's state in the URL */
export interface TimelineSearch {
  /** The timeline takes the whole window: the page header and its how-to are hidden */
  expanded?: true | undefined
  /** A lever to open What if with, from the forecast's advice (`leverOfHandOver` reads it); taken once, then dropped */
  whatIf?: string | undefined
}

export const parseTimelineSearch = (search: Record<string, unknown>): TimelineSearch => ({
  expanded: search.expanded === true ? true : undefined,
  whatIf: typeof search.whatIf === 'string' && search.whatIf !== '' ? search.whatIf : undefined,
})
