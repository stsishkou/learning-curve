import { userEvent, waitFor } from 'storybook/test'

/**
 * Stands in for the browser's full screen in stories: a story's frame may not be allowed it, and a scripted press is
 * not the person's own. Entering and leaving are counted and announced the way the browser announces them. `restore`
 * puts the browser's own back.
 */
export function fakeFullscreen({ enabled = true }: { enabled?: boolean } = {}) {
  const doc = document
  const root = doc.documentElement
  let shown: Element | null = null
  const calls = { requests: 0, exits: 0 }
  const announce = () => doc.dispatchEvent(new Event('fullscreenchange'))
  Object.defineProperty(doc, 'fullscreenEnabled', { configurable: true, get: () => enabled })
  Object.defineProperty(doc, 'fullscreenElement', { configurable: true, get: () => shown })
  Object.defineProperty(root, 'requestFullscreen', {
    configurable: true,
    value: () => {
      calls.requests += 1
      shown = root
      announce()
      return Promise.resolve()
    },
  })
  Object.defineProperty(doc, 'exitFullscreen', {
    configurable: true,
    value: () => {
      calls.exits += 1
      shown = null
      announce()
      return Promise.resolve()
    },
  })
  return {
    calls,
    restore: () => {
      for (const key of ['fullscreenEnabled', 'fullscreenElement', 'exitFullscreen']) Reflect.deleteProperty(doc, key)
      Reflect.deleteProperty(root, 'requestFullscreen')
      announce()
    },
  }
}

/** Turns the icons-only mode off and forgets it, so a story starts with every word shown. */
export function clearIconsOnly() {
  localStorage.removeItem('lc-icons-only')
  document.documentElement.removeAttribute('data-icons')
}

const tipOpen = () => document.querySelector('.lc-tip')?.matches(':popover-open') === true

/**
 * Rests the pointer on `el` until the page's tooltip is open. The test runner resizes the window while a story
 * runs, and a resize rightly puts a waiting tooltip away: one scripted hover would then wait for nothing, so the
 * pointer leaves and comes back.
 */
export async function hoverForTip(el: Element, attempts = 5): Promise<void> {
  await userEvent.hover(el)
  const opened = await waitFor(() => (tipOpen() ? true : Promise.reject(new Error('no tooltip yet'))), {
    timeout: 1500,
  }).catch(() => false)
  if (opened || attempts <= 1) return
  await userEvent.unhover(el)
  await hoverForTip(el, attempts - 1)
}
