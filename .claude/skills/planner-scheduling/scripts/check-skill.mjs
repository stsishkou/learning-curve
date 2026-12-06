#!/usr/bin/env node
// Checks the planner-scheduling skill against the repository it describes, and fails on:
// - a repository path named in backticks that does not exist;
// - a leaf that nothing links to;
// - a leaf that has lost the shape set out in SKILL.md, or its Reviewed stamp.
// It also notes, without failing, a leaf grown past its size and drift: the commits since a leaf's Reviewed
// stamp that touch the paths it names, which the leaf has not seen yet.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: skill, encoding: 'utf8' }).trim()

const SHAPE = ['Intent', 'Now', 'Rules that hold', 'Open', 'Trajectory', 'Lessons']
// These span every area, so they keep a shape of their own.
const FREE = new Set(['SKILL.md', 'trajectory.md', 'lessons.md'])
const LONG = 150
const IN_REPO = /^(apps|modules|packages|docs|scripts|\.claude)\//

// Build output, such as `apps/web/.output`, is ignored by git: a fresh checkout or a worktree has none yet.
const ignored = (path) => {
  try {
    execFileSync('git', ['check-ignore', '-q', path], { cwd: root })
    return true
  } catch {
    return false
  }
}

const markdown = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === 'scripts' ? [] : markdown(path)
    return name.endsWith('.md') ? [path] : []
  })

const files = markdown(skill)
const linked = new Set()
const problems = []
const notes = []

for (const file of files) {
  const name = relative(skill, file)
  const text = readFileSync(file, 'utf8')

  for (const [, target] of text.matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)) {
    const to = resolve(dirname(file), target)
    if (existsSync(to)) linked.add(to)
    else problems.push(`${name}: links to ${target}, which does not exist`)
  }

  const paths = new Set()
  for (const [, token] of text.matchAll(/`([^`\s]+)`/g)) {
    // A pattern such as `widgets/{a,b}` or `<project>` names no single path.
    if (!IN_REPO.test(token) || /[{}*<>]/.test(token)) continue
    const path = token.replace(/:\d+(?:-\d+)?$/, '')
    if (existsSync(join(root, path))) paths.add(path)
    else if (!ignored(path)) problems.push(`${name}: names ${path}, which does not exist`)
  }

  const lines = text.split('\n').length
  if (lines > LONG) notes.push(`${name}: ${lines} lines, past ${LONG}; split it by sub-feature`)

  const stamp = text.match(/^Reviewed: (\d{4}-\d{2}-\d{2}) at ([0-9a-f]{7,40})\b/m)
  if (name !== 'SKILL.md' && !stamp) problems.push(`${name}: no "Reviewed: YYYY-MM-DD at <sha>" line`)

  if (!FREE.has(name)) {
    const headings = [...text.matchAll(/^## (.+)$/gm)].map(([, heading]) => heading.trim())
    if (headings.join('|') !== SHAPE.join('|'))
      problems.push(`${name}: its sections are "${headings.join(', ')}", not "${SHAPE.join(', ')}"`)
  }

  if (stamp && paths.size) {
    const [, , sha] = stamp
    try {
      const log = execFileSync('git', ['log', '--oneline', `${sha}..HEAD`, '--', ...paths], {
        cwd: root,
        encoding: 'utf8',
      }).trim()
      if (log) {
        const commits = log.split('\n')
        const shown = commits.slice(0, 8).map((line) => `\n      ${line}`)
        const more = commits.length > 8 ? `\n      … ${commits.length - 8} more` : ''
        notes.push(`${name}: drift, ${commits.length} commit(s) since ${sha} touch its paths${shown.join('')}${more}`)
      }
    } catch {
      problems.push(`${name}: its Reviewed commit ${sha} is not in this repository`)
    }
  }
}

for (const file of files) {
  const name = relative(skill, file)
  if (name !== 'SKILL.md' && !linked.has(file)) problems.push(`${name}: no file links to it; add it to the Map in SKILL.md`)
}

for (const note of notes) console.log(`note  ${note}`)
for (const problem of problems) console.log(`FAIL  ${problem}`)
console.log(problems.length ? `${problems.length} problem(s)` : `ok: ${files.length} files, ${notes.length} note(s)`)
process.exit(problems.length ? 1 : 0)
