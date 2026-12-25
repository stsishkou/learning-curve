import type { DraftModule, StatedRate } from '../draft'
import { attributeNear, decodeEntities, plainText } from '../html'
import { listOf, parseJson, pick, textOf } from '../json'
import { NONE, type FetchedPages, type ReadStep } from './step'

const SITE = 'https://huggingface.co'
// "approximately 6-8 hours of work per week", "around 3 hours of work per week"
const RATE =
  /(?:(?:approximately|about|around)\s+)?(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?))?\s*hours?\s+of\s+work\s+per\s+week/i

function rateIn(page: string): StatedRate | null {
  const match = RATE.exec(plainText(page))
  if (!match) return null
  const low = Number((match[1] ?? '').replace(',', '.'))
  const high = match[2] === undefined ? low : Number(match[2].replace(',', '.'))
  return { quote: match[0].trim(), hours: (low + high) / 2 }
}

const absolute = (url: string | null) => (url?.startsWith('/') ? `${SITE}${url}` : url)

/**
 * A Hugging Face course from any of its pages: the side menu's chapters and sections, with their links and the
 * quiz mark, and the course's name from the course picker. Lengths are not given; a rate of work stated on that page,
 * or on the first section of one of the first two chapters, is offered.
 */
export function readHuggingFace(link: string, course: string, pages: FetchedPages): ReadStep {
  const page = pages.get(link)
  if (page === undefined) return { need: [link] }
  const props = parseJson(attributeNear(page, 'data-target="SideMenu"', 'data-props') ?? '')
  const modules: DraftModule[] = listOf(pick(props, 'chapters')).flatMap((chapter) => {
    const title = textOf(pick(chapter, 'title'))?.replace(/^\d+\.\s*/, '')
    const lessons = listOf(pick(chapter, 'sections')).flatMap((section) => {
      const name = textOf(pick(section, 'title'))
      if (!name) return []
      const quiz = pick(section, 'quiz')
      return [
        {
          title: name,
          link: absolute(textOf(pick(section, 'url'))),
          minutes: null,
          kind: quiz === 1 || quiz === true ? ('quiz' as const) : ('study' as const),
        },
      ]
    })
    return title && lessons.length ? [{ title, link: lessons[0]?.link ?? null, minutes: null, lessons }] : []
  })
  if (!modules.length) return NONE
  let rate = rateIn(page)
  if (!rate) {
    const firsts = modules.slice(0, 2).flatMap((m) => (m.link && m.link !== link ? [m.link] : []))
    const missing = firsts.filter((url) => !pages.has(url))
    if (missing.length) return { need: missing }
    rate = firsts.map((url) => rateIn(pages.get(url) ?? '')).find((found) => found !== null) ?? null
  }
  const option = new RegExp(String.raw`<option[^>]*value="/learn/${course}"[^>]*>([^<]+)</option>`).exec(page)
  return {
    draft: {
      provider: 'hugging-face',
      source: 'page-data',
      link,
      name: option?.[1] ? decodeEntities(option[1]).trim() : null,
      modules,
      totalMinutes: null,
      shared: false,
      rate,
    },
  }
}
