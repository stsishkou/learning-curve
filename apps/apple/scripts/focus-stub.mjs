#!/usr/bin/env node
// A server that answers the Focus protocol with one snapshot and nothing else, so the app can be looked at in a state
// that never changes: `node focus-stub.mjs <fixture.json> <port>`. Presses are refused; it holds no stopwatch.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

/** Starts the stub on `port` (0 for any free one) and answers with the server and the port it took. */
export function startStub(fixture, port = 0) {
  const body = JSON.stringify(JSON.parse(readFileSync(fixture, 'utf8')))
  const server = createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/api/focus') {
      response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      response.end(body)
    } else if (request.method === 'GET' && request.url === '/api/focus/events') {
      // Left open after the one event: a stream that ends makes the app reconnect and redraw.
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      response.write(`event: focus\ndata: ${body}\n\n`)
    } else {
      response.writeHead(404).end()
    }
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    // Loopback only: the stub has no sign-in and is not for the network.
    server.listen(port, '127.0.0.1', () => {
      const address = server.address()
      resolve({ server, port: typeof address === 'object' && address ? address.port : port })
    })
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [fixture, port] = process.argv.slice(2)
  if (!fixture) {
    console.error('usage: node focus-stub.mjs <fixture.json> [port]')
    process.exit(1)
  }
  const stub = await startStub(fixture, Number(port ?? 0))
  console.log(`http://127.0.0.1:${stub.port}`)
}
