import { execFileSync } from 'node:child_process'
import { createECDH, randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { Agent, createServer } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describePushSender } from '@lc/plan-service/testing'
import { afterAll } from 'vitest'
import { generateVAPIDKeys } from 'web-push'

import { createWebPushSender } from './index'

const dir = mkdtempSync(join(tmpdir(), 'lc-push-'))
const key = join(dir, 'key.pem')
const cert = join(dir, 'cert.pem')
execFileSync(
  'openssl',
  [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    key,
    '-out',
    cert,
    '-subj',
    '/CN=127.0.0.1',
    '-days',
    '1',
  ],
  {
    stdio: 'ignore',
  },
)

// Stands in for a push service: the path says what it answers.
const service = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (request, response) => {
  request.resume()
  response.statusCode = request.url === '/gone' ? 410 : request.url === '/failing' ? 500 : 201
  response.end()
})
await new Promise<void>((done) => service.listen(0, '127.0.0.1', done))
afterAll(() => void service.close())
const address = service.address()
if (address === null || typeof address === 'string') throw new Error('the stand-in service has no port')
const base = `https://127.0.0.1:${address.port}`

describePushSender('web-push sender', () => {
  const browser = createECDH('prime256v1')
  browser.generateKeys()
  const keys = generateVAPIDKeys()
  return Promise.resolve({
    sender: createWebPushSender(
      { ...keys, subject: 'mailto:owner@example.com' },
      new Agent({ rejectUnauthorized: false }),
    ),
    target: (endpoint) => ({
      endpoint,
      p256dh: browser.getPublicKey().toString('base64url'),
      auth: randomBytes(16).toString('base64url'),
    }),
    endpoints: { taken: `${base}/taken`, gone: `${base}/gone`, failing: `${base}/failing` },
  })
})
