# Backup rules

Reviewed: 2026-12-24 at dde5954. Prefix: BAK. Why: `docs/product-gaps-research.md` (§2, 16; §4, A7). Where the data lives:
`docs/deployment.md` §6.

How a person takes their data out as one file and puts it back: Settings, «Ваши данные» (`Your data`).

## Terms

- **backup**: one zip, `manifest.json` and each file under `data/`. The manifest holds the format version, the date,
  the app's commit when the host knows it (`APP_COMMIT`) and the names of the files.
- **file**: one of the plan, edits, history, notes, note versions and stopwatch files, or a plan file of the library.

## What it holds

- **BAK-holds** (holds) A backup holds the plan, edits, history, notes, note versions, stopwatch and plan files of the
  caller, and nothing else: never a calendar sign-in or token, what is read from the apps, the sync state, the busy
  address or an address given to others, and Settings says so.
  Pin: `packages/plan-data/src/fs/backup.test.ts` "a backup taken, the data wiped and the backup restored leaves the same data; a broken one changes nothing"
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.tsx` "m.backup_hint()"
  Why: the owner's brief for A7: "leave out calendar OAuth tokens and anything secret, and say so in the UI text".
- **BAK-names** (holds) Only the names `backupKind` knows are read or written, so no name reaches a path outside the
  owner's data.
  Pin: `packages/plan-service/src/testing/contracts/backup.ts` "a name that is none of a backup’s rejects and leaves every file as it was"

## Restoring

- **BAK-preview** (holds) A file is read and checked before anything is written, and shown: its date, the app, and for
  each file whether the restore adds, replaces, keeps or removes it. Nothing is written until the person confirms.
  Pin: `modules/planner/src/pages/settings/ui/BackupPanel.tsx` "m.backup_confirm()"
- **BAK-whole** (holds) A file that is not a backup, a newer format, a manifest that does not name exactly its files or
  a file that is not what its name says is refused with the reason, and nothing changes.
  Pin: `packages/plan-data/src/fs/backup.test.ts` "a backup taken, the data wiped and the backup restored leaves the same data; a broken one changes nothing"
- **BAK-exact** (holds) A restore leaves exactly the files of the backup, as one operation that fails whole: the files
  are staged first and a failed move puts the old ones back; a file the backup lacks is removed. Exporting, wiping and
  restoring gives the same plan, history, notes, plan files and stopwatch.
  Pin: `packages/plan-data/src/fs/backup.test.ts` "a backup taken, the data wiped and the backup restored leaves the same data; a broken one changes nothing"
- **BAK-owner-only** (holds) A read-only copy gets the download and no restore: the service answers `forbidden`, and
  Settings offers no button.
  Pin: `packages/plan-data/src/fs/backup.test.ts` "a backup taken, the data wiped and the backup restored leaves the same data; a broken one changes nothing"
