import type { RecordedPage } from '@lc/plan-domain/fixtures'
import { fetchableUrl } from '@lc/plan-domain/intake'

import type { CoursePages, FetchedPage } from '../ports'

/**
 * Course pages served from recordings by address, as `CoursePages` answers them: a recorded redirect is answered,
 * not followed; an address with no recording answers 404. Refuses what the fetcher refuses before it connects.
 */
export function memoryCoursePages(pages: Readonly<Record<string, RecordedPage>>): CoursePages {
  return {
    fetch: (url) => Promise.resolve(answerOf(pages, url)),
  }
}

function answerOf(pages: Readonly<Record<string, RecordedPage>>, url: string): FetchedPage {
  if (!fetchableUrl(url)) return { kind: 'failed', url, reason: 'address' }
  const page = pages[url]
  if (!page) return { kind: 'status', url, status: 404 }
  if (page.location !== undefined && page.status >= 300 && page.status < 400) {
    return { kind: 'redirect', url, location: new URL(page.location, url).href }
  }
  if (page.status >= 200 && page.status < 300) return { kind: 'page', url, type: page.type, text: page.body }
  return { kind: 'status', url, status: page.status }
}
