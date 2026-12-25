import type { CourseDraft } from '../draft'

/** Pages fetched so far, by the address the reader asked for, whatever redirects led to their text. */
export type FetchedPages = ReadonlyMap<string, string>

/** What a reader answers: the next pages it needs, the draft, or that the pages hold no course it knows. */
export type ReadStep = { need: readonly string[] } | { draft: CourseDraft } | { none: true }

export const NONE: ReadStep = { none: true }
