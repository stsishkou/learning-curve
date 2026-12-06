// The rules of the guide's coverage report, apart from the files and git they are run on.

const COLUMNS = ['Area', 'Stack', 'Paths', 'Chapters', 'Visuals']

const cells = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim())

const tokens = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map(([, token]) => token)

export function parseMap(markdown) {
  const lines = markdown.split('\n')
  const start = lines.findIndex((line) => /^## Map\s*$/.test(line))
  const section = start < 0 ? [] : lines.slice(start + 1)
  const end = section.findIndex((line) => line.startsWith('## '))
  const table = (end < 0 ? section : section.slice(0, end)).filter((line) => line.trim().startsWith('|'))
  const [header, , ...body] = table
  if (!header || cells(header).join('|') !== COLUMNS.join('|'))
    throw new Error(`coverage.md: no Map table with the columns ${COLUMNS.join(', ')}`)
  return body.map((line) => {
    const [area = '', stack = '', paths = '', chapters = '', visuals = ''] = cells(line)
    return { area, stack, paths: tokens(paths), chapters: tokens(chapters), visuals }
  })
}

export function parseUntold(markdown) {
  return [...markdown.matchAll(/^- \*\*(.+?)\*\* \(area: ([^)]+)\)/gm)].map(([, title, area]) => ({
    title,
    area: area.trim(),
  }))
}

export function touches(path, file) {
  const folder = path.replace(/\/+$/, '')
  return file === folder || file.startsWith(`${folder}/`)
}

export function mapProblems(rows, { chapterIds, exists, untold }) {
  const known = new Set(chapterIds)
  const told = new Set(untold.map((item) => item.area))
  const named = new Set(rows.flatMap((row) => row.chapters))
  return [
    ...rows.flatMap((row) => [
      ...row.paths.filter((path) => !exists(path)).map((path) => `${row.area}: names ${path}, which does not exist`),
      ...row.chapters
        .filter((id) => !known.has(id))
        .map((id) => `${row.area}: names the chapter ${id}, which the catalogue does not have`),
      ...(row.chapters.length === 0 && !told.has(row.area)
        ? [`${row.area}: no chapter and no story in untold.md`]
        : []),
    ]),
    ...chapterIds
      .filter((id) => !named.has(id))
      .map((id) => `${id}: a chapter of the catalogue that no row of the map names`),
  ]
}

export function uncovered(rows, projects) {
  const paths = rows.flatMap((row) => row.paths)
  return projects.filter((project) => !paths.some((path) => touches(project, path) || touches(path, project)))
}

export function groupByRow(rows, commits) {
  const hits = (row, commit) => commit.files.some((file) => row.paths.some((path) => touches(path, file)))
  return {
    counts: rows.map((row) => ({ area: row.area, count: commits.filter((commit) => hits(row, commit)).length })),
    unmapped: commits.filter((commit) => !rows.some((row) => hits(row, commit))).length,
  }
}

export function featurePath(feature) {
  if (feature === 'web/shell') return 'apps/web'
  const [module, layer, slice] = feature.split('/')
  return layer ? `modules/${module}/src/${layer}/${slice}` : `packages/${module}`
}

export function missingChapters(rows, chapters) {
  return rows.flatMap((row) =>
    chapters.flatMap((chapter) => {
      if (row.chapters.includes(chapter.id)) return []
      const feature = chapter.features.find((id) => row.paths.some((path) => touches(path, featurePath(id))))
      return feature ? [`${row.area}: does not name ${chapter.id}, which builds ${feature}`] : []
    }),
  )
}

// A picture is a file: it goes on showing the app as it was. `git.commitsSince(sha, paths)` counts the commits after
// `sha` that touch the paths (null when the clone lacks `sha`); `git.differs(a, b, paths)` says whether they differ.
export function stalePictures(manifest, chapters, git) {
  const short = (sha) => sha.slice(0, 7)
  const since = manifest.flatMap((entry) => {
    const count = git.commitsSince(entry.made, entry.sources)
    if (count === null) return [`picture ${entry.name}: its commit ${short(entry.made)} is not in this clone`]
    return count > 0 ? [`picture ${entry.name}: ${count} commit(s) since it was made touch what it shows`] : []
  })
  const atPin = chapters.flatMap((chapter) =>
    (chapter.pin ? (chapter.pictures ?? []) : []).flatMap((name) => {
      const entry = manifest.find((candidate) => candidate.name === name)
      return entry && entry.made !== chapter.pin && git.differs(entry.made, chapter.pin, entry.sources)
        ? [
            `picture ${name} was made at ${short(entry.made)}, not at the pin of ${chapter.id}, and what it shows differs between the two`,
          ]
        : []
    }),
  )
  return [...since, ...atPin]
}
