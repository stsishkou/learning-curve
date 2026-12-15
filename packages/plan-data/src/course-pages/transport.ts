import { request } from 'node:https'

import { guardedLookup } from './guard'

/** What a site answered, its body still to be read. */
export interface RawAnswer {
  status: number
  location: string | null
  type: string
  body: AsyncIterable<Uint8Array>
}

/** Sends one GET with exactly `headers` and answers the status line and the body as it streams. */
export type Transport = (
  url: string,
  init: { headers: Readonly<Record<string, string>>; signal: AbortSignal },
) => Promise<RawAnswer>

const header = (value: string | string[] | undefined) => (Array.isArray(value) ? (value[0] ?? null) : (value ?? null))

/** `node:https` through the guarded lookup, with no agent: nothing is kept between fetches. */
export const httpsTransport: Transport = (url, { headers, signal }) =>
  new Promise((resolve, reject) => {
    const req = request(url, { method: 'GET', headers, signal, lookup: guardedLookup(), agent: false }, (res) => {
      resolve({
        status: res.statusCode ?? 0,
        location: header(res.headers.location),
        type: header(res.headers['content-type']) ?? '',
        body: res,
      })
    })
    req.on('error', reject)
    req.end()
  })
