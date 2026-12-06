#!/usr/bin/env node
// Makes the guide's pictures of the Mac app: runs the debug build in its `-snapshots` mode against a stub server that
// holds one fixture, once in the light and once in the dark, and files the views the guide shows under
// `apps/docs/src/content/shots/` with a manifest entry each. Run it as `pnpm exec nx run @lc/apple:shots`.
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { startStub } from './focus-stub.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const git = (...args) => execFileSync('git', args, { cwd: here, encoding: 'utf8' }).trim()
const root = git('rev-parse', '--show-toplevel')

const APP = join(root, 'apps/apple/DerivedData/Build/Products/Debug/LearningCurve.app/Contents/MacOS/LearningCurve')
const FIXTURE = join(root, 'packages/plan-domain/src/focus/fixtures/snapshot-progress.json')
const SHOTS = join(root, 'apps/docs/src/content/shots')
const MANIFEST = join(SHOTS, 'manifest.json')
const OWNED = 'mac-'
// The file the app writes last in a pass over its views.
const LAST = 'menu-sizes.txt'
const WAIT_MS = 20_000

// What a picture shows reaches further than its own view: shared design, strings, the snapshot mode and the fixture.
// A change in any of them is worth a note, so every picture names them all. This script is not among them: it is
// newer than the commit the Mac chapters are written against, and it decides how a picture is made, not what is in it.
const SOURCES = [
  'apps/apple/Mac',
  'apps/apple/FocusKit/Sources',
  'packages/plan-domain/src/focus/fixtures/snapshot-progress.json',
]

const PICTURES = [
  {
    name: 'mac-menu-plan',
    from: 'menu-day.png',
    alt: 'The menu-bar window on its Plan tab: the coming sessions grouped by day, each with a Start button.',
  },
  {
    name: 'mac-menu-today',
    from: 'menu-today.png',
    alt: "The menu-bar window on its Today tab: the date, the streak, the day's progress and the session to start now.",
  },
  {
    name: 'mac-menu-today-done',
    from: 'menu-today-done.png',
    alt: "The Today tab once the day's plan is done: the minutes studied, two weeks of bars and tomorrow's sessions to take ahead.",
  },
  ...['ring', 'grid', 'hourglass', 'digits'].map((face) => ({
    name: `mac-timer-${face}`,
    from: `timer-${face}.png`,
    alt: `The floating timer wearing the ${face} face, with its start button, over a grey desktop.`,
  })),
  {
    name: 'mac-label',
    from: 'label.png',
    alt: "The menu-bar item: the stopwatch's small face.",
  },
]

// Every setting a picture shows is passed, so the pictures do not depend on what the Mac that makes them has saved;
// the rest keep a second copy of the app quiet beside the person's own.
const settings = (address) => [
  ['address', address],
  ['face', 'ring'],
  ['grouping', 'day'],
  ['mode', 'today'],
  ['tint', 'calendar'],
  ['counting', 'face'],
  ['ahead', '7'],
  ['showsTime', 'YES'],
  ['still', 'NO'],
  ['rested', ''],
  ['floating', 'NO'],
  ['sound', 'NO'],
  ['hotKey', 'NO'],
  ['AppleLanguages', '(en)'],
]

/** The size of a PNG in points: its pixels over the density it declares (144 dpi on a Retina screen). */
function pointSize(file) {
  const png = readFileSync(file)
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  const at = png.indexOf('pHYs', 8, 'latin1')
  const scale = at > 0 && png[at + 12] === 1 ? Math.max(1, Math.round(png.readUInt32BE(at + 4) / 2835)) : 1
  return { width: Math.round(width / scale), height: Math.round(height / scale) }
}

/** Runs the app in one scheme until it has drawn its views twice, and answers with the folder they are in. */
async function draw(address, dark) {
  const folder = mkdtempSync(join(tmpdir(), 'lc-shots-'))
  const flags = [...settings(address), ['dark', dark ? 'YES' : 'NO'], ['snapshots', folder]]
  const app = spawn(
    APP,
    flags.flatMap(([key, value]) => [`-${key}`, value]),
    { stdio: 'ignore' },
  )
  try {
    const last = join(folder, LAST)
    const stamp = () => (existsSync(last) ? statSync(last).mtimeMs : 0)
    const deadline = Date.now() + WAIT_MS
    // The first pass may be drawn before the snapshot has arrived; the second is drawn with it.
    let first = 0
    while (Date.now() < deadline) {
      await sleep(200)
      if (app.exitCode !== null) throw new Error(`the app stopped with code ${app.exitCode}`)
      const now = stamp()
      if (first === 0) first = now
      else if (now > first) break
    }
    const missing = PICTURES.filter(({ from }) => !existsSync(join(folder, from))).map(({ from }) => from)
    if (missing.length > 0 || stamp() === first) {
      throw new Error(`not drawn in ${WAIT_MS / 1000} s: ${missing.length > 0 ? missing.join(', ') : 'a second pass'}`)
    }
    for (const { name, from } of PICTURES) {
      copyFileSync(join(folder, from), join(SHOTS, `${name}-${dark ? 'dark' : 'light'}.png`))
    }
  } finally {
    app.kill()
    rmSync(folder, { recursive: true, force: true })
  }
}

if (
  !process.argv.includes('--allow-dirty') &&
  git('status', '--porcelain', '--', ...SOURCES.map((path) => `:/${path}`)) !== ''
) {
  // The manifest records the commit each picture was made at; with changes on top that commit would not be the app's.
  console.error('what the pictures show has uncommitted changes: commit them first, or pass --allow-dirty')
  process.exit(1)
}
if (!existsSync(APP)) {
  console.error('no debug build of the app: run pnpm exec nx run @lc/apple:xcode-build')
  process.exit(1)
}

const stub = await startStub(FIXTURE)
try {
  const address = `http://127.0.0.1:${stub.port}`
  await draw(address, false)
  await draw(address, true)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  stub.server.closeAllConnections()
  stub.server.close()
}

if (process.exitCode !== 1) {
  const made = git('rev-parse', 'HEAD')
  const kept = JSON.parse(readFileSync(MANIFEST, 'utf8')).filter((entry) => !entry.name.startsWith(OWNED))
  const mine = PICTURES.map(({ name, alt }) => ({
    name,
    alt,
    ...pointSize(join(SHOTS, `${name}-light.png`)),
    made,
    sources: SOURCES,
  }))
  const entries = [...kept, ...mine].sort((a, b) => a.name.localeCompare(b.name))
  writeFileSync(MANIFEST, `${JSON.stringify(entries, null, 2)}\n`)
  execFileSync('pnpm', ['exec', 'oxfmt', MANIFEST], { cwd: root, stdio: 'ignore' })
  console.log(`${PICTURES.length * 2} pictures in apps/docs/src/content/shots, made at ${made.slice(0, 7)}`)
}
