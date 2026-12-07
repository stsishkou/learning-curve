// @ts-check

/** @typedef {'ru' | 'en' | 'es'} Lang */
/** @typedef {'opening' | 'down'} State */
/** @typedef {{ opening: string, title: string, detail: (address: string) => string, retry: string }} Texts */

const RETRY_MS = 5000
const PROBE_MS = 4000

/** @type {Record<Lang, Texts>} */
const TEXTS = {
  en: {
    opening: 'Opening the planner…',
    title: "Can't reach the planner",
    detail: (address) => `Tried ${address}. It will try again by itself.`,
    retry: 'Try again',
  },
  ru: {
    opening: 'Открываем планировщик…',
    title: 'Планировщик недоступен',
    detail: (address) => `Адрес: ${address}. Попытка повторится сама.`,
    retry: 'Повторить',
  },
  es: {
    opening: 'Abriendo el planificador…',
    title: 'No se puede abrir el planificador',
    detail: (address) => `Dirección: ${address}. Se volverá a intentar solo.`,
    retry: 'Reintentar',
  },
}

/** @type {(value: string | null) => value is Lang} */
const isLang = (value) => value === 'ru' || value === 'en' || value === 'es'

/** @type {(value: string | null) => value is State} */
const isState = (value) => value === 'opening' || value === 'down'

/** @param {string | null} text */
const plannerUrl = (text) => {
  if (!text || !URL.canParse(text)) return null
  const url = new URL(text)
  return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
}

/**
 * What the shell asked for: `to` is the planner's page to open, `lang` and `state` are the stand's overrides.
 * @param {string} search
 * @returns {{ to: URL | null, lang: Lang | null, state: State | null }}
 */
export function readQuery(search) {
  const query = new URLSearchParams(search)
  const lang = query.get('lang')
  const state = query.get('state')
  return { to: plannerUrl(query.get('to')), lang: isLang(lang) ? lang : null, state: isState(state) ? state : null }
}

/**
 * @param {readonly string[]} preferred
 * @param {Lang | null} forced
 * @returns {Lang}
 */
export function language(preferred, forced) {
  if (forced) return forced
  for (const tag of preferred) {
    const primary = tag.toLowerCase().split('-').at(0) ?? ''
    if (isLang(primary)) return primary
  }
  return 'en'
}

/**
 * @param {Lang} lang
 * @returns {Texts}
 */
export function texts(lang) {
  return TEXTS[lang]
}

/**
 * Settles when anything answers at `origin`. The answer is opaque: only reaching the server matters.
 * @param {string} origin
 * @returns {Promise<unknown>}
 */
const reach = (origin) => fetch(origin, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(PROBE_MS) })

/**
 * Shows "opening", then the planner once its server answers, and "can't reach" with a retry until it does.
 * @param {Pick<Document, 'getElementById'> & { documentElement: { lang: string } }} doc
 * @param {{ location: { search: string, replace: (url: string) => void }, navigator: { languages: readonly string[] } }} win
 * @param {(origin: string) => Promise<unknown>} [probe]
 */
export function run(doc, win, probe = reach) {
  const { to, lang, state } = readQuery(win.location.search)
  const shown = language(win.navigator.languages, lang)
  const text = texts(shown)
  const title = doc.getElementById('title')
  const detail = doc.getElementById('detail')
  const retry = doc.getElementById('retry')
  if (!title || !detail || !retry) return

  doc.documentElement.lang = shown
  retry.textContent = text.retry

  const opening = () => {
    title.textContent = text.opening
    detail.textContent = ''
    retry.hidden = true
  }
  const down = () => {
    title.textContent = text.title
    detail.textContent = text.detail(to ? to.origin : '')
    retry.hidden = false
  }

  if (state === 'down') {
    down()
    return
  }
  opening()
  if (state === 'opening' || !to) return

  let trying = false
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let next
  const attempt = async () => {
    if (trying) return
    trying = true
    clearTimeout(next)
    try {
      await probe(to.origin)
    } catch {
      trying = false
      down()
      next = setTimeout(() => void attempt(), RETRY_MS)
      return
    }
    win.location.replace(to.href)
  }
  retry.addEventListener('click', () => void attempt())
  void attempt()
}
