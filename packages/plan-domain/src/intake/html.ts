import { parseJson } from './json'

const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** Text with its HTML character references written out. */
export function decodeEntities(text: string): string {
  return text.replaceAll(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, ref: string) => {
    if (ref.startsWith('#x') || ref.startsWith('#X')) return String.fromCodePoint(Number.parseInt(ref.slice(2), 16))
    if (ref.startsWith('#')) return String.fromCodePoint(Number(ref.slice(1)))
    return NAMED[ref.toLowerCase()] ?? whole
  })
}

/** The parsed JSON of every `<script type="application/ld+json">` of a page, in order. */
export function jsonLd(page: string): unknown[] {
  return [...page.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(
    ([, body = '']) => {
      const value = parseJson(body.trim())
      return value === undefined ? [] : [value]
    },
  )
}

/** The parsed JSON of the `<script id="…">` of a page; undefined without one. */
export function scriptJson(page: string, id: string): unknown {
  const pattern = new RegExp(String.raw`<script[^>]*id=["']${id}["'][^>]*>([\s\S]*?)<\/script>`, 'i')
  const [, body] = pattern.exec(page) ?? []
  return body === undefined ? undefined : parseJson(body)
}

/** The value of an attribute of the first tag that carries `marker`, decoded; null without one. */
export function attributeNear(page: string, marker: string, attribute: string): string | null {
  for (const [tag] of page.matchAll(/<[a-z][\w-]*\s[^>]*>/gi)) {
    if (!tag.includes(marker)) continue
    const value = new RegExp(String.raw`\s${attribute}=(?:"([^"]*)"|'([^']*)')`).exec(tag)
    const raw = value?.[1] ?? value?.[2]
    if (raw !== undefined) return decodeEntities(raw)
  }
  return null
}

/** The page's text with its tags taken out and its spaces folded. */
export const plainText = (page: string) =>
  decodeEntities(
    page.replaceAll(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replaceAll(/<[^>]+>/g, ' '),
  )
    .replaceAll(/\s+/g, ' ')
    .trim()
