import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import { verdicts, type Facts, type Verdict } from './phone-check.ts'

const MAC = 'mac.tail1234.ts.net'
const running = { BackendState: 'Running', CertDomains: [MAC], Self: { DNSName: `${MAC}.` } }
const served = (proxy: string) => ({
  TCP: { 443: { HTTPS: true } },
  Web: { [`${MAC}:443`]: { Handlers: { '/': { Proxy: proxy } } } },
})

const facts = (over: Partial<Facts> = {}): Facts => ({
  port: 3000,
  status: running,
  serve: served('http://127.0.0.1:3000'),
  listeners: ['127.0.0.1'],
  devServer: false,
  ...over,
})

const of = (found: Verdict[], rule: string) => found.filter((verdict) => verdict.rule === rule).map((v) => v.level)
const failed = (found: Verdict[]) => found.filter((verdict) => verdict.level === 'fail')

describe('phone:check', () => {
  it('passes with Serve on 443 to the planner on loopback and Funnel off (PH-reach-serve, PH-loopback)', () => {
    const found = verdicts(facts())
    assert.deepEqual(failed(found), [])
    assert.deepEqual(of(found, 'PH-loopback'), ['ok'])
    assert.ok(found.some((verdict) => verdict.text.includes(`https://${MAC} to http://127.0.0.1:3000`)))
  })

  it('fails while Funnel is on, in the background or in a foreground session (PH-no-funnel)', () => {
    assert.deepEqual(
      of(verdicts(facts({ serve: { ...served('3000'), AllowFunnel: { [`${MAC}:443`]: true } } })), 'PH-no-funnel'),
      ['fail'],
    )
    const foreground = {
      Foreground: { session: { ...served('http://127.0.0.1:3000'), AllowFunnel: { [`${MAC}:443`]: true } } },
    }
    assert.deepEqual(of(verdicts(facts({ serve: foreground })), 'PH-no-funnel'), ['fail'])
  })

  it('warns, without failing, while the planner listens beyond loopback (PH-loopback)', () => {
    const found = verdicts(facts({ listeners: ['*'] }))
    assert.deepEqual(of(found, 'PH-loopback'), ['warn'])
    assert.deepEqual(failed(found), [])
  })

  it('fails when Serve sends to 127.0.0.1 and the planner listens on [::1] only, as `vite dev` does', () => {
    const found = verdicts(facts({ listeners: ['[::1]'] }))
    assert.equal(failed(found).length, 1)
    assert.match(failed(found)[0]?.text ?? '', /listens on \[::1\] only/)
    assert.deepEqual(failed(verdicts(facts({ listeners: ['[::1]'], serve: served('http://localhost:3000') }))), [])
  })

  it('fails when Serve sends nothing to the port, or nothing listens on it', () => {
    assert.match(
      failed(verdicts(facts({ serve: served('http://127.0.0.1:4000') })))[0]?.text ?? '',
      /tailscale serve --bg 3000/,
    )
    assert.match(failed(verdicts(facts({ listeners: [] })))[0]?.text ?? '', /nothing listens on :3000/)
  })

  it('fails, and goes no further, without a CLI or a running Tailscale', () => {
    assert.deepEqual(of(verdicts(facts({ status: null })), 'PH-no-funnel'), [])
    assert.equal(failed(verdicts(facts({ status: null }))).length, 1)
    assert.match(
      failed(verdicts(facts({ status: { BackendState: 'Stopped' } })))[0]?.text ?? '',
      /Tailscale is Stopped/,
    )
  })

  it('fails while the tailnet has no HTTPS certificates', () => {
    const found = verdicts(facts({ status: { BackendState: 'Running', CertDomains: null } }))
    assert.match(failed(found)[0]?.text ?? '', /HTTPS certificates/)
  })

  it('fails while the planner on the port is the Vite dev server, behind Serve or not (PH-built-only)', () => {
    const found = verdicts(facts({ devServer: true }))
    assert.deepEqual(of(found, 'PH-built-only'), ['fail'])
    assert.match(failed(found)[0]?.text ?? '', /dev server.*\/@fs\//)
    assert.deepEqual(of(verdicts(facts()), 'PH-built-only'), ['ok'])
    assert.deepEqual(of(verdicts(facts({ devServer: null })), 'PH-built-only'), ['fail'])
  })

  it('says nothing of the dev server while nothing listens on the port', () => {
    assert.deepEqual(of(verdicts(facts({ listeners: [], devServer: false })), 'PH-built-only'), [])
  })
})

describe('the dev server behind Tailscale', () => {
  const config = readFileSync(join(import.meta.dirname, '..', 'apps', 'web', 'vite.config.ts'), 'utf8')

  it('admits no tailnet host and keeps the plan data and .claude out of /@fs/ (PH-dev-closed)', () => {
    assert.doesNotMatch(config, /allowedHosts/)
    assert.doesNotMatch(config, /ts\.net/)
    assert.match(config, /'\*\*\/plan-data\/data\/!\(plan\.json\)'/)
    assert.match(config, /'\*\*\/plan-data\/data\/\*\/\*\*'/)
    assert.match(config, /'\*\*\/\.claude\/\*\*'/)
    assert.match(config, /'\*\*\/\.git\/\*\*'/)
  })
})
