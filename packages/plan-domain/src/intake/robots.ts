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
      open.agents.push(value.toLowerCase())
    } else if ((key === 'allow' || key === 'disallow') && open) {
      open.rules.push({ allow: key === 'allow', path: value })
    }
  }
  return groups
}

/** Whether a rule's path, with `*` for any characters and a closing `$` for the end, matches `path`. */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$')
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split('*')
    .map((part) => part.replaceAll(/[.+?^${}()|[\]\\]/g, String.raw`\$&`))
    .join('.*')
  return new RegExp(`^${body}${anchored ? '$' : ''}`).test(path)
}

/**
 * Whether `robots.txt` lets `agent` fetch `url` (RFC 9309): the groups naming the agent, else those for `*`; of their
 * rules, the longest path that matches decides, `Allow` on a tie; no rule that matches, or no group, allows it.
 */
export function robotsAllow(text: string, url: string, agent: string = ROBOTS_AGENT): boolean {
  const { pathname, search } = new URL(url)
  const path = `${pathname}${search}`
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
