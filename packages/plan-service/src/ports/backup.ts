import type { BackupFiles, UserId } from '@lc/plan-domain'

/**
 * Every file a person's data lives in that a backup holds, read and replaced together: their plan, edits and history,
 * session notes and versions, stopwatch and plan files. The names are those `backupKind` knows; a store never holds
 * anything of a calendar sign-in in them.
 *
 * In every implementation one person never reads another's files, `read` leaves out a file that is not there, and
 * `replace` leaves exactly `files`: the files not in it are removed. It does that whole or not at all: a name that is
 * none of a backup's, or a write that fails, rejects and leaves every file as it was.
 */
export interface BackupStore {
  readonly read: (owner: UserId) => Promise<BackupFiles>
  readonly replace: (owner: UserId, files: BackupFiles) => Promise<void>
}
