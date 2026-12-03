#!/usr/bin/env node
// Checks the rule specs in docs/specs/ against the repository, and fails on:
// - a spec missing from docs/specs/README.md, or missing its "Reviewed … Prefix:" line;
// - a rule whose ID is malformed, repeated, or of another spec's prefix;
// - a holds rule without a pin, a pin to a missing file, or a pin text that is not in its file;
// - a planned rule without "Open:", a question without "Options:";
// - "Yields to:" naming an unknown rule, or two rules that yield to each other;
// - a reference anywhere in the repository to a rule ID that no spec defines.
// It notes, without failing: a term two specs both define, a spec past its size, and drift (commits since the
// Reviewed stamp that touch the files the spec pins).
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const dir = join(root, 'docs', 'specs')
const SIZE = 45
const RULE = /^- \*\*([A-Z]+)-([a-z0-9]+(?:-[a-z0-9]+)*)\*\* \((holds|planned|question)\) (.+)$/
const ANY_RULE = /^- \*\*([^*]+)\*\* \(/
const PIN = /^ {2}Pin: `([^`]+)`(?: "(.+)")?$/

const problems = []
const notes = []
const rules = new Map()
const terms = new Map()

const index = existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : ''
if (!index) problems.push('docs/specs/README.md is missing')
const specs = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.md') && name !== 'README.md') : []

for (const name of specs) {
  const where = `docs/specs/${name}`
  const lines = readFileSync(join(dir, name), 'utf8').split('\n')
  if (!index.includes(`](${name})`)) problems.push(`${where}: not listed in docs/specs/README.md`)
  const head = lines.find((line) => line.startsWith('Reviewed: ')) ?? ''
  const stamp = head.match(/^Reviewed: (\d{4}-\d{2}-\d{2}) at ([0-9a-f]{7,40})\b.*\bPrefix: ([A-Z]+)\b/)
  if (!stamp) problems.push(`${where}: no "Reviewed: YYYY-MM-DD at <sha>. Prefix: XX." line`)
  const prefix = stamp?.[3]
  const pinned = new Set()
  let count = 0
  let section = ''

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (line.startsWith('## ')) section = line.slice(3).trim()
    const term = section === 'Terms' ? line.match(/^- \*\*([^*]+)\*\*:/) : null
    if (term) {
      const key = term[1].toLowerCase()
      const other = terms.get(key)
      if (other && other !== where) notes.push(`"${term[1]}" is defined in ${other} and ${where}: keep one, cite it`)
      terms.set(key, where)
      continue
    }
    if (section === 'Terms' || !ANY_RULE.test(line)) continue
    const rule = line.match(RULE)
    if (!rule) {
      problems.push(`${where}:${i + 1}: a rule is "- **XX-slug** (holds|planned|question) One sentence."`)
      continue
    }
    const [, own, slug, status] = rule
    const id = `${own}-${slug}`
    count++
    if (own !== prefix) problems.push(`${where}:${i + 1}: ${id} does not carry the spec's prefix ${prefix}`)
    if (rules.has(id)) problems.push(`${where}:${i + 1}: ${id} is defined twice`)
    const fields = []
    for (let j = i + 1; j < lines.length && /^ {2}\S/.test(lines[j] ?? ''); j++) fields.push(lines[j] ?? '')
    const entry = { where: `${where}:${i + 1}`, status, yields: [] }
    rules.set(id, entry)

    const pins = fields.map((field) => field.match(PIN)).filter(Boolean)
    if (status === 'holds' && !pins.length) problems.push(`${entry.where}: ${id} holds, so it needs a Pin`)
    for (const [, path, text] of pins) {
      const file = join(root, path)
      if (!existsSync(file)) problems.push(`${entry.where}: ${id} pins ${path}, which does not exist`)
      else if (text && !readFileSync(file, 'utf8').includes(text))
        problems.push(`${entry.where}: ${id} pins "${text}", which ${path} does not contain`)
      else pinned.add(path)
    }
    if (status === 'planned' && !fields.some((field) => field.startsWith('  Open: ')))
      problems.push(`${entry.where}: ${id} is planned, so it needs "Open:" naming where the work is`)
    if (status === 'question' && !fields.some((field) => field.startsWith('  Options: ')))
      problems.push(`${entry.where}: ${id} is a question, so it needs "Options:" with today's reading first`)
    const yields = fields.find((field) => field.startsWith('  Yields to: '))
    if (yields) entry.yields = yields.slice('  Yields to: '.length).split(/,\s*/)
  }

  if (count > SIZE) notes.push(`${where}: ${count} rules, past ${SIZE}; split it by group`)
  if (stamp && pinned.size) {
    try {
      const log = execFileSync('git', ['log', '--oneline', `${stamp[2]}..HEAD`, '--', ...pinned], {
        cwd: root,
        encoding: 'utf8',
      }).trim()
      if (log) notes.push(`${where}: drift, ${log.split('\n').length} commit(s) since ${stamp[2]} touch its pins`)
    } catch {
      problems.push(`${where}: its Reviewed commit ${stamp[2]} is not in this repository`)
    }
  }
}

for (const [id, { where, yields }] of rules) {
  for (const other of yields) {
    const target = rules.get(other)
    if (!target) problems.push(`${where}: ${id} yields to ${other}, which no spec defines`)
    else if (target.yields.includes(id)) problems.push(`${where}: ${id} and ${other} yield to each other`)
  }
}

const prefixes = [...new Set([...rules.keys()].map((id) => id.split('-')[0]))]
if (prefixes.length) {
  let found = ''
  try {
    // git grep's extended regex has no word boundary on every platform, so it only finds the lines.
    found = execFileSync('git', ['grep', '--untracked', '-n', '-I', '-E', `(${prefixes.join('|')})-[a-z0-9]`], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 1 << 26,
    })
  } catch {
    // git grep exits 1 when nothing matches.
  }
  const cited = new RegExp(`\\b(?:${prefixes.join('|')})-[a-z0-9]+(?:-[a-z0-9]+)*\\b`, 'g')
  for (const hit of found.split('\n').filter(Boolean)) {
    const [, path, line, text] = hit.match(/^([^:]+):(\d+):(.*)$/) ?? []
    for (const [id] of (text ?? '').matchAll(cited))
      if (!rules.has(id)) problems.push(`${path}:${line}: cites ${id}, which no spec defines`)
  }
}

for (const note of notes) console.log(`note  ${note}`)
for (const problem of problems) console.log(`FAIL  ${problem}`)
const counts = ['holds', 'planned', 'question'].map(
  (status) => `${[...rules.values()].filter((rule) => rule.status === status).length} ${status}`,
)
console.log(problems.length ? `${problems.length} problem(s)` : `ok: ${specs.length} spec(s), ${counts.join(', ')}`)
process.exit(problems.length ? 1 : 0)
