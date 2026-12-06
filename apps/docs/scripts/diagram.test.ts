import assert from 'node:assert/strict'
import { test } from 'node:test'

import { edgeMarks, sequenceLayout, topologyLayout } from '../src/components/diagram-layout.ts'
import { codeLabels, danglingRefs, labelProblems } from '../src/content/diagrams/labels.ts'
import type { SequenceDiagram, TopologyDiagram } from '../src/content/diagrams/types.ts'

const press: SequenceDiagram = {
  kind: 'sequence',
  title: 'A press',
  actors: [
    { id: 'page', label: 'Focus page' },
    { id: 'route', label: { text: '/api/focus', file: 'apps/web/src/routes/api/focus.ts' } },
    { id: 'service', label: { text: 'FocusService', file: 'packages/plan-service/src/services/focus.ts' } },
  ],
  messages: [
    { from: 'page', to: 'route', label: 'POST start' },
    { from: 'route', to: 'service', label: { text: 'command', file: 'packages/plan-service/src/services/focus.ts' } },
    { from: 'service', to: 'page', label: 'snapshot', reply: true },
  ],
}

const run: TopologyDiagram = {
  kind: 'topology',
  title: 'What runs where',
  lanes: [
    { id: 'outside', label: 'Outside' },
    { id: 'host', label: 'Host' },
  ],
  nodes: [
    { id: 'proxy', lane: 'outside', label: 'Caddy' },
    { id: 'planner', lane: 'host', label: { text: 'planner', file: 'compose.yaml' } },
    { id: 'volume', lane: 'host', label: 'plan-data' },
  ],
  edges: [
    { from: 'proxy', to: 'planner', label: { text: '3000', file: 'compose.yaml' }, runtime: true },
    { from: 'planner', to: 'volume' },
  ],
}

void test('codeLabels gives the labels that name code, actors or nodes first', () => {
  assert.deepEqual(
    codeLabels(press).map((label) => label.text),
    ['/api/focus', 'FocusService', 'command'],
  )
  assert.deepEqual(
    codeLabels(run).map((label) => label.text),
    ['planner', '3000'],
  )
})

void test('danglingRefs names what points at nothing', () => {
  assert.deepEqual(danglingRefs(press), [])
  assert.deepEqual(danglingRefs({ ...press, messages: [...press.messages, { from: 'page', to: 'srv', label: 'x' }] }), [
    'message 4: unknown actor "srv"',
  ])
  assert.deepEqual(
    danglingRefs({
      ...run,
      nodes: [...run.nodes, { id: 'api', lane: 'x', label: 'API' }],
      edges: [{ from: 'planner', to: 'db' }],
    }),
    ['node "api": unknown lane "x"', 'edge 1: unknown node "db"'],
  )
})

void test('labelProblems fails a label whose file is missing or does not hold its text', () => {
  const files: Record<string, string> = { 'compose.yaml': 'services:\n  planner:\n    ports: 3001\n' }
  assert.deepEqual(
    labelProblems('container', 'run', run, (file) => files[file] ?? null, 'abc1234'),
    ['container: diagram run: "3000" is not in compose.yaml at abc1234'],
  )
  assert.deepEqual(
    labelProblems('container', 'run', run, () => null, 'abc1234'),
    [
      'container: diagram run: compose.yaml does not exist at abc1234',
      'container: diagram run: compose.yaml does not exist at abc1234',
    ],
  )
})

void test('sequenceLayout spreads the actors evenly and gives each message a row', () => {
  const layout = sequenceLayout(press, 900)
  assert.deepEqual(
    layout.actors.map((actor) => actor.x),
    [150, 450, 750],
  )
  const ys = layout.rows.map((row) => row.y)
  assert.deepEqual(
    ys,
    ys.toSorted((a, b) => a - b),
  )
  assert.equal(new Set(ys).size, 3)
  assert.deepEqual(
    layout.rows.map((row) => [row.x1, row.x2]),
    [
      [150, 450],
      [450, 750],
      [750, 150],
    ],
  )
  assert.ok(layout.height > (ys.at(-1) ?? 0))
})

void test('topologyLayout keeps a node in its lane and one node to a row of it', () => {
  const layout = topologyLayout(run, 800)
  const lane = (id: string) => layout.lanes.find((entry) => entry.id === id)
  for (const node of layout.nodes) {
    const home = lane(run.nodes.find((entry) => entry.id === node.id)?.lane ?? '')
    assert.ok(home && node.x >= home.x && node.x + node.w <= home.x + home.w, node.id)
  }
  const [, planner, volume] = layout.nodes
  assert.ok(planner && volume && volume.y >= planner.y + planner.h)
})

void test('edgeMarks keeps short labels on their arrows and numbers them all once one does not fit', () => {
  assert.deepEqual(
    edgeMarks(run, topologyLayout(run, 960)),
    run.edges.map(() => null),
  )
  const wordy: TopologyDiagram = {
    ...run,
    edges: [
      { from: 'proxy', to: 'planner', label: 'forwards every request it has let through' },
      { from: 'planner', to: 'volume' },
      { from: 'planner', to: 'volume', label: 'writes' },
    ],
  }
  assert.deepEqual(edgeMarks(wordy, topologyLayout(wordy, 960)), [1, null, 2])
})
