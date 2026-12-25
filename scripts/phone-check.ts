/**
 * `pnpm run phone:check`: whether the phone reaches this Mac's planner through Tailscale Serve, and nothing wider does
 * (docs/phone.md, docs/specs/phone.md). Read-only: it reads `tailscale status`, `tailscale serve status` and `lsof`,
 * asks the port for Vite's client script, and changes nothing. `PORT` names the server's port, 3000 by default.
 */
import { spawnSync } from 'node:child_process'

export interface Facts {
  port: number
  /** `tailscale status --json`; null when there is no CLI or the daemon did not answer */
  status: unknown
  /** `tailscale serve status --json` */
  serve: unknown
  /** The addresses a process listens on at `port`, as lsof prints them: `127.0.0.1`, `[::1]`, `*` */
  listeners: string[]
  /** Vite's client script answers on `port`: the dev server, not the built one; null when it gave no answer in time */
  devServer: boolean | null
}

export type Level = 'ok' | 'warn' | 'fail'

export interface Verdict {
  level: Level
  rule: string
  text: string
}

interface Route {
  /** The served name and port, `mac.tailnet.ts.net:443` */
  served: string
  proxy: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The proxies of a serve config, the foreground ones (`tailscale serve` without `--bg`) included. */
function routesOf(serve: unknown): Route[] {
  if (!isRecord(serve)) return []
  const web = serve['Web']
  const own = isRecord(web)
    ? Object.entries(web).flatMap(([served, config]) => {
        const handlers = isRecord(config) ? config['Handlers'] : undefined
        return isRecord(handlers)
          ? Object.values(handlers).flatMap((handler) => {
              const proxy = isRecord(handler) ? handler['Proxy'] : undefined
              return typeof proxy === 'string' ? [{ served, proxy }] : []
            })
          : []
      })
    : []
  const foreground = serve['Foreground']
  return [...own, ...(isRecord(foreground) ? Object.values(foreground).flatMap(routesOf) : [])]
}

function funnelsOf(serve: unknown): string[] {
  if (!isRecord(serve)) return []
  const allowed = serve['AllowFunnel']
  const own = isRecord(allowed) ? Object.keys(allowed).filter((served) => allowed[served] === true) : []
  const foreground = serve['Foreground']
  return [...own, ...(isRecord(foreground) ? Object.values(foreground).flatMap(funnelsOf) : [])]
}

/** Where a proxy sends: Serve writes a bare port as `http://127.0.0.1:<port>`. */
function targetOf(proxy: string): { host: string; port: number } | null {
  const full = /^\d+$/.test(proxy) ? `http://127.0.0.1:${proxy}` : proxy.includes('://') ? proxy : `http://${proxy}`
  try {
    const url = new URL(full)
    return { host: url.hostname, port: Number(url.port || (url.protocol === 'https:' ? 443 : 80)) }
  } catch {
    return null
  }
}

const LOOPBACK = new Set(['127.0.0.1', '[::1]', 'localhost'])
const ANY = new Set(['*', '0.0.0.0', '[::]'])

/** Whether a server listening on `listeners` accepts a connection to `host` */
function accepts(listeners: string[], host: string): boolean {
  if (listeners.some((address) => ANY.has(address))) return true
  if (host === 'localhost') return listeners.some((address) => LOOPBACK.has(address))
  return listeners.includes(host)
}

const address = (served: string) => `https://${served.replace(/:443$/, '')}`

/** What holds and what does not, from what was read. Pure, so the rules are tested without Tailscale. */
export function verdicts({ port, status, serve, listeners, devServer }: Facts): Verdict[] {
  const out: Verdict[] = []
  const say = (level: Level, rule: string, text: string) => out.push({ level, rule, text })

  if (listeners.length === 0) say('fail', 'PH-reach-serve', `nothing listens on :${port}: start the planner first`)
  else {
    const wide = listeners.filter((listener) => !LOOPBACK.has(listener))
    if (wide.length > 0)
      say(
        'warn',
        'PH-loopback',
        `the planner listens on ${wide.join(', ')}:${port}, which the Wi-Fi reaches too: start it with HOST=127.0.0.1`,
      )
    else say('ok', 'PH-loopback', `the planner listens on ${listeners.join(', ')}:${port} only`)
    if (devServer)
      say(
        'fail',
        'PH-built-only',
        `:${port} is the Vite dev server, which hands out raw workspace files through /@fs/, calendar tokens ` +
          'included: serve the built server only (pnpm run build, then HOST=127.0.0.1 pnpm start)',
      )
    else if (devServer === null)
      say(
        'fail',
        'PH-built-only',
        `:${port} did not answer in time, so it may be the Vite dev server: check again before serving it`,
      )
    else say('ok', 'PH-built-only', `:${port} is not the Vite dev server`)
  }

  if (!isRecord(status)) {
    say('fail', 'PH-reach-serve', 'no Tailscale CLI answered: install Tailscale and sign in (docs/phone.md)')
    return out
  }
  if (status['BackendState'] !== 'Running') {
    say('fail', 'PH-reach-serve', `Tailscale is ${String(status['BackendState'] ?? 'not running')}: connect it`)
    return out
  }
  const certs = status['CertDomains']
  if (!Array.isArray(certs) || certs.length === 0)
    say(
      'fail',
      'PH-reach-serve',
      'the tailnet has no HTTPS certificates: turn on MagicDNS and HTTPS in the admin console',
    )

  const funnels = funnelsOf(serve)
  if (funnels.length > 0)
    say(
      'fail',
      'PH-no-funnel',
      `Funnel is on for ${funnels.map(address).join(', ')}: the planner, which has no sign-in, is on the internet`,
    )
  else say('ok', 'PH-no-funnel', 'Funnel is off')

  const routes = routesOf(serve).filter((route) => targetOf(route.proxy)?.port === port)
  if (routes.length === 0) {
    say('fail', 'PH-reach-serve', `Serve sends nothing to :${port}: run \`tailscale serve --bg ${port}\``)
    return out
  }
  for (const route of routes) {
    const target = targetOf(route.proxy)
    if (target && listeners.length > 0 && !accepts(listeners, target.host))
      say(
        'fail',
        'PH-reach-serve',
        `Serve sends ${address(route.served)} to ${route.proxy}, but the planner listens on ${listeners.join(', ')} only`,
      )
    else say('ok', 'PH-reach-serve', `Serve sends ${address(route.served)} to ${route.proxy}`)
  }
  return out
}

/** The CLI on the path, else the one inside the Mac app */
const CLIS = ['tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale']

function readJson(command: string, args: string[]): unknown {
  const run = spawnSync(command, args, { encoding: 'utf8' })
  if (run.status !== 0 || !run.stdout) return null
  try {
    const value: unknown = JSON.parse(run.stdout)
    return value
  } catch {
    return null
  }
}

/** Whether Vite's client script answers on the port: only the dev server serves it. */
async function isDevServer(port: number): Promise<boolean | null> {
  try {
    const response = await fetch(`http://localhost:${port}/@vite/client`, { signal: AbortSignal.timeout(5000) })
    return response.ok && (response.headers.get('content-type') ?? '').includes('javascript')
  } catch {
    // A process does listen there: no answer says nothing about what it is.
    return null
  }
}

async function read(port: number): Promise<Facts> {
  const cli = CLIS.find((command) => spawnSync(command, ['version'], { encoding: 'utf8' }).status === 0)
  const lsof = spawnSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fn'], { encoding: 'utf8' })
  const listeners = (lsof.stdout ?? '')
    .split('\n')
    .filter((line) => line.startsWith('n'))
    .map((line) => line.slice(1).replace(/:\d+$/, ''))
  return {
    port,
    status: cli ? readJson(cli, ['status', '--json']) : null,
    serve: cli ? readJson(cli, ['serve', 'status', '--json']) : null,
    listeners: [...new Set(listeners)],
    devServer: listeners.length > 0 && (await isDevServer(port)),
  }
}

if (import.meta.main) {
  const found = verdicts(await read(Number(process.env['PORT'] ?? 3000)))
  for (const { level, rule, text } of found) console.log(`${level.padEnd(4)}  ${rule.padEnd(14)}  ${text}`)
  process.exitCode = found.some((verdict) => verdict.level === 'fail') ? 1 : 0
}
