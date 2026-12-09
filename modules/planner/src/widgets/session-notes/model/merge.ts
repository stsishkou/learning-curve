import { notesByKey, type SessionNote } from '@lc/plan-domain/notes'

/** What this page stored itself since the host last read the notes: the note, or the revision a removal took away. */
export type Written = ReadonlyMap<string, SessionNote | { removed: number }>

/**
 * The notes to show: the host's, with what the page wrote since laid over them. Of the two, the later revision wins,
 * so a newer note read again by the host replaces an older one written here, and a removal hides only the revision
 * it removed or an older one.
 */
export function mergeNotes(host: readonly SessionNote[], written: Written): Map<string, SessionNote> {
  const byKey = notesByKey(host)
  for (const [key, mine] of written) {
    const theirs = byKey.get(key)
    if ('removed' in mine) {
      if (theirs && theirs.revision <= mine.removed) byKey.delete(key)
    } else if (!theirs || theirs.revision < mine.revision) {
      byKey.set(key, mine)
    }
  }
  return byKey
}
