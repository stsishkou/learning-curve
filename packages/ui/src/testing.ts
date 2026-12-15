import { userEvent, waitFor, within } from 'storybook/test'

import { CALENDAR_PALETTE } from './calendar-color'
import type { Rgb } from './contrast'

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

/**
 * A text as Testing Library and `toHaveTextContent` read the page: they take the page's no-break space, which keeps
 * a number with its unit, for a plain one, and compare it with the text asked for as it is.
 */
export const asRead = (text: string): string => text.replaceAll('\u00a0', ' ')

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

/** The part of a kit `Modal` that scrolls, title and buttons included: they stick to its top and bottom. */
export function modalScroller(dialog: Element): HTMLElement {
  const body = dialog.querySelector<HTMLElement>('[data-modal-scroll]')
  if (!body) throw new Error('not a kit Modal')
  return body
}

/**
 * The kit `DateField` or `TimeField` named `name` inside `root`, or null: the element that holds its value in
 * `data-value`. The name is matched at its start, since a field's parts are named by its label and their own.
 */
export function queryDateTimeField(root: HTMLElement, name: string): HTMLElement | null {
  const [group] = within(root).queryAllByRole('group', { name: (text) => text.startsWith(name) })
  return group?.closest<HTMLElement>('[data-value]') ?? null
}

/** The kit `DateField` or `TimeField` named `name` inside `root`; its value is in `data-value`. */
export function dateTimeField(root: HTMLElement, name: string): HTMLElement {
  const field = queryDateTimeField(root, name)
  if (!field) throw new Error(`no date or time field named ${name}`)
  return field
}

/** `dateTimeField`, once the field has appeared. */
export function findDateTimeField(root: HTMLElement, name: string): Promise<HTMLElement> {
  return waitFor(() => dateTimeField(root, name))
}

/**
 * Types `value` into a kit `DateField` (`YYYY-MM-DD`) or `TimeField` (`HH:MM`) the way a person does: each part that
 * changes clicked, then its digits, whatever order the language puts the parts in. A part already right is left, as a
 * person leaves it, so the page sees fewer values on the way. The page may keep another value than the one typed, so
 * this does not wait for it.
 */
export async function typeDateTime(field: HTMLElement, value: string): Promise<void> {
  const parts = value.includes(':')
    ? { hour: value.slice(0, 2), minute: value.slice(3, 5) }
    : { year: value.slice(0, 4), month: value.slice(5, 7), day: value.slice(8, 10) }
  for (const [type, digits] of Object.entries(parts)) {
    const part = field.querySelector<HTMLElement>(`[role="spinbutton"][data-type="${type}"]`)
    if (!part) throw new Error(`the field has no ${type}`)
    if (part.getAttribute('aria-valuenow') === String(Number(digits))) continue
    await userEvent.click(part)
    await userEvent.keyboard(digits)
  }
}

export { holdHelpMode } from './hint'

export {
  contrast,
  deltaEOK,
  deriveMark,
  hexRgb,
  MARK_LIGHTNESS,
  NOW_HUE_BAND,
  offNowHue,
  oklchOf,
  painted,
  type Rgb,
} from './contrast'

/** The owner's calendars on 14 Dec and the palette a new calendar is offered: the colours the colour stories check. */
export const CHECKED_COLOURS: readonly string[] = [
  '#740f06',
  '#C98A0B',
  '#14897A',
  '#7A5AC8',
  '#7D8796',
  '#C2456E',
  '#66b8db',
  ...CALENDAR_PALETTE,
]

let canvas: CanvasRenderingContext2D | null = null

/** What the browser paints for a CSS colour on an sRGB canvas, 0 to 1 per channel. */
export function paintedRgb(colour: string): Rgb {
  canvas ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!canvas) throw new Error('no 2D canvas')
  canvas.clearRect(0, 0, 1, 1)
  canvas.fillStyle = colour
  canvas.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0] = canvas.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

/** The theme the page is drawn in. */
export const schemeInUse = (): 'light' | 'dark' =>
  getComputedStyle(document.documentElement).colorScheme.includes('dark') ? 'dark' : 'light'

/**
 * A stored colour the derivation changes in the theme in use: a light blue is darkened in light, a deep red mirrored
 * in dark. A page drawn with every calendar in it shows by `paintingStored` whether a mark skipped the derivation.
 */
export const changedInThisTheme = (): string => (schemeInUse() === 'dark' ? '#740f06' : '#66b8db')

const PAINT = [
  'color',
  'backgroundColor',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'outlineColor',
  'fill',
  'stroke',
] as const

/** An element named by its tag and classes, for a failure message. */
export const describeElement = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`

/**
 * The elements inside `root` that paint any of `colours` (CSS colours, custom properties allowed): in a colour, a
 * border, an outline, a fill, a stroke, a shadow or a gradient.
 */
export function elementsPainting(root: Element, colours: readonly string[]): Element[] {
  const computed = colours.map((colour) => {
    const probe = document.createElement('i')
    probe.style.color = colour
    document.body.append(probe)
    const value = getComputedStyle(probe).color
    probe.remove()
    return value
  })
  return [...root.querySelectorAll('*')].filter((el) => {
    const style = getComputedStyle(el)
    return computed.some(
      (value) =>
        PAINT.some((property) => style[property] === value) ||
        style.boxShadow.includes(value) ||
        style.backgroundImage.includes(value),
    )
  })
}

/** The elements inside `root` that paint `stored` as it is rather than the colour derived from it, described. */
export const paintingStored = (root: Element, stored: string): string[] =>
  elementsPainting(root, [stored]).map(describeElement)
