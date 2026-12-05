import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PINNED_COMMIT } from '@lc/docs-contract'

import { pinOfProse } from '../mdx.config.ts'

void test("prose is read at its chapter's commit, and a page that is no chapter at the pinned one", () => {
  assert.equal(pinOfProse('/x/content/en/shipping.mdx'), PINNED_COMMIT)
  assert.equal(pinOfProse('/x/content/en/integration.mdx'), PINNED_COMMIT)
  assert.equal(pinOfProse(''), PINNED_COMMIT)
})
