import { icsETag } from '@lc/plan-domain/ics'

const matches = (header: string | null, etag: string) =>
  header !== null &&
  (header.trim() === '*' ||
    header.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag.replace(/^W\//, '')))

/** An `.ics` file as a feed serves it: `304` to a client that already has these events. */
export function icsResponse(request: Request, body: string, headers: Readonly<Record<string, string>> = {}): Response {
  const etag = icsETag(body)
  // Stored but checked every time: a polling client asks again and gets 304 while nothing changed.
  const cache = { ...headers, ETag: etag, 'Cache-Control': 'no-cache' }
  return matches(request.headers.get('If-None-Match'), etag)
    ? new Response(null, { status: 304, headers: cache })
    : new Response(body, { headers: { ...cache, 'Content-Type': 'text/calendar; charset=utf-8' } })
}
