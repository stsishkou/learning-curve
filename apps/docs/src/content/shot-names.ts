// The naming of the guide's pictures, apart from the files: `<name>-light.png` and `<name>-dark.png`.
const HALF = /(?:^|\/)([^/]+)-(light|dark)\.png$/

/** The pictures that have both files, and the names that have one. */
export function shotNames(files: readonly string[]): { names: readonly string[]; incomplete: readonly string[] } {
  const halves = new Map<string, Set<string>>()
  for (const file of files) {
    const [, name, scheme] = HALF.exec(file) ?? []
    if (!name || !scheme) continue
    halves.set(name, (halves.get(name) ?? new Set()).add(scheme))
  }
  const of = (count: number) => [...halves].flatMap(([name, schemes]) => (schemes.size === count ? [name] : []))
  return { names: of(2).toSorted(), incomplete: of(1).toSorted() }
}

/** What stops a chapter from showing the pictures it names. */
export function pictureProblems(
  chapter: string,
  pictures: readonly string[],
  files: readonly string[],
  manifest: readonly { name: string }[],
): readonly string[] {
  const { names, incomplete } = shotNames(files)
  return pictures.flatMap((picture) => {
    if (incomplete.includes(picture)) return [`${chapter}: picture ${picture} lacks its light or its dark file`]
    if (!names.includes(picture)) return [`${chapter}: no picture "${picture}" in content/shots`]
    return manifest.some((entry) => entry.name === picture)
      ? []
      : [`${chapter}: picture ${picture} is not in content/shots/manifest.json`]
  })
}

/** The names a tag such as `<Shot name="…">` is given in a chapter's prose, wherever `name` stands among its props. */
export function namesInProse(prose: string, tag: string): readonly string[] {
  const pattern = new RegExp(`<${tag}\\b[^>]*?\\bname=\\{?["']([^"']+)["']`, 'g')
  return [...prose.matchAll(pattern)].flatMap(([, name]) => (name ? [name] : []))
}
