import type { BackupArchive, BackupInput } from '@lc/plan-service'
import JSZip from 'jszip'

/** The most a backup may be, as sent and as unpacked: a person's data is megabytes, and a bomb is not data. */
export const BACKUP_MAX_BYTES = 64 * 1024 * 1024
const MAX_ENTRIES = 400

const MANIFEST = 'manifest.json'
const DATA = 'data/'

/** A backup as the one archive a person keeps: `manifest.json`, and each file under `data/`. */
export function zipOf(archive: BackupArchive): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(MANIFEST, `${JSON.stringify(archive.manifest, null, 2)}\n`)
  for (const [name, text] of Object.entries(archive.files)) zip.file(`${DATA}${name}`, text)
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })
}

/** What an archive holds, not yet read as a backup; the reason in words when it cannot be opened as one. */
export async function inputOf(bytes: ArrayBuffer): Promise<BackupInput | string> {
  if (bytes.byteLength > BACKUP_MAX_BYTES) return 'The file is too large for a backup'
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch {
    return 'The file is not a zip archive'
  }
  const entries = Object.values(zip.files).filter((entry) => !entry.dir)
  if (entries.length > MAX_ENTRIES) return 'The archive holds too many files for a backup'
  const files: Record<string, string> = {}
  let manifest: unknown
  let total = 0
  for (const entry of entries) {
    const text = await entry.async('string')
    total += text.length
    if (total > BACKUP_MAX_BYTES) return 'The archive is too large once unpacked'
    if (entry.name === MANIFEST) {
      try {
        manifest = JSON.parse(text)
      } catch {
        return 'The manifest is not JSON'
      }
    } else if (entry.name.startsWith(DATA)) {
      files[entry.name.slice(DATA.length)] = text
    } else {
      return `${entry.name} is not part of a backup`
    }
  }
  return { manifest, files }
}
