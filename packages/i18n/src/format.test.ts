import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import en from '../messages/en.json'
import es from '../messages/es.json'
import ru from '../messages/ru.json'
import { dowShort, fmtDay, fmtDirection, fmtFactor, fmtHours, fmtRatio, fmtShort } from './format'
import { m } from './paraglide/messages.js'
import { overwriteGetLocale } from './paraglide/runtime.js'

const MONTHS = Array.from({ length: 12 }, (_month, i) => i)
/** 10 Jan … 10 Dec 2026 as wall-clock ms */
const tenths = MONTHS.map((month) => Date.UTC(2026, month, 10))
/** 1 Jan … 1 Dec 2026 */
const firsts = MONTHS.map((month) => Date.UTC(2026, month, 1))
/** Sunday 22 Nov … Saturday 28 Nov 2026 */
const week = Array.from({ length: 7 }, (_day, i) => Date.UTC(2026, 10, 22 + i))

describe('dates', () => {
  test('read in Russian with the short month and the weekday capitalized, without dots', () => {
    overwriteGetLocale(() => 'ru')
    expect(tenths.map(fmtDay)).toEqual([
      'Сб, 10 янв',
      'Вт, 10 февр',
      'Вт, 10 мар',
      'Пт, 10 апр',
      'Вс, 10 мая',
      'Ср, 10 июн',
      'Пт, 10 июл',
      'Пн, 10 авг',
      'Чт, 10 сент',
      'Сб, 10 окт',
      'Вт, 10 нояб',
      'Чт, 10 дек',
    ])
    expect(firsts.map(fmtShort)).toEqual([
      '1 янв',
      '1 февр',
      '1 мар',
      '1 апр',
      '1 мая',
      '1 июн',
      '1 июл',
      '1 авг',
      '1 сент',
      '1 окт',
      '1 нояб',
      '1 дек',
    ])
    expect(week.map(dowShort)).toEqual(['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'])
  })

  test('read in English with the month first', () => {
    overwriteGetLocale(() => 'en')
    expect(tenths.map(fmtDay)).toEqual([
      'Sat, Jan 10',
      'Tue, Feb 10',
      'Tue, Mar 10',
      'Fri, Apr 10',
      'Sun, May 10',
      'Wed, Jun 10',
      'Fri, Jul 10',
      'Mon, Aug 10',
      'Thu, Sep 10',
      'Sat, Oct 10',
      'Tue, Nov 10',
      'Thu, Dec 10',
    ])
    expect(firsts.map(fmtShort)).toEqual([
      'Jan 1',
      'Feb 1',
      'Mar 1',
      'Apr 1',
      'May 1',
      'Jun 1',
      'Jul 1',
      'Aug 1',
      'Sep 1',
      'Oct 1',
      'Nov 1',
      'Dec 1',
    ])
    expect(week.map(dowShort)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
  })

  test('read in Spanish with the weekday capitalized', () => {
    overwriteGetLocale(() => 'es')
    expect(tenths.map(fmtDay)).toEqual([
      'Sáb, 10 ene',
      'Mar, 10 feb',
      'Mar, 10 mar',
      'Vie, 10 abr',
      'Dom, 10 may',
      'Mié, 10 jun',
      'Vie, 10 jul',
      'Lun, 10 ago',
      'Jue, 10 sept',
      'Sáb, 10 oct',
      'Mar, 10 nov',
      'Jue, 10 dic',
    ])
    expect(firsts.map(fmtShort)).toEqual([
      '1 ene',
      '1 feb',
      '1 mar',
      '1 abr',
      '1 may',
      '1 jun',
      '1 jul',
      '1 ago',
      '1 sept',
      '1 oct',
      '1 nov',
      '1 dic',
    ])
    expect(week.map(dowShort)).toEqual(['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'])
  })
})

/**
 * Safari and the desktop window format with Apple's ICU, which writes the Russian «10 марта», «1 июня», «1 июля» and
 * «Вт» where Node's and Chromium's write «10 мар.», «1 июн.», «1 июл.» and «вт».
 */
class AppleDateTimeFormat extends Intl.DateTimeFormat {
  override format(date?: Date | number): string {
    return this.formatToParts(date)
      .map((part) => part.value)
      .join('')
  }

  override formatToParts(date?: Date | number): Intl.DateTimeFormatPart[] {
    const { locale, day } = this.resolvedOptions()
    const genitive: Record<string, string> = { 'мар.': 'марта', 'июн.': 'июня', 'июл.': 'июля' }
    return super.formatToParts(date).map((part) => {
      if (locale !== 'ru') return part
      if (part.type === 'weekday') return { ...part, value: part.value.charAt(0).toUpperCase() + part.value.slice(1) }
      if (part.type === 'month' && day) return { ...part, value: genitive[part.value] ?? part.value }
      return part
    })
  }
}

describe('dates in another engine', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  test("are the same text whatever the engine's own month and weekday names", async () => {
    vi.stubGlobal('Intl', Object.create(Intl, { DateTimeFormat: { value: AppleDateTimeFormat } }))
    vi.resetModules()
    const runtime = await import('./paraglide/runtime.js')
    const format = await import('./format')
    runtime.overwriteGetLocale(() => 'ru')
    const march = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    expect(march.format(tenths[2])).toBe('10 марта')
    expect([2, 5, 6].map((month) => format.fmtDay(tenths[month] ?? 0))).toEqual([
      'Вт, 10 мар',
      'Ср, 10 июн',
      'Пт, 10 июл',
    ])
    expect([2, 5, 6].map((month) => format.fmtShort(firsts[month] ?? 0))).toEqual(['1 мар', '1 июн', '1 июл'])
    expect(week.map(format.dowShort)).toEqual(['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'])
  })
})

