import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import type { UserId } from '@lc/plan-domain'
import { EMPTY_FOCUS, parseFocusState, type FocusState } from '@lc/plan-domain/focus'
import { fail, LOCAL_OWNER, ok, type FocusStore } from '@lc/plan-service'

import { writeJsonAtomic } from './files'

const focusFile = (dir: string, owner: UserId): string =>
  owner === LOCAL_OWNER ? join(dir, 'focus.json') : join(dir, 'people', owner, 'focus.json')

/** A file that is missing, empty or broken holds no state: the stopwatch starts over instead of failing every call. */
function readState(file: string): FocusState {
  try {
    return parseFocusState(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return EMPTY_FOCUS
  }
}

/**
 * Each person's stopwatch in `focus.json`: `LOCAL_OWNER`'s in the data directory, anyone else's in
 * `people/<owner>/`. Never committed: it changes with every press.
 *
 * Beyond the port: the file is replaced by a rename. The revision is compared and the file written in one turn of
 * this process, which is the only writer: the web server holds the stopwatch, other processes never write it.
 */
export function createFsFocus(dir: string): FocusStore {
  return {
    read: (owner) => Promise.resolve(readState(focusFile(dir, owner))),
    write: (owner, next, expected) => {
      const file = focusFile(dir, owner)
      if (readState(file).revision !== expected) return Promise.resolve(fail('conflict'))
      mkdirSync(dirname(file), { recursive: true })
      writeJsonAtomic(file, next)
      return Promise.resolve(ok(undefined))
    },
  }
}
