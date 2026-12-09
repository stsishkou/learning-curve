/** What the window hears from the press of a drag to its drop */
export interface Heard {
  move: (e: PointerEvent) => void
  up: () => void
  cancel: () => void
  key: (e: KeyboardEvent) => void
}

/**
 * A drag that may turn the period is heard by the window: the element that was pressed is gone, with its pointer
 * capture, once another period is drawn under it.
 */
export function listen(heard: Heard, on: boolean) {
  if (on) {
    window.addEventListener('pointermove', heard.move)
    window.addEventListener('pointerup', heard.up)
    window.addEventListener('pointercancel', heard.cancel)
    // Before the page's own keys: an Escape that gives a drag up must not also do what the page does with it.
    window.addEventListener('keydown', heard.key, { capture: true })
    return
  }
  window.removeEventListener('pointermove', heard.move)
  window.removeEventListener('pointerup', heard.up)
  window.removeEventListener('pointercancel', heard.cancel)
  window.removeEventListener('keydown', heard.key, { capture: true })
}
