import { expect, test } from 'vitest'

import { appendTo, noteHeading, noteLine, sectionOf, writeIn } from './sections'

test('an append to an empty note makes its section in the language asked for', () => {
  expect(appendTo('', 'done', '- 18:42 ran it', 'en')).toBe('## Done\n\n- 18:42 ran it\n')
  expect(appendTo('', 'next', '- с §4', 'ru')).toBe('## Дальше\n\n- с §4\n')
})

test('a second append lands under the last line of its section, not after the next one', () => {
  const note = '## Done\n\n- 18:00 a\n\n## Next\n\n- start §4\n'
  expect(appendTo(note, 'done', '- 18:42 b', 'en')).toBe('## Done\n\n- 18:00 a\n- 18:42 b\n\n## Next\n\n- start §4\n')
})

test('a heading in another language or case takes the append', () => {
  expect(appendTo('## next\n', 'next', '- x', 'ru')).toBe('## next\n\n- x\n')
  expect(appendTo('## Дальше\n\n- a\n', 'next', '- b', 'en')).toBe('## Дальше\n\n- a\n- b\n')
  expect(appendTo('## Siguiente   \r\n- a', 'next', '- b', 'en')).toBe('## Siguiente   \n- a\n- b\n')
})

test('a missing section goes before the next one of the template, in the note’s own language', () => {
  const note = '## Сделано\n\n- a\n\n## Ресурсы\n\n- <https://x.dev>\n'
  expect(appendTo(note, 'next', '- n', 'en')).toBe(
    '## Сделано\n\n- a\n\n## Дальше\n\n- n\n\n## Ресурсы\n\n- <https://x.dev>\n',
  )
})

test('a missing section with nothing after it in the template goes at the end, after free text', () => {
  expect(appendTo('Just a thought', 'resources', '- <https://x.dev>', 'en')).toBe(
    'Just a thought\n\n## Resources\n\n- <https://x.dev>\n',
  )
})

test('an empty section between two others is filled in place', () => {
  expect(appendTo('## Done\n\n## Next\n- n\n', 'done', '- d', 'en')).toBe('## Done\n\n- d\n\n## Next\n- n\n')
})

test('a section reads up to the next heading of its level and keeps its own subheadings', () => {
  const note = 'Intro\n\n## Key notes\n\n- one\n\n### Detail\n- two\n\n## Next\n\n- go on\n'
  expect(sectionOf(note, 'key')).toBe('- one\n\n### Detail\n- two')
  expect(sectionOf(note, 'next')).toBe('- go on')
  expect(sectionOf(note, 'questions')).toBe('')
  expect(sectionOf('# Title\n## Ideas clave\nuno\n# Other\nx', 'key')).toBe('uno')
})

test('every section has a heading in each language', () => {
  expect(noteHeading('key', 'en')).toBe('Key notes')
  expect(noteHeading('key', 'ru')).toBe('Главное')
  expect(noteHeading('key', 'es')).toBe('Ideas clave')
})

const at = Date.UTC(2026, 11, 9, 15, 42)

test('a line for Done carries the Minsk time', () => {
  expect(noteLine('done', ' ran the notebook ', at)).toBe('- 18:42 ran the notebook')
})

test('a line for Resources makes a link of an address, titled when a title is given', () => {
  expect(noteLine('resources', 'https://hf.co/docs/trainer', at)).toBe('- <https://hf.co/docs/trainer>')
  expect(noteLine('resources', 'https://hf.co/docs/trainer', at, 'Trainer [docs]')).toBe(
    '- [Trainer \\[docs\\]](https://hf.co/docs/trainer)',
  )
  expect(noteLine('resources', 'https://x.dev/a_(b)', at, 'X')).toBe('- [X](<https://x.dev/a_(b)>)')
  expect(noteLine('resources', 'see the docs', at)).toBe('- see the docs')
})

test('a line of several lines keeps them under one item', () => {
  expect(noteLine('key', 'first\nsecond\r\nthird', at)).toBe('- first\n  second\n  third')
})

test('a blank line is no line', () => {
  expect(noteLine('next', '  \n ', at)).toBe('')
})

test('writing in a section opens a new item at its end, making the section when the note has none', () => {
  expect(writeIn('', 'key', 'en')).toEqual({ markdown: '## Key notes\n\n- \n', at: 16 })
  const note = '## Done\n\n- a\n\n## Next\n\n- b\n'
  const done = writeIn(note, 'done', 'en')
  expect(done.markdown).toBe('## Done\n\n- a\n- \n\n## Next\n\n- b\n')
  expect(done.markdown.slice(0, done.at)).toBe('## Done\n\n- a\n- ')
})
