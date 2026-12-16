import type { FocusSnapshot } from '@lc/plan-domain/focus'
import { createFileRoute } from '@tanstack/react-router'

import { actorOf } from '#/server/actor'
import { failed } from '#/server/respond'
import { services } from '#/server/services'

/** Proxies and browsers drop a stream that says nothing for long */
const PING_MS = 25_000

const encoder = new TextEncoder()
const event = (snapshot: FocusSnapshot) => encoder.encode(`event: focus\ndata: ${JSON.stringify(snapshot)}\n\n`)

/**
 * GET /api/focus/events — server-sent events: a `focus` event holding the snapshot, at once and after every change
 * of the stopwatch or the plan, and a comment line as a heartbeat. The stream ends when the caller goes away.
 * `?as=timer` marks the caller as a timer by itself, as the menu-bar app is: while one listens, opening the planner
 * starts the stopwatch.
 */
export const Route = createFileRoute('/api/focus_/events')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const actor = actorOf()
        const first = await services.focus.view(actor)
        if (!first.ok) return failed(first.error)
        let close: (() => void) | null = null
        const stream = new ReadableStream<Uint8Array>({
          start: async (controller) => {
            const send = (chunk: Uint8Array) => {
              try {
                controller.enqueue(chunk)
              } catch {
                close?.()
              }
            }
            send(event(first.value))
            const timer = new URL(request.url).searchParams.get('as') === 'timer'
            const watching = await services.focus.watch(actor, (snapshot) => send(event(snapshot)), { timer })
            const ping = setInterval(() => send(encoder.encode(': ping\n\n')), PING_MS)
            let open = true
            const end = () => {
              if (!open) return
              open = false
              clearInterval(ping)
              if (watching.ok) watching.value()
              request.signal.removeEventListener('abort', end)
              try {
                controller.close()
              } catch {
                // already closed by the caller
              }
            }
            close = end
            if (request.signal.aborted) end()
            else request.signal.addEventListener('abort', end)
          },
          cancel: () => close?.(),
        })
        return new Response(stream, {
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-store',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
          },
        })
      },
    },
  },
})
