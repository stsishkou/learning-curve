import { expect, test } from 'vitest'

import { intakeCourses, intakePages, itemAt } from '../fixtures'
import { robotsAllow } from './robots'

const robots = (host: string) => intakePages[`https://${host}/robots.txt`]?.body ?? ''

test('robots decides by the longest matching rule for learning-curve, else *, Allow on a tie (IN-robots)', () => {
  const text = [
    'User-agent: *',
    'Disallow: /courses/',
    'Allow: /courses/open/',
    '',
    'User-agent: other',
    'Disallow: /',
  ].join('\n')
  expect(robotsAllow(text, 'https://x.test/courses/a')).toBe(false)
  expect(robotsAllow(text, 'https://x.test/courses/open/a')).toBe(true)
  expect(robotsAllow(text, 'https://x.test/about')).toBe(true)
  expect(robotsAllow('User-agent: *\nDisallow: /a\nAllow: /a', 'https://x.test/a/b')).toBe(true)

  const own = 'User-agent: *\nAllow: /\n\nUser-agent: Learning-Curve\nUser-agent: helper\nDisallow: /private'
  expect(robotsAllow(own, 'https://x.test/private/page')).toBe(false)
  expect(robotsAllow(own, 'https://x.test/public')).toBe(true)
  expect(robotsAllow('User-agent: *\nDisallow:', 'https://x.test/a')).toBe(true)
  expect(robotsAllow('', 'https://x.test/a')).toBe(true)

  const wild = 'User-agent: *\nDisallow: /*/start$\nDisallow: /api/*?*sort='
  expect(robotsAllow(wild, 'https://x.test/focus/1/start')).toBe(false)
  expect(robotsAllow(wild, 'https://x.test/focus/1/started')).toBe(true)
  expect(robotsAllow(wild, 'https://x.test/api/list?page=2&sort=new')).toBe(false)
})

test('the four providers allow the pages their readers read, and partner.skills.google allows nothing', () => {
  for (const course of Object.values(intakeCourses))
    expect(robotsAllow(robots(new URL(course).host), course)).toBe(true)
  const catalog = itemAt(Object.keys(intakePages).filter((url) => url.includes('/api/catalog/')))
  expect(robotsAllow(robots('learn.microsoft.com'), catalog)).toBe(true)
  expect(robotsAllow(robots('learn.microsoft.com'), 'https://learn.microsoft.com/api/attachments/x')).toBe(false)
  expect(robotsAllow(robots('www.skills.google'), 'https://www.skills.google/api/courses')).toBe(false)
  expect(robotsAllow(robots('partner.skills.google'), 'https://partner.skills.google/course_templates/536')).toBe(false)
})
