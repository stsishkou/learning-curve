#!/usr/bin/env node
// Prints what the owner asked in past Claude Code sessions of this repository, oldest first, so that asks
// about scheduling can be folded into the skill's leaves. It reads the session transcripts and writes nothing.
//
//   node session-digest.mjs [--since 2026-12-03T07:01Z] [--all | --grep <regex>] [--max 800] [--dir <folder>]
//
//   --since  only messages after this instant: the harvest mark in trajectory.md
//   --all    every message, not only those about this skill's areas
//   --grep   a filter of your own in place of the areas'
//   --max    characters kept of each message (default 800); a pasted document is cut there
//   --dir    a transcripts folder; by default every folder of ~/.claude/projects named after this checkout,
//            which covers sessions started in its worktrees too
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    since: { type: 'string' },
    all: { type: 'boolean', default: false },
    grep: { type: 'string' },
    max: { type: 'string', default: '800' },
    dir: { type: 'string' },
  },
})

const AREAS =
  /calendar|event|slot|day.?off|holiday|vacation|sick|\bill\b|busy|repeat|recurr|re-?balanc|reschedul|shift|deadline|timeline|week|month|drag|resiz|time.?(?:off|selector|field)|study|window|course|session|split|sitting|milestone|\blab|quiz|exam|task|focus|pace|budget/i
const filter = values.all ? null : values.grep ? new RegExp(values.grep, 'i') : AREAS
const since = values.since ? Date.parse(values.since) : 0
const max = Number(values.max)
if (Number.isNaN(since)) throw new Error(`--since ${values.since} is not a date`)

// Claude Code names a project's folder after its path, with every character but letters, digits and `-` as `-`.
// A worktree beside the checkout (`learning-curve__worktrees/x`) gets a folder that starts with the same name.
const projects = join(homedir(), '.claude', 'projects')
const checkout = dirname(
  execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim(),
)
const slug = checkout.replace(/[^A-Za-z0-9-]/g, '-')
const folders = values.dir
  ? [values.dir]
  : readdirSync(projects)
      .filter((name) => name.startsWith(slug))
      .map((name) => join(projects, name))

const NOISE = [
  '<system-reminder>',
  '<local-command',
  'Caveat:',
  '<task-notification>',
  'This session is being continued',
  '[Request interrupted',
]

/** The person's words in a message, or null when it carries none: tool results, reminders, bare commands. */
function wordsOf(text) {
  const trimmed = text.trim()
  if (!trimmed || NOISE.some((start) => trimmed.startsWith(start))) return null
  const command = trimmed.match(/<command-name>([^<]*)<\/command-name>/)
  if (!command) return trimmed
  const args = trimmed.match(/<command-args>([\s\S]*?)<\/command-args>/)?.[1]?.trim()
  return args ? `${command[1]} ${args}` : null
}

const transcripts = folders
  .flatMap((folder) => readdirSync(folder).filter((name) => name.endsWith('.jsonl')).map((name) => join(folder, name)))
  .filter((path) => statSync(path).mtimeMs > since)
  .toSorted((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs)

let newest = ''
for (const path of transcripts) {
  const asked = []
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line.includes('"type":"user"')) continue
    let entry
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }
    if (entry.type !== 'user' || entry.isMeta || entry.isCompactSummary) continue
    if (!entry.timestamp || Date.parse(entry.timestamp) <= since) continue
    const content = entry.message?.content
    const texts =
      typeof content === 'string'
        ? [content]
        : Array.isArray(content)
          ? content.filter((part) => part?.type === 'text').map((part) => part.text)
          : []
    for (const text of texts) {
      const words = wordsOf(text)
      if (!words || (filter && !filter.test(words))) continue
      const cut = words.length > max ? `${words.slice(0, max)} …[${words.length - max} more]` : words
      asked.push(`- ${entry.timestamp.slice(0, 16)}Z ${cut.replaceAll('\n', '\n  ')}`)
      if (entry.timestamp > newest) newest = entry.timestamp
    }
  }
  if (asked.length) console.log(`\n## ${basename(path, '.jsonl').slice(0, 8)}\n${asked.join('\n')}`)
}

console.log(newest ? `\nNewest message: ${newest}. Make it the harvest mark in trajectory.md.` : '\nNothing new.')
