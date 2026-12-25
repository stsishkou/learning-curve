/** `c · v`: one term of a linear expression */
export interface LpTerm {
  v: string
  c: number
}

export interface LpVariable {
  name: string
  kind: 'binary' | 'integer' | 'continuous'
  lower: number
  /** null for no upper bound */
  upper: number | null
}

export interface LpConstraint {
  name: string
  terms: LpTerm[]
  op: '<=' | '>=' | '='
  rhs: number
}

/** A mixed-integer linear program. The objective is minimised. */
export interface LpModel {
  variables: LpVariable[]
  constraints: LpConstraint[]
  objective: LpTerm[]
}

export interface LpSolution {
  /** `work-limit`: the search stopped at its count of nodes; `time-limit`: the clock stopped it */
  status: 'optimal' | 'work-limit' | 'time-limit' | 'infeasible' | 'error'
  /** Variable values; meaningful for `optimal`, `work-limit` and `time-limit` only */
  values: Record<string, number>
  objective: number
  /** Relative distance to the proven bound; 0 when the solution is proven optimal */
  gap: number
}

/**
 * Solves one model. Injected, so the domain stays free of the solver: plan-data passes HiGHS, tests pass a fake.
 * `timeLimit` is in seconds; `nodeLimit` is a count of nodes of the search; `start` is a feasible solution to begin
 * from.
 */
export type Solve = (
  model: LpModel,
  options: { timeLimit: number; nodeLimit?: number | undefined; start?: Record<string, number> | undefined },
) => Promise<LpSolution>

/**
 * The nodes a level may search. A count cuts the search at the same step on every run and every machine, so the
 * answer of a stopped level is still the answer to the question. On the owner's plan every level is proven at its
 * first node; the count is for a plan whose search grows.
 */
export const NODE_LIMIT = 1000

/**
 * The seconds a level may take: a guard, not the usual stop. Where the clock cuts depends on the machine, so a
 * level it stops is dropped. The owner's hardest request needs 3.5 s for one level.
 */
export const TIME_GUARD = 10

export interface OrderedSolution {
  values: Record<string, number>
  /** False when any level stopped at a limit, or a later level failed */
  provenBest: boolean
  /** The largest gap of a level that stopped at a limit */
  gap: number
}

/**
 * Minimises the levels one after another: each level is solved with every level before it held at its best value,
 * so a later aim can never buy itself a worse result in an earlier one. The slack keeps a bound that the solver
 * met within its own tolerance from making the next model infeasible. `start`, a feasible solution, is where the
 * first level begins.
 *
 * A level stopped at `nodeLimit` keeps the best it found. A level stopped by the clock, `timeLimit` seconds, is
 * dropped with every level after it: the answer is then that of the levels before, the same on every run.
 *
 * A level whose terms cannot go below 0 (each a non-negative coefficient on a variable bounded below by 0) and that is
 * 0 already in the solution so far is at its best: it is bound there without a solve.
 */
export async function solveInOrder(
  model: Omit<LpModel, 'objective'>,
  levels: LpTerm[][],
  solve: Solve,
  {
    timeLimit = TIME_GUARD,
    nodeLimit = NODE_LIMIT,
    start,
  }: { timeLimit?: number; nodeLimit?: number; start?: Record<string, number> | undefined } = {},
): Promise<OrderedSolution> {
  const constraints = [...model.constraints]
  const floors = new Map(model.variables.map((v) => [v.name, v.lower]))
  const atFloor = (objective: LpTerm[], at: Record<string, number> | undefined) =>
    at !== undefined &&
    objective.every(({ v, c }) => c >= 0 && (floors.get(v) ?? Number.NEGATIVE_INFINITY) >= 0) &&
    objective.reduce((sum, { v, c }) => sum + c * (at[v] ?? 0), 0) <= 1e-9
  let values = start
  let provenBest = true
  let gap = 0
  for (const [index, objective] of levels.entries()) {
    if (atFloor(objective, values)) {
      constraints.push({ name: `level_${index + 1}`, terms: objective, op: '<=', rhs: 1e-6 })
      continue
    }
    // The level before's solution meets every bound so far, so a level stopped at a limit keeps at least that.
    // oxlint-disable-next-line no-await-in-loop -- each level needs the bounds of the levels before it
    const solution = await solve(
      { variables: model.variables, constraints: [...constraints], objective },
      { timeLimit, nodeLimit, start: values },
    )
    if (solution.status === 'infeasible' || solution.status === 'error') {
      if (index === 0) throw new Error('The model has no solution')
      provenBest = false
      break
    }
    if (solution.status !== 'optimal') {
      provenBest = false
      gap = Math.max(gap, solution.gap)
      if (solution.status === 'time-limit' && values !== undefined) break
    }
    ;({ values } = solution)
    const rhs = solution.objective + 1e-6 * Math.max(1, Math.abs(solution.objective))
    constraints.push({ name: `level_${index + 1}`, terms: objective, op: '<=', rhs })
  }
  return { values: values ?? {}, provenBest, gap }
}
