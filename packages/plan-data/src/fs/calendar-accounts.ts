import { createHash, randomBytes } from 'node:crypto'
import { join } from 'node:path'

import {
  CALENDAR_PROVIDERS,
  isCalendarProvider,
  newConnectionId,
  providerOfConnection,
  type CalendarProvider,
} from '@lc/plan-domain'
import {
  CalendarAuthError,
  type CalendarConnection,
  type CalendarConnector,
  type CalendarSignIn,
  type CalendarTokens,
} from '@lc/plan-service'

import { readObject, writeJsonAtomic } from './files'

const PENDING_FOR = 10 * 60_000
const TIMEOUT = 15_000

interface Pending {
  state: string
  verifier: string
  redirect: string
  at: number
  /** The connection the sign-in is for; absent for an account not connected yet */
  connection?: string | undefined
  /** The sign-in asked to read the account's own calendars too */
  reads?: boolean | undefined
}

/** What `local.json` keeps under an app's name: its client, and the sign-in under way. */
interface App {
  clientId?: string | undefined
  clientSecret?: string | undefined
  /** The one account an app had before connections; read as the app's first connection until that is written */
  refreshToken?: string | undefined
  connectedAt?: number | undefined
  pending?: Pending | undefined
}

/** What `local.json` keeps of one connection under `connections`. */
interface Kept {
  provider: CalendarProvider
  account: string | null
  refreshToken?: string | undefined
  connectedAt?: number | undefined
  /** The scope the app granted at the last sign-in or renewal; absent in a connection kept before it was */
  scope?: string | undefined
}

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const field = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined)
const base64url = (bytes: Buffer) => bytes.toString('base64url')
const sameAccount = (a: string | null, b: string | null) =>
  a !== null && b !== null && a.toLowerCase() === b.toLowerCase()

/** What the host sets of a calendar app's OAuth client; a field left empty falls back to the saved one. */
export type HostClients = Partial<Record<CalendarProvider, { readonly id: string; readonly secret: string }>>

/**
 * The host's accounts in each calendar app, signed in with the person's own OAuth client, one client per app: the
 * client under the app's name in `local.json`, each account under `connections` by its connection id, with its
 * address and refresh token. The file is readable by its owner only and never leaves the server. Connections belong
 * to the host, whichever owner a token is asked for.
 *
 * Today's single account of an app (a refresh token under the app's name) is read as the connection named by the app
 * and moves under `connections` at its first write; its address is learnt from the app the first time a token is
 * fetched for it.
 *
 * Beyond the ports: the file is replaced by a rename and keeps every other setting in it; access tokens are kept in
 * memory, per process, until a minute before they expire.
 */
