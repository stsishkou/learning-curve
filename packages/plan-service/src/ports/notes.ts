import type { UserId } from '@lc/plan-domain'
import type { SessionNote } from '@lc/plan-domain/notes'

import type { Result } from '../result'

/**
 * Where each person's session notes are kept, apart from the plan: a note is never a step of the plan's history. A
 * JSON file in phase 1.
 *
 * In every implementation one person never reads another's notes, a value read is the caller's own, and a write or
 * a removal whose `expected` is not the stored note's revision (0 for a note not stored) changes nothing: of two
 * writers who read the same note, one wins.
 */
export interface NotesStore {
  /** Every note `owner` keeps; none when none is stored or what is stored cannot be read. */
  readonly read: (owner: UserId) => Promise<SessionNote[]>
  /** Stores `note` under its key when the stored revision is `expected`, else fails with `'conflict'`. */
  readonly write: (owner: UserId, note: SessionNote, expected: number) => Promise<Result<void, 'conflict'>>
  /** Takes the note `key` away when its revision is `expected`, else fails with `'conflict'`. */
  readonly remove: (owner: UserId, key: string, expected: number) => Promise<Result<void, 'conflict'>>
}
