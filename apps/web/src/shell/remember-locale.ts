import { cookieMaxAge, cookieName, getLocale } from '@lc/i18n/runtime'

/**
 * A page opened on a language's address is that visitor's choice: it is kept in the cookie Paraglide reads for an
 * address with no language, so the browser's own language only decides the very first visit.
 */
export function rememberLocale(doc: Pick<Document, 'cookie'>): void {
  const wanted = `${cookieName}=${getLocale()}`
  if (doc.cookie.split('; ').includes(wanted)) return
  doc.cookie = `${wanted}; path=/; max-age=${cookieMaxAge}; samesite=lax`
}
