import { useEffect, useRef, useSyncExternalStore } from 'react'

/** Keys are `event.key` in lower case; `mod+k` means Ctrl+K or ⌘K, `mod+shift+z` adds Shift, `shift+f` is a letter with Shift. */
export type Shortcuts = Record<string, () => void>

/**
 * The key a shortcut names. A layout without Latin letters, such as ЙЦУКЕН, types its own letter on the D key, so
 * there the key's place is read instead, as a Latin layout would name it. A Latin layout keeps its letters: on AZERTY
 * the key in QWERTY's Q place types `a`, and that is `a`.
 */
const keyOf = (e: KeyboardEvent) => {
  if (e.key.length !== 1 || /^[\x20-\x7e]$/.test(e.key)) return e.key
  return physicalOf(e) ?? e.key
}

/** The Latin letter or the digit a Latin layout prints on the key, whatever this layout types with it. */
const physicalOf = (e: KeyboardEvent) => /^Key([A-Z])$/.exec(e.code)?.[1] ?? /^Digit(\d)$/.exec(e.code)?.[1]

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))

/** Where the letter keys switch is kept in this browser. On is the default and leaves nothing stored. */
export const LETTER_KEYS_STORE = 'lc-letter-keys'

const listeners = new Set<() => void>()
// Where storage is blocked (a private window) the switch lasts until the page is closed.
let unstored = true

function lettersOn(): boolean {
  try {
    return localStorage.getItem(LETTER_KEYS_STORE) !== 'off'
  } catch {
    return unstored
  }
}

/** Turns every character shortcut on or off, in this browser and its other tabs. */
export function setLetterKeys(on: boolean): void {
  unstored = on
  try {
    if (on) localStorage.removeItem(LETTER_KEYS_STORE)
    else localStorage.setItem(LETTER_KEYS_STORE, 'off')
  } catch {
    // Blocked storage: `unstored` holds it.
  }
  for (const listener of listeners) listener()
}

// Another tab changed it: this one follows.
const follow = (e: StorageEvent) => {
  if (e.key !== LETTER_KEYS_STORE && e.key !== null) return
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) window.addEventListener('storage', follow)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', follow)
  }
}

const onByDefault = () => true

/**
 * Whether the character shortcuts run, and the switch for them (WCAG 2.1.4). A single key without ⌘ or Ctrl can be
 * pressed by a screen reader's own keys or by voice input, so a person must be able to turn them off.
 */
export function useLetterKeys(): [boolean, (on: boolean) => void] {
  return [useSyncExternalStore(subscribe, lettersOn, onByDefault), setLetterKeys]
}

/** Whether a key label (`N`, `?`, `Shift+F`, `⌘ K`, `←`) names a character shortcut: what the switch turns off. */
export const isCharacterKey = (keys: string) => /^(shift\+)?[^\s←↑→↓]$/iu.test(keys.trim())

/** The key label to show beside an action: none for a character shortcut while the switch is off. */
export const keyHint = (keys: string | undefined, letters: boolean) =>
  keys && (letters || !isCharacterKey(keys)) ? keys : undefined

/**
 * Runs page-level shortcuts. Plain keys are ignored while the person types or a dialog is open,
 * so a letter never fires an action by surprise; `mod+…` combinations work everywhere. While the letter keys switch is
 * off no character shortcut runs; `mod+…`, the arrows and the other named keys still do.
 */
export function useShortcuts(shortcuts: Shortcuts) {
  const latest = useRef(shortcuts)
  useEffect(() => {
    latest.current = shortcuts
  })
  useEffect(() => {
    function keyDown(e: KeyboardEvent) {
      if (e.isComposing || e.altKey) return
      const mod = e.ctrlKey || e.metaKey
      const typed = keyOf(e)
      if (!mod && typed.length === 1 && !lettersOn()) return
      const name = (pressed: string) => {
        // Shift is part of a letter's key, not of `?` or `+`, which need it on most layouts.
        const shift = e.shiftKey && (mod || /^[a-z]$/i.test(pressed))
        return `${mod ? 'mod+' : ''}${shift ? 'shift+' : ''}${pressed.toLowerCase()}`
      }
      // A typed character no shortcut has, that is not a Latin letter or a digit, falls back to the key it was typed
      // on: AZERTY types «(» on the 5 key.
      const physical = typed.length === 1 && !/^[a-z0-9]$/i.test(typed) ? physicalOf(e) : undefined
      const own = name(typed)
      const key = latest.current[own] !== undefined || physical === undefined ? own : name(physical)
      const action = latest.current[key]
      if (!action) return
      if (!mod && (typing(e.target) || document.querySelector('dialog[open]'))) return
      // In a text field undo and redo belong to the text.
      if (key.endsWith('+z') && typing(e.target)) return
      e.preventDefault()
      action()
    }
    window.addEventListener('keydown', keyDown)
    return () => window.removeEventListener('keydown', keyDown)
  }, [])
}
