/** The course sites whose pages the server reads. */
export type IntakeProviderId = 'deeplearning-ai' | 'hugging-face' | 'microsoft-learn' | 'google-skills'

/** What a site's terms say about a program reading its pages, as read on a day. */
export interface TermsRecord {
  /** Where the terms were read */
  url: string
  /** The day they were read, `YYYY-MM-DD` */
  read: string
  /** The words that decide, quoted, or why none forbid it */
  says: string
}

export interface IntakeProvider {
  id: IntakeProviderId
  /** The site's name as people say it */
  name: string
  hosts: readonly string[]
  /** The address kind its reader takes, for the refusal of any other page of the site */
  takes: string
  terms: TermsRecord
}

const READ = '2026-12-05'

/**
 * The providers whose robots and terms both allow a program to read a course page, the ruling of 14 Dec (D11), from
 * `docs/course-intake-research.md` §6. Robots is still read for every address.
 */
export const INTAKE_PROVIDERS: readonly IntakeProvider[] = [
  {
    id: 'deeplearning-ai',
    name: 'DeepLearning.AI',
    hosts: ['learn.deeplearning.ai', 'www.deeplearning.ai', 'deeplearning.ai'],
    takes: 'learn.deeplearning.ai/courses/…',
    terms: {
      url: 'https://www.deeplearning.ai/terms-of-use/',
      read: READ,
      says: 'A "limited, personal and revocable right to use the Service for Your personal, non-commercial purposes"; no clause on automated access.',
    },
  },
  {
    id: 'hugging-face',
    name: 'Hugging Face Learn',
    hosts: ['huggingface.co'],
    takes: 'huggingface.co/learn/…',
    terms: { url: 'https://huggingface.co/terms-of-service', read: READ, says: 'No clause on automated access.' },
  },
  {
    id: 'microsoft-learn',
    name: 'Microsoft Learn',
    hosts: ['learn.microsoft.com'],
    takes: 'learn.microsoft.com/…/training/paths/…',
    terms: {
      url: 'https://learn.microsoft.com/en-us/legal/microsoft-apis/terms-of-use',
      read: READ,
      says: 'The Catalog API "is publicly available and offered under the term of the Microsoft APIs Terms of Use", which allow copies "as necessary to enable an intended usage scenario".',
    },
  },
  {
    id: 'google-skills',
    name: 'Google Skills',
    hosts: ['www.skills.google', 'skills.google', 'partner.skills.google'],
    takes: 'skills.google/course_templates/… or /paths/…',
    terms: {
      url: 'https://policies.google.com/terms?hl=en',
      read: READ,
      says: 'Forbids "using automated means to access content … in violation of the machine-readable instructions on our web pages (for example, robots.txt files…)": robots decides.',
    },
  },
]

/** A site whose terms forbid a program to read it, named so the refusal can say so. */
export interface KnownRefusal {
  name: string
  /** Its hosts; a subdomain of one counts too */
  domains: readonly string[]
  terms: TermsRecord
}

/** Sites whose terms forbid automated access, read on 2026-12-05 (`docs/course-intake-research.md` §6). */
export const KNOWN_REFUSALS: readonly KnownRefusal[] = [
  {
    name: 'Coursera',
    domains: ['coursera.org'],
    terms: {
      url: 'https://www.coursera.org/about/terms',
      read: READ,
      says: 'Forbids "any form of content, data, or text scraping … through manual, mechanical, or automated means".',
    },
  },
  {
    name: 'edX',
    domains: ['edx.org'],
    terms: {
      url: 'https://www.edx.org/edx-terms-service',
      read: READ,
      says: 'Forbids use "through the use of any engine, software, tool, agent, device, or mechanism (including spiders, robots, crawlers…)".',
    },
  },
  {
    name: 'LinkedIn Learning',
    domains: ['linkedin.com'],
    terms: {
      url: 'https://www.linkedin.com/legal/user-agreement',
      read: READ,
      says: 'Forbids software, scripts or robots "to scrape or copy the Services"; robots.txt disallows everything.',
    },
  },
  {
    name: 'Codecademy',
    domains: ['codecademy.com'],
    terms: {
      url: 'https://www.codecademy.com/terms',
      read: READ,
      says: 'Forbids copying any part of the Service "by any automated or non-automated \'scraping\'".',
    },
  },
  {
    name: 'freeCodeCamp',
    domains: ['freecodecamp.org'],
    terms: {
      url: 'https://www.freecodecamp.org/news/terms-of-service/',
      read: READ,
      says: '"You may not automate access to the website … with a web crawler … or other computer program that is not a web browser."',
    },
  },
  {
    name: 'AWS Skill Builder',
    domains: ['skillbuilder.aws'],
    terms: {
      url: 'https://aws.amazon.com/terms/',
      read: READ,
      says: 'The licence "does not include … any use of data mining, robots, or similar data gathering and extraction tools".',
    },
  },
]

