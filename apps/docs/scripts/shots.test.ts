import assert from 'node:assert/strict'
import { test } from 'node:test'

import { pictureProblems, shotNames } from '../src/content/shot-names.ts'

void test('shotNames pairs the light and the dark file of a picture', () => {
  assert.deepEqual(shotNames(['./shots/mac-menu-light.png', './shots/mac-menu-dark.png', './shots/manifest.json']), {
    names: ['mac-menu'],
    incomplete: [],
  })
  assert.deepEqual(shotNames(['a-light.png', 'b-dark.png', 'b-light.png']), { names: ['b'], incomplete: ['a'] })
})

void test('pictureProblems names a picture with a file or its manifest entry missing', () => {
  const files = ['a-light.png', 'a-dark.png', 'b-light.png', 'c-light.png', 'c-dark.png']
  const manifest = [{ name: 'a' }, { name: 'b' }]
  assert.deepEqual(pictureProblems('mac-app', ['a'], files, manifest), [])
  assert.deepEqual(pictureProblems('mac-app', ['b', 'c', 'd'], files, manifest), [
    'mac-app: picture b lacks its light or its dark file',
    'mac-app: picture c is not in content/shots/manifest.json',
    'mac-app: no picture "d" in content/shots',
  ])
})
