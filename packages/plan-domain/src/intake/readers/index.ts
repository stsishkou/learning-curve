import { shareTotal } from '../draft'
import type { IntakeAddress } from '../providers'
import { readDeepLearningAi } from './deeplearning-ai'
import { readGoogleSkills } from './google-skills'
import { readHuggingFace } from './hugging-face'
import { readMicrosoftLearn } from './microsoft-learn'
import type { FetchedPages, ReadStep } from './step'

export type { FetchedPages, ReadStep } from './step'

/**
 * One step of reading a course: given the pages fetched so far, the addresses still needed, the draft, or that the
 * pages hold no course. Pure: the caller fetches, checks robots and calls again.
 */
export function readCourse(address: IntakeAddress, pages: FetchedPages): ReadStep {
  const step = readerStep(address, pages)
  return 'draft' in step ? { draft: shareTotal(step.draft) } : step
}

function readerStep(address: IntakeAddress, pages: FetchedPages): ReadStep {
  switch (address.provider) {
    case 'deeplearning-ai':
      return readDeepLearningAi(address.link, pages)
    case 'hugging-face':
      return readHuggingFace(address.link, address.course, pages)
    case 'microsoft-learn':
      return readMicrosoftLearn(address.link, address.locale, address.slug, pages)
    case 'google-skills':
      return readGoogleSkills(address.link, address.kind, pages)
    default:
      return address satisfies never
  }
}
