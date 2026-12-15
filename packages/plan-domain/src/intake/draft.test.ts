import { expect, test } from 'vitest'

import { draftText, shareTotal, type CourseDraft, type DraftLesson } from './draft'

const lesson = (title: string, kind: DraftLesson['kind'] = 'study'): DraftLesson => ({
  title,
  link: null,
  minutes: null,
  kind,
})

const draft = (modules: CourseDraft['modules'], totalMinutes: number | null): CourseDraft => ({
  provider: 'google-skills',
  source: 'json-ld',
  link: 'https://www.skills.google/course_templates/1',
  name: 'Курс',
  modules,
  totalMinutes,
  shared: false,
  rate: null,
})

test('a course total is shared among silent modules by their lessons, labs aside, to 5 minutes (IN-shared-total)', () => {
  const silent = draft(
    [
      {
        title: 'A',
        link: null,
        minutes: null,
        lessons: [lesson('a1'), lesson('a2'), lesson('a3'), lesson('lab', 'lab')],
      },
      { title: 'B', link: null, minutes: null, lessons: [lesson('b1')] },
    ],
    100,
  )
  const shared = shareTotal(silent)
  expect(shared.shared).toBe(true)
  expect(shared.modules.map((m) => m.minutes)).toEqual([75, 25])
  expect(draftText(shared)).toBe(
    ['A — 1 ч 15 мин', '  a1', '  a2', '  a3', '  Лаба: lab', 'B — 25 мин', '  b1'].join('\n'),
  )

  expect(shareTotal(draft(silent.modules, null))).toEqual(draft(silent.modules, null))
  const spoken = draft([{ title: 'A', link: null, minutes: 30, lessons: [] }, ...silent.modules.slice(1)], 100)
  expect(shareTotal(spoken).shared).toBe(false)
})