/** A course address a reader takes: where reading starts and what it keys on. */
export type IntakeAddress =
  | { provider: 'deeplearning-ai'; link: string; slug: string }
  | { provider: 'hugging-face'; link: string; course: string }
  | { provider: 'microsoft-learn'; link: string; locale: string; slug: string }
  | { provider: 'google-skills'; link: string; kind: 'course' | 'path' }

/** Why an address is not read, before anything is fetched. */
export type AddressRefusal =
  /** Not a web address at all */
  | 'invalid'
  /** A site whose terms forbid a program to read it */
  | 'terms'
  /** A site whose terms nobody read: not on the list */
  | 'unknown-site'
  /** A provider's page that is not a course page its reader knows */
  | 'page'

export type AddressAnswer =
  | { ok: true; address: IntakeAddress; provider: IntakeProvider }
  | { ok: false; reason: AddressRefusal; host: string; provider: string | null; takes?: string | undefined }

const providerOf = (id: IntakeProviderId): IntakeProvider | undefined => INTAKE_PROVIDERS.find((p) => p.id === id)

const within = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`)

function courseAddress(url: URL, id: IntakeProviderId): IntakeAddress | null {
  const host = url.hostname
  const path = url.pathname
  switch (id) {
    case 'deeplearning-ai': {
      const own = host === 'learn.deeplearning.ai' ? /^\/courses\/([\w-]+)/.exec(path) : null
      const site = host === 'learn.deeplearning.ai' ? null : /^\/(?:short-courses|courses)\/([\w-]+)/.exec(path)
      const slug = own?.[1] ?? site?.[1]
      return slug ? { provider: id, slug, link: `https://learn.deeplearning.ai/courses/${slug}` } : null
    }
    case 'hugging-face': {
      const [, course] = /^\/learn\/([\w-]+)(?:\/|$)/.exec(path) ?? []
      return course ? { provider: id, course, link: `https://huggingface.co${path.replace(/\/$/, '')}` } : null
    }
    case 'microsoft-learn': {
      const [, locale, slug] = /^\/([a-z]{2}-[a-z]{2})\/training\/paths\/([\w-]+)\/?$/i.exec(path) ?? []
      if (!locale || !slug) return null
      const lower = locale.toLowerCase()
      return { provider: id, locale: lower, slug, link: `https://learn.microsoft.com/${lower}/training/paths/${slug}/` }
    }
    case 'google-skills': {
      const [, course] = /^\/(?:paths\/\d+\/)?course_templates\/(\d+)\/?$/.exec(path) ?? []
      if (course) return { provider: id, kind: 'course', link: `https://${host}/course_templates/${course}` }
      const [, track] = /^\/paths\/(\d+)\/?$/.exec(path) ?? []
      return track ? { provider: id, kind: 'path', link: `https://${host}/paths/${track}` } : null
    }
    default:
      return id satisfies never
  }
}

/**
 * Where a pasted course address is read, or why it is not: only a provider's course page (IN-sites-list), a site
 * whose terms forbid it named as such (IN-sites-terms), any other page of a provider refused with the kind it takes
 * (IN-page-kind). An `http:` address is read as `https:`.
 */
/** The longest address read */
export const MAX_ADDRESS = 2048

export function intakeAddress(raw: string): AddressAnswer {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > MAX_ADDRESS) return { ok: false, reason: 'invalid', host: '', provider: null }
  let url: URL
  try {
    // An address copied without its scheme, as a browser's bar shows it, is a web page.
    url = new URL(/^[a-z][\d+.a-z-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return { ok: false, reason: 'invalid', host: '', provider: null }
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  // Browsers differ on what a host may hold (Chromium escapes a space where Node refuses it), so a name is checked here.
  const named = /^[\da-z-]+(?:\.[\da-z-]+)+$/.test(host)
  if (!named || (url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) {
    return { ok: false, reason: 'invalid', host, provider: null }
  }
  url.protocol = 'https:'
  const provider = INTAKE_PROVIDERS.find((p) => p.hosts.includes(host))
  if (provider) {
    const address = courseAddress(url, provider.id)
    const known = providerOf(provider.id)
    if (address && known) return { ok: true, address, provider: known }
    return { ok: false, reason: 'page', host, provider: provider.name, takes: provider.takes }
  }
  const refusal = KNOWN_REFUSALS.find((site) => site.domains.some((domain) => within(host, domain)))
  if (refusal) return { ok: false, reason: 'terms', host, provider: refusal.name }
  return { ok: false, reason: 'unknown-site', host, provider: null }
}
