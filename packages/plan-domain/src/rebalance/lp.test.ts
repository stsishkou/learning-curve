import { describe, expect, test } from 'vitest'

import { solveInOrder, type LpModel, type LpSolution, type Solve } from './lp'

const model: Omit<LpModel, 'objective'> = {
  variables: [
    { name: 'x', kind: 'integer', lower: 0, upper: 10 },
    { name: 'y', kind: 'integer', lower: 0, upper: 10 },
  ],
  constraints: [
    {
      name: 'enough',
      terms: [
        { v: 'x', c: 1 },
        { v: 'y', c: 1 },
      ],
      op: '>=',
      rhs: 4,
    },
  ],
}
const X = [{ v: 'x', c: 1 }]
const Y = [{ v: 'y', c: 1 }]

const answer = (status: LpSolution['status'], objective = 0, gap = 0): LpSolution => ({
  status,
  values: { x: 0, y: 4 },
  objective,
  gap,
})

/** A solver that hands out the given answers in turn and keeps what it was asked. */
function recording(...answers: LpSolution[]) {
  const asked: {
    model: LpModel
    timeLimit: number
    nodeLimit: number | undefined
    start: Record<string, number> | undefined
  }[] = []
  const solve: Solve = (sent, { timeLimit, nodeLimit, start }) => {
    asked.push({ model: sent, timeLimit, nodeLimit, start })
    return Promise.resolve(answers[asked.length - 1] ?? answer('error'))
  }
  return { asked, solve }
}

describe('solveInOrder', () => {
  test('solves the levels in turn, each bound by the best of the levels before it', async () => {
    const { asked, solve } = recording(answer('optimal', 0), answer('optimal', 4))
    const result = await solveInOrder(model, [X, Y], solve)
    expect(asked.map((a) => a.model.objective)).toEqual([X, Y])
    expect(asked[0]?.model.constraints).toEqual(model.constraints)
    expect(asked[1]?.model.constraints).toEqual([
      ...model.constraints,
      { name: 'level_1', terms: X, op: '<=', rhs: 1e-6 },
    ])
    expect(result).toEqual({ values: { x: 0, y: 4 }, provenBest: true, gap: 0 })
  })

  test('scales the slack of a bound with the size of the value', async () => {
    const { asked, solve } = recording(answer('optimal', -2000), answer('optimal', 4))
    await solveInOrder(model, [X, Y], solve)
    expect(asked[1]?.model.constraints.at(-1)?.rhs).toBeCloseTo(-2000 + 0.002, 9)
  })

  test('starts each level from the solution of the level before it, which still meets every bound', async () => {
    const { asked, solve } = recording(answer('optimal', 0), answer('optimal', 4))
    await solveInOrder(model, [X, Y], solve)
    expect(asked.map((a) => a.start)).toEqual([undefined, { x: 0, y: 4 }])
  })

  test('starts the first level from a given feasible solution', async () => {
    const { asked, solve } = recording(answer('optimal', 0), answer('optimal', 4))
    await solveInOrder(model, [X, Y], solve, { start: { x: 1, y: 1 } })
    expect(asked.map((a) => a.start)).toEqual([
      { x: 1, y: 1 },
      { x: 0, y: 4 },
    ])
  })

  test('gives every level a count of nodes, and ten seconds as a guard, unless told otherwise', async () => {
    const { asked, solve } = recording(answer('optimal'), answer('optimal'))
    await solveInOrder(model, [X], solve)
    await solveInOrder(model, [Y], solve, { timeLimit: 5, nodeLimit: 7 })
    expect(asked.map((a) => [a.timeLimit, a.nodeLimit])).toEqual([
      [10, 1000],
      [5, 7],
    ])
  })

  test('keeps the best found at the count of nodes, but not as proven best, with the largest gap', async () => {
    const found = { ...answer('work-limit', 4, 0.01), values: { x: 1, y: 3 } }
    const { solve } = recording(answer('work-limit', 3, 0.05), found)
    expect(await solveInOrder(model, [X, Y], solve)).toEqual({ values: { x: 1, y: 3 }, provenBest: false, gap: 0.05 })
  })

  test('drops a level the clock stopped and solves none after it: the answer is that of the levels before', async () => {
    const cut = { ...answer('time-limit', 4, 0.2), values: { x: 9, y: 9 } }
    const { asked, solve } = recording(answer('optimal', 0), cut, answer('optimal'))
    const result = await solveInOrder(model, [X, Y, X], solve)
    expect(result).toEqual({ values: { x: 0, y: 4 }, provenBest: false, gap: 0.2 })
    expect(asked).toHaveLength(2)
    const first = recording(cut)
    expect(await solveInOrder(model, [X], first.solve, { start: { x: 1, y: 1 } })).toMatchObject({
      values: { x: 1, y: 1 },
      provenBest: false,
    })
  })

  test('throws when the first level has no solution', async () => {
    await expect(solveInOrder(model, [X], recording(answer('infeasible')).solve)).rejects.toThrow(
      'The model has no solution',
    )
    await expect(solveInOrder(model, [X], recording(answer('error')).solve)).rejects.toThrow(
      'The model has no solution',
    )
  })

  test('keeps the levels it solved when a later one fails', async () => {
    const { solve } = recording(answer('optimal', 0), answer('error'))
    expect(await solveInOrder(model, [X, Y], solve)).toEqual({ values: { x: 0, y: 4 }, provenBest: false, gap: 0 })
  })

  test('holds a level already at its floor without a solve, bound all the same', async () => {
    const { asked, solve } = recording(answer('optimal', 4))
    const result = await solveInOrder(model, [X, Y], solve, { start: { x: 0, y: 4 } })
    expect(asked.map((a) => a.model.objective)).toEqual([Y])
    expect(asked[0]?.model.constraints.at(-1)).toEqual({ name: 'level_1', terms: X, op: '<=', rhs: 1e-6 })
    expect(result).toEqual({ values: { x: 0, y: 4 }, provenBest: true, gap: 0 })
  })

  test('solves a level whose terms could go below 0, even at 0', async () => {
    const { asked, solve } = recording(answer('optimal', 0))
    await solveInOrder(model, [[{ v: 'x', c: -1 }]], solve, { start: { x: 0, y: 4 } })
    expect(asked).toHaveLength(1)
  })
})
