import { useSyncExternalStore } from 'react'

import { Segmented } from './segmented'

export type TextSize = 'default' | 'large' | 'larger'

// The step lives on <html> as `data-text-size`: the stylesheet turns it into the root font size, so every rem follows.
const KEY = 'lc-text-size'
const ATTRIBUTE = 'data-text-size'
const SIZES: readonly TextSize[] = ['default', 'large', 'larger']

const isSize = (value: string | null): value is TextSize => SIZES.some((s) => s === value)

/**
 * Put in the page's <head>: it sets the remembered step before the page is drawn, so a page opened at a larger size
 * never shows the default for a moment. The `<html>` it marks then needs `suppressHydrationWarning`.
 */
export const TEXT_SIZE_BOOT = `try{var s=localStorage.getItem('${KEY}');if(s==='large'||s==='larger')document.documentElement.setAttribute('${ATTRIBUTE}',s)}catch(e){}`

const listeners = new Set<() => void>()

function read(): TextSize {
  const value = document.documentElement.getAttribute(ATTRIBUTE)
  return isSize(value) ? value : 'default'
}

function apply(size: TextSize) {
  if (size === 'default') document.documentElement.removeAttribute(ATTRIBUTE)
  else document.documentElement.setAttribute(ATTRIBUTE, size)
  for (const listener of listeners) listener()
}

function stored(): TextSize {
  try {
    const value = localStorage.getItem(KEY)
    return isSize(value) ? value : 'default'
  } catch {
    return 'default'
  }
}

// Another tab changed it: this one follows.
const follow = (e: StorageEvent) => {
  if (e.key === KEY || e.key === null) apply(stored())
}

function subscribe(listener: () => void): () => void {
  // A host without the head script (the component stand) still opens at the remembered step.
  if (listeners.size === 0 && stored() !== read()) apply(stored())
  listeners.add(listener)
  if (listeners.size === 1) window.addEventListener('storage', follow)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', follow)
  }
}

/** Sets the step and remembers it in this browser. */
export function setTextSize(size: TextSize): void {
  try {
    if (size === 'default') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, size)
  } catch {
    // Storage can be blocked (a private window): the step then lasts until the page is closed.
  }
  apply(size)
}

const server = (): TextSize => 'default'

/** The text size step of this browser, for every page. */
export function useTextSize(): TextSize {
  return useSyncExternalStore(subscribe, read, server)
}

function rootScale(): number {
  return Math.round((Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 16) * 1000) / 1000
}

function watchRoot(listener: () => void): () => void {
  const observer = new MutationObserver(listener)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [ATTRIBUTE, 'style'] })
  return () => observer.disconnect()
}

/**
 * How many times the root font size is the usual 16 px: the browser's own setting and the step chosen here together.
 * A layout measured in px by nature (the calendar's hour rows) multiplies by it to stay as tall as the text in it.
 */
export function useRootFontScale(): number {
  return useSyncExternalStore(watchRoot, rootScale, () => 1)
}

interface SwitchProps {
  /** Accessible name of the group, e.g. "Text size" */
  label: string
  /** The words of the three steps, smallest first */
  names: readonly [string, string, string]
}

/** The three steps as one choice. */
export function TextSizeSwitch({ label, names }: SwitchProps) {
  const [a, b, c] = names
  return (
    <Segmented
      label={label}
      value={useTextSize()}
      options={[
        { value: 'default', label: a },
        { value: 'large', label: b },
        { value: 'larger', label: c },
      ]}
      onChange={setTextSize}
    />
  )
}
