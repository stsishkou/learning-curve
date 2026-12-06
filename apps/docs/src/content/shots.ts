// The guide's pictures: a light and a dark PNG per name in `shots/`, made by `pnpm exec nx run @lc/apple:shots` and
// described in `shots/manifest.json`. They go through the bundler, so the remote resolves them from where it was
// loaded, as it does its chunks.
import manifest from './shots/manifest.json'

export interface ShotRecord {
  name: string
  /** What the picture shows, for a reader who does not see it */
  alt: string
  /** Its size in points: the files hold twice the pixels, for a dense screen */
  width: number
  height: number
  /** The commit the picture was made at */
  made: string
  /** The folders and files whose views it shows */
  sources: readonly string[]
}

const FILES = import.meta.glob<string>('./shots/*.png', { eager: true, query: '?url', import: 'default' })

export const SHOT_RECORDS: readonly ShotRecord[] = manifest

/** The addresses of a picture's two files, or null when the guide has no such picture. */
export function shotFiles(name: string): { light: string; dark: string } | null {
  const light = FILES[`./shots/${name}-light.png`]
  const dark = FILES[`./shots/${name}-dark.png`]
  return light && dark ? { light, dark } : null
}
