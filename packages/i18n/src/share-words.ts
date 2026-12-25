import { m } from './paraglide/messages'
import { baseLocale, isLocale } from './paraglide/runtime'

/**
 * The words a shared calendar shows in place of titles, in the language its owner had when they set it: the calendar
 * is read by somebody else, with no page and no language of its own.
 */
export function shareWords(language: string) {
  const locale = { locale: isLocale(language) ? language : baseLocale }
  return {
    busy: m.share_word_busy({}, locale),
    study: m.share_word_study({}, locale),
    personal: m.share_word_personal({}, locale),
    kinds: {
      holiday: m.day_kind_holiday({}, locale),
      off: m.day_kind_off({}, locale),
      sick: m.day_kind_sick({}, locale),
      vacation: m.day_kind_vacation({}, locale),
      note: m.day_kind_note({}, locale),
      busy: m.share_word_busy({}, locale),
    },
  }
}
