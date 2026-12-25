import { failureMessage, type PlanFailure, type Result } from '@lc/plan-service'

const STATUS: Readonly<Record<PlanFailure['kind'], number>> = {
  'signed-out': 401,
  forbidden: 403,
  'not-found': 404,
  conflict: 409,
  stale: 412,
  invalid: 422,
}

/** The HTTP status of a failure, as every route answers it. */
export const statusOf = (failure: PlanFailure): number => STATUS[failure.kind]

/** A failure as an `/api/*` route answers it: `{ ok: false, problem: { message } }` with its status. */
export const failed = (failure: PlanFailure): Response =>
  Response.json({ ok: false, problem: { message: failureMessage(failure) } }, { status: statusOf(failure) })

/** A request an `/api/*` route cannot read, answered as a failure is: `{ ok: false, problem: { message } }`, 422. */
export const unreadable = (err: unknown): Response =>
  Response.json({ ok: false, problem: { message: err instanceof Error ? err.message : String(err) } }, { status: 422 })

/**
 * What a server function answers for a call on the plan: its value, or its failure thrown as an error whose message
 * the page shows.
 */
export function unwrap<T>(result: Result<T, PlanFailure>): T {
  if (!result.ok) throw new Error(failureMessage(result.error))
  return result.value
}

/**
 * What a server function answers for a write over the revision of the plan it was worked out on: `stored`, or `stale`
 * when the plan was written since, which is an answer and not an error; any other failure is thrown as `unwrap` throws
 * it.
 */
export function storedOrStale(result: Result<unknown, PlanFailure>): 'stored' | 'stale' {
  if (result.ok) return 'stored'
  if (result.error.kind === 'stale') return 'stale'
  throw new Error(failureMessage(result.error))
}

/** What an `/api/*` route answers for a call on the plan: `ok` builds the answer from its value, else `failed`. */
export function respond<T>(result: Result<T, PlanFailure>, ok: (value: T) => Response): Response {
  return result.ok ? ok(result.value) : failed(result.error)
}
