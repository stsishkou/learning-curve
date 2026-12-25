/** Why a fetch gave no answer of the site's. */
export type FetchFailure =
  /** No answer within the time-out */
  | 'timeout'
  /** The body went past the size cap */
  | 'too-large'
  /** Not `https:` on the default port, user info, or a host that resolves to a private address */
  | 'address'
  /** Anything else on the way: no such host, a refused connection, a broken answer */
  | 'network'

/** One answer of a course site, as the fetcher got it. */
export type FetchedPage =
  | { readonly kind: 'page'; readonly url: string; readonly type: string; readonly text: string }
  /** `location` is absolute, resolved against `url`; the fetcher never follows it */
  | { readonly kind: 'redirect'; readonly url: string; readonly location: string }
  /** Any other status than 2xx or a redirect */
  | { readonly kind: 'status'; readonly url: string; readonly status: number }
  | { readonly kind: 'failed'; readonly url: string; readonly reason: FetchFailure }

/**
 * Fetches a page of a course site for a read the person asked for. It sends no cookie and nothing that names the
 * person, follows no redirect (the use case checks each target), and answers `failed: 'address'` for anything not
 * `https:` on the default port, with user info, or to a private address. Whether the site may be read at all is the
 * use case's to decide.
 */
export interface CoursePages {
  readonly fetch: (url: string) => Promise<FetchedPage>
}
