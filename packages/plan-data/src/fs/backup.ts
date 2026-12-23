import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { backupKind, type BackupFiles, type UserId } from '@lc/plan-domain'
import { LOCAL_OWNER, type BackupStore } from '@lc/plan-service'

const folderOf = (dir: string, owner: UserId): string => (owner === LOCAL_OWNER ? dir : join(dir, 'people', owner))

const FIXED = ['plan.json', 'edits.json', 'history.json', 'notes.json', 'note-versions.json', 'focus.json']

/** The names of the files of a backup that `folder` holds. */
function present(folder: string): string[] {
  const library = join(folder, 'library')
  const plans = existsSync(library) ? readdirSync(library).map((name) => `library/${name}`) : []
  return [...FIXED, ...plans].filter((name) => backupKind(name) !== null && existsSync(join(folder, name)))
}

/** Moves a file, making the folders it moves into. */
function move(from: string, to: string): void {
  mkdirSync(dirname(to), { recursive: true })
  renameSync(from, to)
}

/**
 * The files of one owner's data that a backup holds, in the owner's folder: the data directory for `LOCAL_OWNER`,
 * `people/<owner>/` for anyone else. Calendar sign-ins, what is read from the apps, the sync state and the shared
 * addresses are never read or touched.
 *
 * Beyond the port: `replace` writes every new file into a staging folder first, so a write that fails leaves the data
 * alone; it then moves the current files aside and the new ones in, one rename each, and puts the old ones back if a
 * rename fails. A process killed between two renames would leave a mix, as the plan's own three files can be.
 */
export function createFsBackup(dir: string): BackupStore {
  return {
    read: (owner) => {
      const folder = folderOf(dir, owner)
      const files: Record<string, string> = {}
      for (const name of present(folder)) files[name] = readFileSync(join(folder, name), 'utf8')
      return Promise.resolve(files)
    },

    replace: (owner, files: BackupFiles) => {
      const names = Object.keys(files)
      const unknown = names.find((name) => backupKind(name) === null)
      if (unknown !== undefined) return Promise.reject(new Error(`Not a file of a backup: ${unknown}`))
      const folder = folderOf(dir, owner)
      mkdirSync(folder, { recursive: true })
      const staging = join(folder, `.restore-${randomUUID()}`)
      const aside: string[] = []
      const placed: string[] = []
      try {
        for (const name of names) {
          const file = join(staging, 'new', name)
          mkdirSync(dirname(file), { recursive: true })
          writeFileSync(file, files[name] ?? '')
        }
        try {
          for (const name of present(folder)) {
            move(join(folder, name), join(staging, 'old', name))
            aside.push(name)
          }
          for (const name of names) {
            move(join(staging, 'new', name), join(folder, name))
            placed.push(name)
          }
        } catch (err) {
          for (const name of placed) rmSync(join(folder, name), { force: true })
          for (const name of aside) move(join(staging, 'old', name), join(folder, name))
          throw err
        }
      } catch (err) {
        return Promise.reject(err instanceof Error ? err : new Error(String(err)))
      } finally {
        rmSync(staging, { recursive: true, force: true })
      }
      return Promise.resolve()
    },
  }
}
