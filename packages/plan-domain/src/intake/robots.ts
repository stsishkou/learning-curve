/** The product token the course reader answers to in a `robots.txt` group. */
export const ROBOTS_AGENT = 'learning-curve'

interface Rule {
  allow: boolean
  path: string
}

interface Group {
  agents: string[]
  rules: Rule[]
}

/** The product token a `user-agent` line names: `learning-curve/1.0` is `learning-curve` (RFC 9309 §2.2.1). */
function productToken(value: string): string {
  return value === '*' ? '*' : (/^[\w-]*/.exec(value)?.[0] ?? '').toLowerCase()
}

/** A path with non-ASCII characters percent-encoded and every escape in capitals, so `/café` and `/caf%c3%a9` agree. */
function encoded(path: string): string {
  return path
    .replaceAll(/\P{ASCII}+/gu, (text) => encodeURIComponent(text))
    .replaceAll(/%[\da-f]{2}/gi, (escape) => escape.toUpperCase())
}

function groupsOf(text: string): Group[] {
  const groups: Group[] = []
  let open: Group | null = null
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim()
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const key = line.slice(0, colon).trim().toLowerCase()
    const value = line.slice(colon + 1).trim()
    if (key === 'user-agent') {
      // Agents named one after another share the rules that follow them.
      if (!open || open.rules.length) {
        open = { agents: [], rules: [] }
        groups.push(open)
      }
      open.agents.push(productToken(value))
    } else if ((key === 'allow' || key === 'disallow') && open) {
      open.rules.push({ allow: key === 'allow', path: encoded(value) })
    }
  }
  return groups
}

/**
 * Whether a rule's path, with `*` for any characters and a closing `$` for the end, matches the start of `path`. It
 * walks the set of positions the pattern can reach, as Google's robots parser does: a regular expression of several
 * `*` backtracks for minutes on a long path and blocks the server.
 */
function matches(pattern: string, path: string): boolean {
  let reach = [0]
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern.charAt(i)
    if (char === '$' && i === pattern.length - 1) return reach.includes(path.length)
    if (char === '*') {
      const [from = 0] = reach
      reach = Array.from({ length: path.length - from + 1 }, (_, k) => from + k)
    } else reach = reach.filter((at) => path[at] === char).map((at) => at + 1)
    if (!reach.length) return false
  }
  return true
}

/**
 * Whether `robots.txt` lets `agent` fetch `url` (RFC 9309): the groups naming the agent, else those for `*`; of their
 * rules, the longest path that matches decides, `Allow` on a tie; no rule that matches, or no group, allows it.
 */
export function robotsAllow(text: string, url: string, agent: string = ROBOTS_AGENT): boolean {
  const { pathname, search } = new URL(url)
  const path = encoded(`${pathname}${search}`)
  const groups = groupsOf(text)
  const own = groups.filter((group) => group.agents.includes(agent.toLowerCase()))
  const rules = (own.length ? own : groups.filter((group) => group.agents.includes('*'))).flatMap((g) => g.rules)
  let best: Rule | null = null
  for (const rule of rules) {
    // An empty Disallow allows everything; an empty Allow says nothing.
    if (!rule.path || !matches(rule.path, path)) continue
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) {
      best = rule
    }
  }
  return best?.allow ?? true
}
