import {
  backupManifest,
  backupPreview,
  parseBackup,
  type BackupFiles,
  type BackupManifest,
  type BackupPreview,
} from '@lc/plan-domain'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { fail, ok, type Result } from '../result'
import { ownPlace, placeOf } from './place'

/** A backup: what it says of itself and the text of each file. */
export interface BackupArchive {
  readonly manifest: BackupManifest
  readonly files: BackupFiles
}

/** A backup as it came from outside, not yet read: what a transport found in the archive it was given. */
export interface BackupInput {
  readonly manifest: unknown
  readonly files: BackupFiles
}

/** Taking a person's data out as one backup, and putting a backup back. */
export interface BackupService {
  /** Everything a backup holds, of the caller's own data; `forbidden` to one who reads a plan that is not theirs. */
  readonly export: (actor: Actor) => Promise<Result<BackupArchive, PlanFailure>>
  /** What restoring `input` would do, file by file; nothing changes. `invalid` when it is not a whole backup. */
  readonly preview: (actor: Actor, input: BackupInput) => Promise<Result<BackupPreview, PlanFailure>>
  /** Leaves the caller's data exactly as `input` held it, whole or not at all; `forbidden` on a read-only host. */
  readonly restore: (actor: Actor, input: BackupInput) => Promise<Result<BackupPreview, PlanFailure>>
}

export function createBackupService(ports: PlanPorts): BackupService {
  return {
    export: async (actor) => {
      const place = await placeOf(ports, actor)
      if (!place.ok) return place
      if (actor.kind !== 'person' || actor.userId !== place.value.owner) return fail({ kind: 'forbidden' })
      const files = await ports.backup.read(place.value.owner)
      const created = new Date(ports.clock.now()).toISOString()
      return ok({ manifest: backupManifest(created, ports.host.build ?? null, files), files })
    },

    preview: async (actor, input) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const parsed = parseBackup(input.manifest, input.files)
      if (!parsed.ok) return fail({ kind: 'invalid', index: 0, message: parsed.message })
      return ok(backupPreview(parsed.manifest, parsed.files, await ports.backup.read(place.value.owner)))
    },

    restore: async (actor, input) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const { owner } = place.value
      const parsed = parseBackup(input.manifest, input.files)
      if (!parsed.ok) return fail({ kind: 'invalid', index: 0, message: parsed.message })
      const preview = backupPreview(parsed.manifest, parsed.files, await ports.backup.read(owner))
      await ports.backup.replace(owner, parsed.files)
      // The stopwatch and the sessions on its screens are read again from what is stored now.
      ports.focusFeed.publish(owner)
      return ok(preview)
    },
  }
}
