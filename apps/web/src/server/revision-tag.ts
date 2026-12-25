/** The plan's revision as an HTTP entity tag. */
export const tagOf = (revision: string): string => `"${revision}"`

/** The revision an `If-Match` header names, weak or strong; none for `*` or a missing header. */
export function revisionOf(header: string | null): string | undefined {
  const tag = header?.trim().replace(/^W\//, '')
  return tag?.startsWith('"') && tag.endsWith('"') && tag.length > 2 ? tag.slice(1, -1) : undefined
}
