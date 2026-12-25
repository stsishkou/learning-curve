import { expect, test } from 'vitest'

import type { SessionNote } from './note'
import { recallFor, questionsOf, withRecall } from './recall'
import { planOf, session } from './testing'

const plan = planOf([
  session('t1', 'Tools (1/1)', '2026-12-08T18:00'),
  session('r1', 'Повтор: Tools (1/3)', '2026-12-09T10:00', { kind: 'review' }),
  session('r2', 'Повтор: Tools (2/3)', '2026-12-11T10:00', { kind: 'review' }),
  session('r3', 'Повтор: Tools (3/3)', '2026-12-15T10:00', { kind: 'review' }),
  session('n1', 'Agents (1/2)', '2026-12-16T18:00'),
  session('n2', 'Agents (2/2)', '2026-12-17T18:00'),
])

const MARKDOWN = [
  '## Questions',
  '',
  '- What does a tool schema hold?',
  '  Name, description and the arguments as JSON Schema.',
  '- Why one tool per action?',
  '→ The model picks by description.',
  '',
  '## Key notes',
  '',
  '- ? Who calls the tool, the model or the runtime?',
  '  → The runtime does.',
].join('\n')

const written: SessionNote = {
  key: 't1',
  markdown: MARKDOWN,
  created: '2026-12-08T16:00:00.000Z',
  updated: '2026-12-08T16:30:00.000Z',
  revision: 1,
}

const ask = (notes: SessionNote, uid: string) => recallFor(plan, new Map([[notes.key, notes]]), uid)
const texts = (notes: SessionNote, uid: string) => ask(notes, uid).map((q) => q.text)
const press = (notes: SessionNote, uid: string, id: string, verdict: 'got' | 'again') =>
  withRecall(notes, id, { at: plan.events.find((e) => e.uid === uid)?.start ?? '', verdict })

test('a question in a note shows in the module’s next review, rests after got it, returns after again, and retires after the last review', () => {
  expect(questionsOf(MARKDOWN)).toEqual([
    {
      id: 'What does a tool schema hold?',
      text: 'What does a tool schema hold?',
      answer: 'Name, description and the arguments as JSON Schema.',
    },
    { id: 'Why one tool per action?', text: 'Why one tool per action?', answer: 'The model picks by description.' },
    {
      id: 'Who calls the tool, the model or the runtime?',
      text: 'Who calls the tool, the model or the runtime?',
      answer: 'The runtime does.',
    },
  ])
  const [first, second, third] = questionsOf(MARKDOWN).map((q) => q.id)
  if (!first || !second || !third) throw new Error('three questions')

  expect(texts(written, 'r1')).toHaveLength(3)
  expect(texts(written, 'r3')).toHaveLength(3)
  expect(texts(written, 'n1')).toHaveLength(3)
  expect(texts(written, 'n2')).toEqual([])

  const gotFirst = press(press(written, 'r1', first, 'got'), 'r1', second, 'again')
  expect(ask(gotFirst, 'r1').map((q) => q.answered)).toEqual(['got', 'again', null])
  expect(texts(gotFirst, 'r2')).toHaveLength(3)

  const gotAgain = press(press(gotFirst, 'r2', first, 'got'), 'r2', second, 'got')
  expect(texts(gotAgain, 'r2')).toHaveLength(3)
  expect(texts(gotAgain, 'r1')).toHaveLength(1)
  expect(texts(gotAgain, 'r3')).toHaveLength(3)

  const last = press(press(gotAgain, 'r3', first, 'got'), 'r3', second, 'again')
  expect(texts(last, 'r3')).toHaveLength(3)
  expect(texts(last, 'n1')).toEqual(['Why one tool per action?', 'Who calls the tool, the model or the runtime?'])
  expect(texts(last, 'n2')).toEqual([])
  expect(texts(last, 'r2').filter((t) => t.startsWith('What'))).toEqual([])
  expect(texts(press(last, 'n1', second, 'got'), 'n1')).toHaveLength(2)
})
