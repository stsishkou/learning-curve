import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import type { LookupFunction } from 'node:net'

import { isPublicAddress } from '@lc/plan-domain/intake'

/** The code of the error a guarded lookup gives for a host that resolves to an address not to be connected to */
export const ADDRESS_REFUSED = 'EADDRNOTALLOWED'

/** Resolves every address of a host name, as `dns.lookup` with `all: true` */
export type Resolve = (hostname: string) => Promise<LookupAddress[]>

const systemResolve: Resolve = (hostname) =>
  new Promise((resolve, reject) => {
    dnsLookup(hostname, { all: true, order: 'verbatim' }, (error, addresses) =>
      error ? reject(error) : resolve(addresses),
    )
  })

const refusal = (hostname: string) =>
  Object.assign(new Error(`${hostname} resolves to an address that is not public`), { code: ADDRESS_REFUSED })

/**
 * A `lookup` for a socket that refuses a host any of whose addresses is loopback, private, link-local, shared,
 * multicast or unspecified, in IPv4 or IPv6 (IN-fetch-guard). It runs when the socket connects, so a name that
 * resolved to a public address a moment ago and to a private one now is refused too.
 */
export function guardedLookup(resolve: Resolve = systemResolve): LookupFunction {
  return (hostname, options, callback) => {
    void (async () => {
      let addresses: LookupAddress[]
      try {
        addresses = await resolve(hostname)
      } catch (err) {
        callback(err instanceof Error ? err : new Error(String(err)), '', 0)
        return
      }
      const wanted = options.family === 4 || options.family === 6 ? options.family : 0
      const fitting = wanted ? addresses.filter(({ family }) => family === wanted) : addresses
      const [first] = fitting
      if (!first || !addresses.every(({ address }) => isPublicAddress(address))) callback(refusal(hostname), '', 0)
      else if (options.all) callback(null, fitting)
      else callback(null, first.address, first.family)
    })()
  }
}
