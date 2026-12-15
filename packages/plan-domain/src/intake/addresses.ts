/** The four bytes of a dotted IPv4 address; null for anything else. */
function v4Bytes(ip: string): number[] | null {
  const parts = ip.split('.')
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/.test(part))) return null
  const bytes = parts.map(Number)
  return bytes.every((byte) => byte <= 255) ? bytes : null
}

/** The groups of one side of an IPv6 `::`, a trailing dotted IPv4 read as two; null for anything else. */
function v6Side(text: string | undefined): number[] | null {
  if (!text) return []
  const out: number[] = []
  const parts = text.split(':')
  for (const [i, part] of parts.entries()) {
    if (i === parts.length - 1 && part.includes('.')) {
      const bytes = v4Bytes(part)
      if (!bytes) return null
      const [a = 0, b = 0, c = 0, d = 0] = bytes
      out.push(a * 256 + b, c * 256 + d)
    } else if (/^[\da-f]{1,4}$/i.test(part)) out.push(Number.parseInt(part, 16))
    else return null
  }
  return out
}

/** The eight 16-bit groups of an IPv6 address; null for anything else. */
function v6Groups(ip: string): number[] | null {
  const bare = ip.replaceAll(/^\[|\]$/g, '').replace(/%.*$/, '')
  const halves = bare.split('::')
  if (halves.length > 2) return null
  const head = v6Side(halves[0])
  const tail = v6Side(halves[1])
  if (!head || !tail) return null
  if (halves.length === 1) return head.length === 8 ? head : null
  const fill = 8 - head.length - tail.length
  return fill >= 1 ? [...head, ...Array.from({ length: fill }, () => 0), ...tail] : null
}

const v4Public = ([a = 0, b = 0, c = 0]: number[]): boolean =>
  !(
    a === 0 || // this network
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // shared, carrier-grade NAT
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224 // multicast, reserved, broadcast
  )

const v4Of = (high: number, low: number) => [high >> 8, high & 255, low >> 8, low & 255]

/**
 * Whether a resolved IP address may be connected to for a course page: not loopback, private, link-local, shared,
 * multicast, unspecified, reserved or for documentation, in IPv4 or IPv6, nor such an IPv4 address mapped,
 * translated or tunnelled into IPv6 (IN-fetch-guard). Anything that does not parse is not.
 */
export function isPublicAddress(ip: string): boolean {
  const v4 = v4Bytes(ip)
  if (v4) return v4Public(v4)
  const groups = v6Groups(ip)
  if (!groups) return false
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups
  const zeroHead = g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0
  // ::, ::1 and IPv4-compatible ::a.b.c.d
  if (zeroHead && g5 === 0) return false
  // IPv4-mapped ::ffff:a.b.c.d
  if (zeroHead && g5 === 0xffff) return v4Public(v4Of(g6, g7))
  // NAT64 64:ff9b::a.b.c.d and 64:ff9b:1::/48
  if (g0 === 0x64 && g1 === 0xff9b) return g2 === 0 && v4Public(v4Of(g6, g7))
  // 6to4 2002:a.b.c.d::
  if (g0 === 0x2002) return v4Public(v4Of(g1, g2))
  if (g0 === 0x2001 && g1 === 0x0db8) return false
  // ULA fc00::/7, link-local fe80::/10, site-local fec0::/10, multicast ff00::/8
  return (g0 & 0xfe00) !== 0xfc00 && (g0 & 0xffc0) !== 0xfe80 && (g0 & 0xffc0) !== 0xfec0 && (g0 & 0xff00) !== 0xff00
}

/** Whether a URL's host is written as an IP address rather than a name. */
export const isAddressLiteral = (host: string) => v4Bytes(host) !== null || v6Groups(host) !== null

/**
 * Whether a URL may go to the fetcher at all: `https:` on the default port, without user info, and not to an IP
 * address that is not public (IN-fetch-guard). Where a name resolves to is checked when the fetcher connects.
 */
export function fetchableUrl(url: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (parsed.protocol !== 'https:' || parsed.port !== '' || parsed.username || parsed.password) return false
  const host = parsed.hostname
  return !isAddressLiteral(host) || isPublicAddress(host)
}
