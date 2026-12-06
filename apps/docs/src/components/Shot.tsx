import { type ReactNode, useRef } from 'react'

import { SCHEME_PROBE_STYLE, useScheme } from '../app/scheme'
import { SHOT_RECORDS, shotFiles } from '../content/shots'

/**
 * A picture of the guide by its name in `content/shots`, the light or the dark one to match the scheme the guide is
 * read in. Its children are the caption; `alt` replaces the words the manifest has for it.
 */
export function Shot({ name, alt, children }: { name: string; alt?: string | undefined; children?: ReactNode }) {
  const probe = useRef<HTMLSpanElement>(null)
  const scheme = useScheme(probe)
  const files = shotFiles(name)
  if (!files) throw new Error(`No picture "${name}" in content/shots`)
  const record = SHOT_RECORDS.find((candidate) => candidate.name === name)
  return (
    <figure className="not-prose relative flex flex-col items-start gap-2">
      <span ref={probe} aria-hidden className="absolute size-px" style={SCHEME_PROBE_STYLE} />
      <img
        src={files[scheme]}
        alt={alt ?? record?.alt ?? ''}
        width={record?.width}
        height={record?.height}
        loading="lazy"
        decoding="async"
        className="h-auto max-w-full rounded-xl ring-1 ring-line"
      />
      {children && <figcaption className="text-sm text-muted">{children}</figcaption>}
    </figure>
  )
}

export function ShotList({ names }: { names: readonly string[] }) {
  return (
    <div className="flex flex-wrap items-start gap-4">
      {names.map((name) => (
        <Shot key={name} name={name} />
      ))}
    </div>
  )
}
