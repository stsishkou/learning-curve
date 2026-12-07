import { expect, test } from 'vitest'

import { markLines } from './mark-lines'

const upper = (line: string) => line.toUpperCase()

test('the line with the caret is changed and the caret ends it', () => {
  const text = 'intro\nfinal\nrecap'
  const caret = text.indexOf('nal')
  expect(markLines(text, caret, caret, upper)).toEqual({ text: 'intro\nFINAL\nrecap', start: 11, end: 11 })
})

test('every line a selection touches is changed and stays selected', () => {
  const text = 'intro\nfinal\nrecap'
  expect(markLines(text, 2, text.indexOf('nal'), upper)).toEqual({ text: 'INTRO\nFINAL\nrecap', start: 0, end: 11 })
})

test('a selection that ends where a line starts leaves that line alone', () => {
  const text = 'intro\nfinal'
  expect(markLines(text, 0, text.indexOf('final'), upper).text).toBe('INTRO\nfinal')
})

test('a caret on the last line, and an empty text, are handled', () => {
  expect(markLines('intro\nfinal', 11, 11, upper)).toEqual({ text: 'intro\nFINAL', start: 11, end: 11 })
  expect(markLines('', 0, 0, upper)).toEqual({ text: '', start: 0, end: 0 })
})
