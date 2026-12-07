import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

import { language, readQuery, run, texts } from './page.js'

const LOCAL = 'http://localhost:3000'
const to = (url) => `?to=${encodeURIComponent(url)}`

const element = () => ({
  textContent: '',
  hidden: false,
  listeners: [],
  addEventListener(_, fn) {
    this.listeners.push(fn)
  },
})

const page = (search, languages = ['en-US']) => {
  const parts = { title: element(), detail: element(), retry: element() }
  const replaced = []
  return {
    parts,
    replaced,
    doc: { documentElement: { lang: '' }, getElementById: (id) => parts[id] },
    win: { location: { search, replace: (url) => replaced.push(url) }, navigator: { languages } },
  }
}

// Lets the promise of a probe settle; only setTimeout is mocked.
const settle = () => new Promise((resolve) => setImmediate(resolve))

const probes = (...answers) => {
  const calls = []
  const probe = (origin) => {
    calls.push(origin)
    return (answers.shift() ?? false) ? Promise.resolve() : Promise.reject(new Error('down'))
  }
  return { calls, probe }
}

test('to must be http or https', () => {
  assert.equal(readQuery('?to=javascript%3Aalert(1)').to, null)
  assert.equal(readQuery('?to=tauri%3A%2F%2Flocalhost%2F').to, null)
  assert.equal(readQuery('').to, null)
  assert.equal(readQuery(to(`${LOCAL}/?event=a%20b`)).to?.href, `${LOCAL}/?event=a%20b`)
})

test('lang and state are read only when known', () => {
  assert.deepEqual(readQuery('?lang=ru&state=down'), { to: null, lang: 'ru', state: 'down' })
  assert.deepEqual(readQuery('?lang=de&state=boom'), { to: null, lang: null, state: null })
})

test('language follows the system and falls back to English', () => {
  assert.equal(language(['de-DE', 'ru-BY'], null), 'ru')
  assert.equal(language(['es-419'], null), 'es')
  assert.equal(language(['de'], null), 'en')
  assert.equal(language([], null), 'en')
  assert.equal(language(['ru'], 'es'), 'es')
})

test('every language has every text', () => {
  for (const lang of ['ru', 'en', 'es']) {
    const t = texts(lang)
    for (const text of [t.opening, t.title, t.retry]) assert.ok(text.length > 0, lang)
    assert.ok(t.detail(LOCAL).includes(LOCAL), lang)
  }
  assert.equal(texts('en').title, "Can't reach the planner")
  assert.equal(texts('ru').retry, 'Повторить')
  assert.equal(texts('es').opening, 'Abriendo el planificador…')
})

test('a server that answers is opened at once', async () => {
  const { doc, win, replaced, parts } = page(to(`${LOCAL}/`))
  const { probe, calls } = probes(true)
  run(doc, win, probe)
  assert.equal(parts.title.textContent, 'Opening the planner…')
  assert.equal(parts.retry.hidden, true)
  await settle()
  assert.deepEqual(calls, [LOCAL])
  assert.deepEqual(replaced, [`${LOCAL}/`])
})

test('a server that is down shows its address and is tried again', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const { doc, win, replaced, parts } = page(to(`${LOCAL}/`), ['ru-RU'])
    const { probe, calls } = probes(false, false)
    run(doc, win, probe)
    await settle()
    assert.equal(doc.documentElement.lang, 'ru')
    assert.equal(parts.title.textContent, 'Планировщик недоступен')
    assert.ok(parts.detail.textContent.includes(LOCAL))
    assert.equal(parts.retry.hidden, false)
    mock.timers.tick(4999)
    assert.equal(calls.length, 1)
    mock.timers.tick(1)
    assert.equal(calls.length, 2)
    await settle()
    assert.deepEqual(replaced, [])
  } finally {
    mock.timers.reset()
  }
})

test('the linked session survives the wait', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const { doc, win, replaced } = page(to(`${LOCAL}/?event=u1`))
    const { probe } = probes(false, true)
    run(doc, win, probe)
    await settle()
    mock.timers.tick(5000)
    await settle()
    assert.deepEqual(replaced, [`${LOCAL}/?event=u1`])
  } finally {
    mock.timers.reset()
  }
})

test('the button tries at once, and not twice while one try is out', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const { doc, win, replaced, parts } = page(to(`${LOCAL}/`))
    const { probe, calls } = probes(false, true)
    run(doc, win, probe)
    await settle()
    const [press] = parts.retry.listeners
    press()
    press()
    assert.equal(calls.length, 2)
    await settle()
    assert.deepEqual(replaced, [`${LOCAL}/`])
    mock.timers.tick(5000)
    assert.equal(calls.length, 2)
  } finally {
    mock.timers.reset()
  }
})

test('a forced state probes nothing', async () => {
  for (const state of ['opening', 'down']) {
    const { doc, win, replaced, parts } = page(`${to(`${LOCAL}/`)}&state=${state}&lang=es`, ['ru'])
    const { probe, calls } = probes(true)
    run(doc, win, probe)
    await settle()
    assert.deepEqual(calls, [])
    assert.deepEqual(replaced, [])
    assert.equal(doc.documentElement.lang, 'es')
    assert.equal(parts.retry.hidden, state === 'opening')
  }
})

test('a page with nothing to open stays on opening', async () => {
  const { doc, win, replaced, parts } = page('')
  const { probe, calls } = probes(true)
  run(doc, win, probe)
  await settle()
  assert.deepEqual(calls, [])
  assert.deepEqual(replaced, [])
  assert.equal(parts.title.textContent, 'Opening the planner…')
})
