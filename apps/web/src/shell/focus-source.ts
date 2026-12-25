import { parseFocusSnapshot, type FocusCommand, type FocusSnapshot } from '@lc/plan-domain/focus'
import type { FocusReply, FocusSource } from '@lc/planner'

const isFields = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const messageOf = (body: unknown): string => {
  const problem = isFields(body) ? body['problem'] : null
  const message = isFields(problem) ? problem['message'] : null
  return typeof message === 'string' ? message : 'The planner refused'
}

function finishedOf(value: unknown): FocusReply['finished'] {
  if (!isFields(value) || !isFields(value['cleared'])) return undefined
  const { uid, minutes, paused, cleared } = value
  const { startedAt, banked, began } = cleared
  if (typeof uid !== 'string' || typeof minutes !== 'number' || typeof paused !== 'number') return undefined
  if (typeof banked !== 'number' || typeof began !== 'number') return undefined
  const stoppedAt = typeof startedAt === 'number' ? startedAt : null
  return { uid, minutes, paused, cleared: { uid, startedAt: stoppedAt, banked, began } }
}

function confirmOf(value: unknown): FocusReply['confirm'] {
  if (!isFields(value)) return undefined
  const { minutes, overnight } = value
  return typeof minutes === 'number' && typeof overnight === 'boolean' ? { minutes, overnight } : undefined
}

/** Fired on the window after a press on the stopwatch was sent, so the top bar reads the stopwatch again. */
export const FOCUS_PRESSED = 'lc:focus-pressed'

const snapshotIn = (body: unknown): FocusSnapshot => parseFocusSnapshot(isFields(body) ? body['snapshot'] : null)

/**
 * The server's stopwatch as the Focus page reaches it from a browser: presses to `POST /api/focus`, changes from the
 * event stream of `/api/focus/events`, the same protocol any other screen speaks. `onLogged` is told when a finish
 * stored the time, so the host reads the plan again.
 */
export function focusSource(initial: FocusSnapshot, onLogged: () => void): FocusSource {
  return {
    initial,
    send: async (command: FocusCommand): Promise<FocusReply> => {
      const response = await fetch('/api/focus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(command),
      })
      const body: unknown = await response.json()
      // The chip in the top bar reads on a timer: a press made on this page tells it to read at once.
      window.dispatchEvent(new Event(FOCUS_PRESSED))
      if (response.ok) {
        const finished = finishedOf(isFields(body) ? body['finished'] : null)
        const confirm = confirmOf(isFields(body) ? body['confirm'] : null)
        if (finished) onLogged()
        return { snapshot: snapshotIn(body), ...(finished && { finished }), ...(confirm && { confirm }) }
      }
      if (response.status === 409) return { snapshot: snapshotIn(body), conflict: true }
      // Refused for another reason: the page shows why, over what the server holds now.
      const current = await fetch('/api/focus')
      const held: unknown = await current.json()
      return { snapshot: parseFocusSnapshot(held), problem: messageOf(body) }
    },
    subscribe: (onSnapshot, onOnline) => {
      const stream = new EventSource('/api/focus/events')
      stream.addEventListener('focus', (event) => {
        try {
          onSnapshot(parseFocusSnapshot(JSON.parse(String(event.data))))
        } catch {
          // a frame that cannot be read is skipped: the next one holds the whole state again
        }
      })
      stream.addEventListener('open', () => onOnline(true))
      // The browser reconnects by itself; until it has, the page says the server is out of reach.
      stream.addEventListener('error', () => onOnline(false))
      return () => stream.close()
    },
  }
}
