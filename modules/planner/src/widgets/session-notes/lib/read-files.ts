import type { IncomingFile } from '@lc/plan-domain/notes'

const MARKDOWN = /\.(?:md|markdown)$/i
// The archive macOS adds beside a zip's files.
const MAC_FORK = /(?:^|\/)__MACOSX\//

const isZip = (file: File) => /\.zip$/i.test(file.name) || file.type === 'application/zip'

/**
 * The Markdown files picked for an import, as text: each `.md` file itself, and every `.md` file inside a zip by its
 * path there, so a course's folder in an exported archive stays in the name. Anything else is left out.
 */
export async function readIncoming(files: readonly File[]): Promise<IncomingFile[]> {
  const read = await Promise.all(
    files.map(async (file): Promise<IncomingFile[]> => {
      if (MARKDOWN.test(file.name)) return [{ name: file.name, text: await file.text() }]
      if (!isZip(file)) return []
      const { default: JSZip } = await import('jszip')
      const zip = await JSZip.loadAsync(file)
      const entries = Object.values(zip.files).filter((e) => !e.dir && MARKDOWN.test(e.name) && !MAC_FORK.test(e.name))
      return Promise.all(entries.map(async (e) => ({ name: e.name, text: await e.async('string') })))
    }),
  )
  return read.flat()
}
