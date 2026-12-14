import type { UserId } from '@lc/plan-domain'
import type { NoteVersion, SessionNote } from '@lc/plan-domain/notes'

import type { Result } from '../result'

/**
 * Where each person's session notes are kept, apart from the plan: a note is never a step of the plan's history. A
 * JSON file in phase 1. The versions of the notes, which hold the bin too, are kept beside them and read only when
 * asked for.
 *
 * In every implementation one person never reads another's notes or versions, a value read is the caller's own, and
 * a write or a removal whose `expected` is not the stored note's revision (0 for a note not stored) changes nothing:
 * of two writers who read the same note, one wins. A change of the versions reads them and stores what `change`
 * makes of them with no other write between.
 */
export interface NotesStore {
  /** Every note `owner` keeps; none when none is stored or what is stored cannot be read. */
  readonly read: (owner: UserId) => Promise<SessionNote[]>
  /** Stores `note` under its key when the stored revision is `expected`, else fails with `'conflict'`. */
  readonly write: (owner: UserId, note: SessionNote, expected: number) => Promise<Result<void, 'conflict'>>
  /** Takes the note `key` away when its revision is `expected`, else fails with `'conflict'`. */
  readonly remove: (owner: UserId, key: string, expected: number) => Promise<Result<void, 'conflict'>>
  /** Every version `owner` keeps, of any note; none when none is stored or what is stored cannot be read. */
  readonly versions: (owner: UserId) => Promise<NoteVersion[]>
  /** Stores what `change` makes of the versions as they are stored now; null from `change` leaves them as they are. */
  readonly changeVersions: (owner: UserId, change: (versions: NoteVersion[]) => NoteVersion[] | null) => Promise<void>
}
