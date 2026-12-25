#!/usr/bin/env node
// Checks the guide-coverage skill against the repository and the guide's catalogue, and fails on:
// - a path or a chapter the map names that does not exist;
// - a chapter of the catalogue that no row of the map names, or that builds a feature under a row which does not
//   name it;
// - a row with no chapter and no story in untold.md;
// - a pinned commit this clone does not have.
// It also notes, without failing, the projects no row covers and the commits since the guide's pinned commit, by
// area: what the guide has not seen yet; and the pictures whose views changed since they were made, or differ at the
// pin of the chapter that shows them.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  groupByRow,
  mapProblems,
  missingChapters,
  parseMap,
  parseUntold,
  stalePictures,
  uncovered,
} from './lib.mjs'

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: skill, encoding: 'utf8' }).trim()

const { CHAPTERS, PINNED_COMMIT } = await import(
  pathToFileURL(join(root, 'packages/docs-contract/src/catalog.ts')).href
)

const problems = []
const notes = []

const rows = parseMap(readFileSync(join(skill, 'coverage.md'), 'utf8'))
const untold = parseUntold(readFileSync(join(skill, 'untold.md'), 'utf8'))

problems.push(
  ...mapProblems(rows, {
    chapterIds: CHAPTERS.map((chapter) => chapter.id),
    exists: (path) => existsSync(join(root, path)),
    untold,
  }),
  ...missingChapters(rows, CHAPTERS),
)

const projects = ['apps', 'modules', 'packages'].flatMap((group) =>
  readdirSync(join(root, group))
    .filter((name) => statSync(join(root, group, name)).isDirectory())
    .map((name) => `${group}/${name}`),
)
for (const project of uncovered(rows, projects)) notes.push(`no row of the map covers ${project}`)

function commitsSince(sha) {
  try {
    const log = execFileSync('git', ['log', '--name-only', '--format=%x00%H', `${sha}..HEAD`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
    })
    return log
      .split('\0')
      .slice(1)
      .map((entry) => ({ files: entry.split('\n').slice(1).filter(Boolean) }))
  } catch {
    return null
  }
}

const commits = commitsSince(PINNED_COMMIT)
if (commits === null) problems.push(`the pinned commit ${PINNED_COMMIT} is not in this clone`)
else if (commits.length > 0) {
  const { counts, unmapped } = groupByRow(rows, commits)
  const lines = counts
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ area, count }) => `\n      ${String(count).padStart(4)}  ${area}`)
  notes.push(
    `${commits.length} commit(s) since ${PINNED_COMMIT.slice(0, 7)}; by area:${lines.join('')}\n      ${String(unmapped).padStart(4)}  unmapped`,
  )
}

const quiet = { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
const manifest = JSON.parse(readFileSync(join(root, 'apps/docs/src/content/shots/manifest.json'), 'utf8'))
notes.push(
  ...stalePictures(manifest, CHAPTERS, {
    commitsSince(sha, paths) {
      try {
        return Number(execFileSync('git', ['rev-list', '--count', `${sha}..HEAD`, '--', ...paths], quiet).trim())
      } catch {
        return null
      }
    },
    differs(from, to, paths) {
      try {
        execFileSync('git', ['diff', '--quiet', from, to, '--', ...paths], quiet)
        return false
      } catch {
        return true
      }
    },
  }),
)

for (const note of notes) console.log(`note  ${note}`)
for (const problem of problems) console.log(`FAIL  ${problem}`)
console.log(problems.length ? `${problems.length} problem(s)` : `ok: ${rows.length} rows, ${notes.length} note(s)`)
process.exit(problems.length ? 1 : 0)
