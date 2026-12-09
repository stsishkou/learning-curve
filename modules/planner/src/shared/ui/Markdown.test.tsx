import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'

import { MarkdownText } from './Markdown'

const html = (text: string) => renderToStaticMarkup(<MarkdownText text={text} />)

test('Markdown is formatted, and a single newline is a line break', () => {
  expect(html('**bold**')).toContain('<strong>bold</strong>')
  expect(html('one\ntwo')).toMatch(/one<br\/?>\s*two/)
  expect(html('## Done\n\n- a')).toContain('<h4')
})

test('a bare address is a link that opens in a new tab', () => {
  const out = html('see https://hf.co/docs')
  expect(out).toContain('href="https://hf.co/docs"')
  expect(out).toContain('target="_blank"')
  expect(out).toContain('rel="noreferrer"')
})

test('HTML in the text stays text, and a script link has no address', () => {
  expect(html('<script>alert(1)</script>')).toContain('&lt;script&gt;')
  expect(html('<img src=x onerror=alert(1)>')).not.toContain('<img')
  expect(html('[x](javascript:alert(1))')).not.toContain('javascript:')
})

test('a task list keeps its boxes', () => {
  expect(html('- [x] read\n- [ ] run')).toContain('type="checkbox"')
})
