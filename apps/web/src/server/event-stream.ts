/** Proxies and browsers drop a stream that says nothing for long */
const PING_MS = 25_000

const encoder = new TextEncoder()

/** A server-sent event named `name` that holds `data` as JSON. */
export const sse = (name: string, data: unknown): Uint8Array =>
  encoder.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)

/**
 * A response of server-sent events: `first`, then each chunk `watch` sends, with a comment line as a heartbeat. It
 * ends when the caller goes away, and then stops the watch with the function `watch` answered.
 */
export function eventStream(
  request: Request,
  first: Uint8Array,
  watch: (send: (chunk: Uint8Array) => void) => Promise<(() => void) | null>,
): Response {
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
      send(first)
      const stop = await watch(send)
      const ping = setInterval(() => send(encoder.encode(': ping\n\n')), PING_MS)
      let open = true
      const end = () => {
        if (!open) return
        open = false
        clearInterval(ping)
        stop?.()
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
}
