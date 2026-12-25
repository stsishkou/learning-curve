import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  featurePath,
  groupByRow,
  mapProblems,
  missingChapters,
  parseMap,
  parseUntold,
  stalePictures,
  touches,
  uncovered,
} from './lib.mjs'

const MAP = `# Coverage

## Map

| Area | Stack | Paths | Chapters | Visuals |
|---|---|---|---|---|
| Guide | React | \`apps/docs\`, \`packages/docs-contract\` | \`docs-remote\` | map |
| Container | Docker | \`compose.yaml\` | none yet | none yet |
| Python API | Python | none yet | none yet | none yet |
`

test('parseMap reads paths and chapters, and none yet as empty', () => {
  assert.deepEqual(parseMap(MAP), [
    {
      area: 'Guide',
      stack: 'React',
      paths: ['apps/docs', 'packages/docs-contract'],
      chapters: ['docs-remote'],
      visuals: 'map',
    },
    { area: 'Container', stack: 'Docker', paths: ['compose.yaml'], chapters: [], visuals: 'none yet' },
    { area: 'Python API', stack: 'Python', paths: [], chapters: [], visuals: 'none yet' },
  ])
})

test('parseMap throws without the table', () => {
  assert.throws(() => parseMap('# Coverage\n'), /no Map table/)
})

test('parseMap reads only the table under Map', () => {
  const two = `${MAP}\n## Other\n\n| Area | Stack | Paths | Chapters | Visuals |\n|---|---|---|---|---|\n| X | Y | none yet | none yet | z |\n`
  assert.equal(parseMap(two).length, 3)
})

test('parseUntold reads the title and the area of each item', () => {
  const text = '## Ranked\n\n- **The planner in a container** (area: Container)\n  Commits: `31397e8`.\n- a note\n'
  assert.deepEqual(parseUntold(text), [{ title: 'The planner in a container', area: 'Container' }])
})

test('touches matches a file, a folder, and not a longer name', () => {
  assert.equal(touches('compose.yaml', 'compose.yaml'), true)
  assert.equal(touches('apps/docs', 'apps/docs/src/router.tsx'), true)
  assert.equal(touches('apps/docs', 'apps/docs-harness/src/main.tsx'), false)
  assert.equal(touches('apps/docs/', 'apps/docs/src/router.tsx'), true)
})

test('mapProblems names a missing path, an unknown chapter, an uncovered chapter and a row with no story', () => {
  const rows = parseMap(MAP)
  const problems = mapProblems(rows, {
    chapterIds: ['docs-remote', 'shipping'],
    exists: (path) => path !== 'compose.yaml',
    untold: [{ area: 'Container' }],
  })
  assert.deepEqual(problems, [
    'Container: names compose.yaml, which does not exist',
    'Python API: no chapter and no story in untold.md',
    'shipping: a chapter of the catalogue that no row of the map names',
  ])
  assert.deepEqual(
    mapProblems([{ ...rows[0], chapters: ['docs-remot'] }], {
      chapterIds: ['docs-remote'],
      exists: () => true,
      untold: [],
    }),
    [
      'Guide: names the chapter docs-remot, which the catalogue does not have',
      'docs-remote: a chapter of the catalogue that no row of the map names',
    ],
  )
})

test('uncovered lists projects no row reaches, in either direction', () => {
  const rows = [{ area: 'Focus', stack: '', paths: ['packages/plan-domain/src/focus'], chapters: [], visuals: '' }]
  assert.deepEqual(uncovered(rows, ['packages/plan-domain', 'apps/apple']), ['apps/apple'])
  assert.deepEqual(uncovered([{ ...rows[0], paths: ['apps'] }], ['apps/apple']), [])
})

test('groupByRow counts a commit once in each row it touches, and the rest as unmapped', () => {
  const rows = parseMap(MAP)
  const commits = [
    { files: ['apps/docs/a.ts', 'apps/docs/b.ts', 'compose.yaml'] },
    { files: ['apps/docs-harness/x.ts'] },
  ]
  assert.deepEqual(groupByRow(rows, commits), {
    counts: [
      { area: 'Guide', count: 1 },
      { area: 'Container', count: 1 },
      { area: 'Python API', count: 0 },
    ],
    unmapped: 1,
  })
})

test('featurePath turns a feature id of the catalogue into its folder', () => {
  assert.equal(featurePath('web/shell'), 'apps/web')
  assert.equal(featurePath('plan-domain'), 'packages/plan-domain')
  assert.equal(featurePath('planner/pages/focus'), 'modules/planner/src/pages/focus')
})

test('missingChapters names a chapter that builds a feature under a row which does not name it', () => {
  const rows = [
    { area: 'Planner', stack: '', paths: ['modules/planner'], chapters: ['timeline'], visuals: '' },
    { area: 'Focus', stack: '', paths: ['modules/planner/src/pages/focus'], chapters: [], visuals: '' },
    { area: 'Rules', stack: '', paths: ['packages/plan-domain/src/focus'], chapters: [], visuals: '' },
  ]
  const chapters = [
    { id: 'timeline', features: ['planner/pages/timeline'] },
    { id: 'planner-grows', features: ['planner/pages/focus', 'planner/pages/focus', 'plan-domain'] },
  ]
  assert.deepEqual(missingChapters(rows, chapters), [
    'Planner: does not name planner-grows, which builds planner/pages/focus',
    'Focus: does not name planner-grows, which builds planner/pages/focus',
  ])
})

test('stalePictures notes a picture whose views changed since it was made, or differ at the pin of its chapter', () => {
  const manifest = [
    { name: 'mac-menu', made: 'aaaaaaa1', sources: ['apps/apple/Mac/MenuBar'] },
    { name: 'mac-timer', made: 'bbbbbbb2', sources: ['apps/apple/Mac/FloatingTimer'] },
    { name: 'mac-label', made: 'ccccccc3', sources: ['apps/apple/Mac/MenuBar'] },
  ]
  const chapters = [
    { id: 'mac-app', pin: 'ddddddd4', pictures: ['mac-menu', 'mac-timer'] },
    { id: 'old', pictures: ['mac-label'] },
  ]
  const git = {
    commitsSince: (sha) => ({ aaaaaaa1: 2, bbbbbbb2: 0, ccccccc3: null })[sha],
    differs: (made, pin) => made === 'bbbbbbb2' && pin === 'ddddddd4',
  }
  assert.deepEqual(stalePictures(manifest, chapters, git), [
    'picture mac-menu: 2 commit(s) since it was made touch what it shows',
    'picture mac-label: its commit ccccccc is not in this clone',
    'picture mac-timer was made at bbbbbbb, not at the pin of mac-app, and what it shows differs between the two',
  ])
})

test('stalePictures has nothing to say about a picture made from the tree its chapter is pinned to', () => {
  const manifest = [{ name: 'mac-menu', made: 'aaaaaaa1', sources: ['apps/apple/Mac/MenuBar'] }]
  const chapters = [{ id: 'mac-app', pin: 'ddddddd4', pictures: ['mac-menu'] }]
  assert.deepEqual(stalePictures(manifest, chapters, { commitsSince: () => 0, differs: () => false }), [])
})