describe('fmtRatio', () => {
  beforeEach(() => overwriteGetLocale(() => 'en'))

  test('reads a ratio as the factor and how much longer or shorter that is', () => {
    expect(fmtRatio(1.25)).toBe('×1.25 · 25% longer')
    expect(fmtRatio(0.8)).toBe('×0.80 · 20% shorter')
  })

  test('says "as planned" once the difference rounds to none', () => {
    expect(fmtRatio(1.004)).toBe('×1.00 · as planned')
  })

  test('gives the factor two decimals at most', () => {
    expect(fmtRatio(1.3333)).toBe('×1.33 · 33% longer')
    expect(fmtFactor(1.3333)).toBe('×1.33')
  })

  test('writes the numbers the way the language does', () => {
    overwriteGetLocale(() => 'ru')
    expect(fmtRatio(1.25)).toBe('×1,25 · на 25\u00a0% дольше')
  })
})

describe('fmtDirection', () => {
  test('points up for a time longer than its plan and down for a shorter one', () => {
    expect(fmtDirection(1.25)).toBe('▲')
    expect(fmtDirection(0.8)).toBe('▼')
  })

  test('shows nothing where the ratio reads as planned', () => {
    expect(fmtDirection(1.004)).toBe('')
    expect(fmtDirection(1)).toBe('')
  })
})

describe('a number and its unit', () => {
  afterEach(() => overwriteGetLocale(() => 'ru'))

  // A tile's line breaks where it must, never between «−30» and «h».
  test('stay on one line in every language: the hours and the days take a no-break space', () => {
    for (const [locale, hour, day] of [
      ['ru', '−30\u00a0ч', '5\u00a0дн.'],
      ['en', '−30\u00a0h', '5\u00a0d'],
      ['es', '−30\u00a0h', '5\u00a0d'],
    ] as const) {
      overwriteGetLocale(() => locale)
      expect(`−${fmtHours(30)}`).toBe(hour)
      expect(m.dash_days({ count: 5 })).toBe(day)
    }
  })

  test('no message parts a number from its unit of time, or from a percent sign, with a breaking space', () => {
    const units = [
      'ч час часа часов часами мин минут минуты минуту секунд секунды',
      'д дн день дня дней нед неделя недели недель неделю',
      'h hour hours min minute minutes second seconds d day days wk week weeks',
      'hora horas minuto minutos segundo segundos día días sem semana semanas %',
    ].flatMap((words) => words.split(' '))
    // A digit, or a placeholder a number fills, then a plain space and a whole unit: «{count} дн.», «4 hours», «95 %»
    const parted = new RegExp(`(?:\\d|\\{\\w+\\}) (?:${units.join('|')})(?![\\p{L}\\d])`, 'u')
    for (const messages of [ru, en, es]) {
      const found = Object.entries(messages)
        .filter(([, value]) => parted.test(JSON.stringify(value)))
        .map(([key]) => key)
      expect(found).toEqual([])
    }
  })
})
