import type { CourseDraft } from './draft'

/** Why a read did not reach the course's pages: the site's own rules. */
export type IntakeRefusal = 'invalid' | 'terms' | 'unknown-site' | 'robots' | 'page'

/** Why a read that was allowed ended without a draft. */
export type IntakeFailure =
  /** A page did not answer within 10 s */
  | 'timeout'
  /** A page over 5 MB, or a course of more than 8 pages */
  | 'too-large'
  /** No answer, an error status, or a redirect too many */
  | 'unreachable'
  /** The site's robots.txt did not answer, so nothing may be read */
  | 'robots-unreachable'
  /** The pages hold no course list the reader knows */
  | 'no-course'

/** What reading a course address answers. Nothing of it is stored (IN-nothing-stored). */
export type IntakeAnswer =
  | { kind: 'draft'; draft: CourseDraft }
  | {
      kind: 'refused'
      reason: IntakeRefusal
      host: string
      /** The site's name, when it is a provider or a site refused by its terms */
      provider: string | null
      /** For `page`: the kind of address the provider's reader takes */
      takes?: string | undefined
    }
  | { kind: 'failed'; reason: IntakeFailure; host: string }