export function createFsCalendarAccounts(
  dir: string,
  connectors: Readonly<Record<CalendarProvider, CalendarConnector>>,
  clientsFromHost: HostClients,
): { readonly signIn: CalendarSignIn; readonly tokens: CalendarTokens } {
  const file = join(dir, 'local.json')
  const cached = new Map<string, { token: string; until: number }>()

  const connectionOf = (id: string, kept: Kept): CalendarConnection => ({
    id,
    provider: kept.provider,
    account: kept.account,
    connectedAt: kept.refreshToken ? (kept.connectedAt ?? 0) : null,
    reads: connectors[kept.provider].auth.reads(kept.scope ?? ''),
  })

  function readApp(provider: CalendarProvider): App {
    const app = readObject(file)[provider]
    const pending = field(app, 'pending')
    const state = text(field(pending, 'state'))
    const verifier = text(field(pending, 'verifier'))
    const redirect = text(field(pending, 'redirect'))
    const at = field(pending, 'at')
    const since = field(app, 'connectedAt')
    return {
      clientId: text(field(app, 'clientId')),
      clientSecret: text(field(app, 'clientSecret')),
      refreshToken: text(field(app, 'refreshToken')),
      connectedAt: typeof since === 'number' ? since : undefined,
      pending:
        state && verifier && redirect && typeof at === 'number'
          ? {
              state,
              verifier,
              redirect,
              at,
              connection: text(field(pending, 'connection')),
              reads: field(pending, 'reads') === true ? true : undefined,
            }
          : undefined,
    }
  }

  function writeApp(provider: CalendarProvider, patch: App) {
    writeJsonAtomic(file, { ...readObject(file), [provider]: { ...readApp(provider), ...patch } }, 0o600)
  }

  /** Every connection, the ones kept under `connections` and an app's account from before them. */
  function readKept(): Map<string, Kept> {
    const kept = new Map<string, Kept>()
    const stored = field(readObject(file), 'connections')
    for (const [id, value] of Object.entries(isRecord(stored) ? stored : {})) {
      const provider = field(value, 'provider')
      const since = field(value, 'connectedAt')
      if (!isCalendarProvider(provider) || providerOfConnection(id) !== provider) continue
      kept.set(id, {
        provider,
        account: text(field(value, 'account')) ?? null,
        refreshToken: text(field(value, 'refreshToken')),
        connectedAt: typeof since === 'number' ? since : undefined,
        scope: text(field(value, 'scope')),
      })
    }
    for (const provider of CALENDAR_PROVIDERS) {
      const { refreshToken, connectedAt } = readApp(provider)
      if (refreshToken && !kept.has(provider))
        kept.set(provider, { provider, account: null, refreshToken, connectedAt })
    }
    return kept
  }

  /** Keeps `patch` over the connection `id`; the account from before connections leaves the app's entry then. */
  function writeKept(id: string, patch: Partial<Kept> & Pick<Kept, 'provider'>) {
    const before = readKept().get(id)
    const all = readObject(file)
    const stored = field(all, 'connections')
    const next = { ...before, account: before?.account ?? null, ...patch }
    const legacy = id === patch.provider && isRecord(all[patch.provider])
    const app = { ...readApp(patch.provider), refreshToken: undefined, connectedAt: undefined }
    writeJsonAtomic(
      file,
      {
        ...all,
        ...(legacy ? { [patch.provider]: app } : {}),
        connections: { ...(isRecord(stored) ? stored : {}), [id]: next },
      },
      0o600,
    )
  }

  const isStored = (id: string) => field(field(readObject(file), 'connections'), id) !== undefined

  function clientOf(provider: CalendarProvider): { id: string; secret: string } | null {
    const host = clientsFromHost[provider]
    const saved = readApp(provider)
    const id = text(host?.id) ?? saved.clientId
    const secret = text(host?.secret) ?? saved.clientSecret
    return id && secret ? { id, secret } : null
  }

  async function tokenRequest(provider: CalendarProvider, params: Record<string, string>) {
    const { auth } = connectors[provider]
    const client = clientOf(provider)
    if (!client) throw new CalendarAuthError('client')
    const response = await fetch(auth.token, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: client.id,
        client_secret: client.secret,
        ...(auth.scopeOnToken ? { scope: auth.scope } : {}),
        ...params,
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    })
    const data: unknown = await response.json().catch(() => null)
    const error = text(field(data, 'error'))
    if (!response.ok) {
      const refused = error === 'invalid_client' || error === 'unauthorized_client'
      const reason = error === 'invalid_grant' ? 'reconnect' : refused ? 'client' : 'token'
      throw new CalendarAuthError(reason, error, text(field(data, 'error_description')))
    }
    const token = text(field(data, 'access_token'))
    const expires = field(data, 'expires_in')
    if (!token) throw new CalendarAuthError('token', 'no access token')
    return {
      token,
      until: Date.now() + (typeof expires === 'number' ? expires - 60 : 0) * 1000,
      refresh: text(field(data, 'refresh_token')),
      scope: text(field(data, 'scope')),
      idToken: text(field(data, 'id_token')) ?? null,
    }
  }

  /** The account's address as the app tells it; null when it does not, never a failure. */
  async function accountOf(provider: CalendarProvider, grant: { access: string; idToken: string | null }) {
    try {
      return await connectors[provider].accountOf(grant)
    } catch {
      return null
    }
  }

  /** A fresh access token for the connection `id`, which also learns the account's address when it is not known. */
  async function refreshed(id: string, kept: Kept & { refreshToken: string }): Promise<string> {
    try {
      const grant = await tokenRequest(kept.provider, { grant_type: 'refresh_token', refresh_token: kept.refreshToken })
      cached.set(id, { token: grant.token, until: grant.until })
      const account = kept.account ?? (await accountOf(kept.provider, { access: grant.token, idToken: grant.idToken }))
      const renewed = grant.refresh && grant.refresh !== kept.refreshToken
      const scope = grant.scope ?? kept.scope
      if (renewed || account !== kept.account || scope !== kept.scope || !isStored(id)) {
        writeKept(id, { provider: kept.provider, account, refreshToken: grant.refresh ?? kept.refreshToken, scope })
      }
      return grant.token
    } catch (err) {
      if (err instanceof CalendarAuthError && err.reason === 'reconnect') {
        writeKept(id, { provider: kept.provider, refreshToken: undefined })
      }
      throw err
    }
  }

  /** Learns the address of each signed-in connection of `provider` that has none, so a sign-in can find its own. */
  async function learnAccounts(provider: CalendarProvider) {
    for (const [id, kept] of readKept()) {
      const { refreshToken } = kept
      if (kept.provider !== provider || kept.account !== null || !refreshToken) continue
      await refreshed(id, { ...kept, refreshToken }).catch(() => undefined)
    }
  }

  const signIn: CalendarSignIn = {
    configured: (provider) => Promise.resolve(clientOf(provider) !== null),

    connections: () => {
      const all = [...readKept()].map(([id, kept]) => connectionOf(id, kept))
      return Promise.resolve(
        CALENDAR_PROVIDERS.flatMap((provider) =>
          all
            .filter((c) => c.provider === provider)
            .toSorted((a, b) => Number(b.id === provider) - Number(a.id === provider)),
        ),
      )
    },

    saveClient: (provider, id, secret) => {
      writeApp(provider, { clientId: id.trim(), clientSecret: secret.trim() })
      return Promise.resolve()
    },

    // PKCE and a one-time state tie the app's answer to this request.
    // A connection that reads asks for reading on every sign-in, so signing in again never loses it.
    connectAddress: (provider, redirect, connection, reads) => {
      const { auth } = connectors[provider]
      const client = clientOf(provider)
      if (!client) return Promise.reject(new CalendarAuthError('client'))
      const known = connection === null ? undefined : readKept().get(connection)
      const reading = reads || (known !== undefined && auth.reads(known.scope ?? ''))
      const state = base64url(randomBytes(24))
      const verifier = base64url(randomBytes(48))
      writeApp(provider, {
        pending: {
          state,
          verifier,
          redirect,
          at: Date.now(),
          connection: connection ?? undefined,
          reads: reading || undefined,
        },
      })
      const url = new URL(auth.authorize)
      url.search = new URLSearchParams({
        client_id: client.id,
        redirect_uri: redirect,
        response_type: 'code',
        scope: reading ? (auth.readScope ?? auth.scope) : auth.scope,
        ...auth.page,
        state,
        code_challenge: base64url(createHash('sha256').update(verifier).digest()),
        code_challenge_method: 'S256',
      }).toString()
      return Promise.resolve(url.href)
    },

    pending: (provider, state) => {
      const { pending } = readApp(provider)
      const live = pending?.state === state && Date.now() - pending.at <= PENDING_FOR
      return Promise.resolve(live ? { connection: pending.connection ?? null, reads: pending.reads === true } : null)
    },

    finishConnect: async (provider, code, state) => {
      const { pending } = readApp(provider)
      if (!pending || pending.state !== state || Date.now() - pending.at > PENDING_FOR) {
        throw new CalendarAuthError('state')
      }
      writeApp(provider, { pending: undefined })
      const grant = await tokenRequest(provider, {
        grant_type: 'authorization_code',
        code,
        redirect_uri: pending.redirect,
        code_verifier: pending.verifier,
      })
      // The app's page may let the person untick access to the calendars; the sign-in is then of no use.
      if (grant.scope && !connectors[provider].auth.granted(grant.scope)) throw new CalendarAuthError('scope')
      if (!grant.refresh) throw new CalendarAuthError('token', 'no refresh token')
      const account = await accountOf(provider, { access: grant.token, idToken: grant.idToken })
      if (account !== null) await learnAccounts(provider)
      const kept = [...readKept()].filter(([, c]) => c.provider === provider)
      // One account, one connection: its address finds it; else the connection the sign-in was started for takes
      // the account, unless that one is known to be another account's.
      const asked = kept.find(([id]) => id === pending.connection)?.[1]
      const id =
        kept.find(([, c]) => sameAccount(c.account, account))?.[0] ??
        (pending.connection && asked && (asked.account === null || account === null) ? pending.connection : null) ??
        newConnectionId(
          provider,
          kept.map(([taken]) => taken),
          () => randomBytes(4).toString('hex'),
        )
      const known = kept.find(([taken]) => taken === id)?.[1]
      writeKept(id, {
        provider,
        account: account ?? known?.account ?? null,
        refreshToken: grant.refresh,
        connectedAt: Date.now(),
        scope: grant.scope,
      })
      cached.set(id, { token: grant.token, until: grant.until })
      const now = readKept().get(id)
      if (!now) throw new CalendarAuthError('token', 'the connection was not kept')
      return connectionOf(id, now)
    },

    disconnect: async (id) => {
      const kept = readKept().get(id)
      if (!kept) return
      writeKept(id, { provider: kept.provider, refreshToken: undefined, connectedAt: undefined })
      cached.delete(id)
      const { revoke } = connectors[kept.provider].auth
      if (!kept.refreshToken || !revoke) return
      await fetch(revoke, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: kept.refreshToken }),
        signal: AbortSignal.timeout(TIMEOUT),
      }).catch(() => undefined)
    },
  }

  // A refresh token that comes back renewed replaces the old one; one the app no longer takes is forgotten, so the
  // planner asks to connect again.
  const tokens: CalendarTokens = {
    token: async (_owner, id, renew) => {
      const kept = cached.get(id)
      if (!renew && kept && kept.until > Date.now()) return kept.token
      const connection = readKept().get(id)
      const refreshToken = connection?.refreshToken
      if (!connection || !refreshToken) throw new CalendarAuthError('reconnect')
      return refreshed(id, { ...connection, refreshToken })
    },
  }

  return { signIn, tokens }
}
