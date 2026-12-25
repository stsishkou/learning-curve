// The diagrams of chapters 25 to 27. A label that names code is read against its file at the chapter's pin.
import type { Diagram } from './types.ts'

export const PART_7_DIAGRAMS: Readonly<Record<string, Diagram>> = {
  'edit-through-the-service': {
    kind: 'sequence',
    title: 'One update, from the route to the store and back',
    actors: [
      { id: 'client', label: 'A chat or a tool' },
      { id: 'route', label: { text: '/api/plan-update', file: 'apps/web/src/routes/api/plan-update.ts' } },
      { id: 'service', label: { text: 'PlanService', file: 'packages/plan-service/src/services/plans.ts' } },
      { id: 'store', label: { text: 'PlanRepository', file: 'packages/plan-service/src/ports/plans.ts' } },
    ],
    messages: [
      { from: 'client', to: 'route', label: 'POST an update', note: 'read by parseUpdate, previewed first' },
      {
        from: 'route',
        to: 'service',
        label: { text: 'services.plans.apply', file: 'apps/web/src/routes/api/plan-update.ts' },
        note: 'with the actor and the changes',
      },
      {
        from: 'service',
        to: 'store',
        label: { text: 'ports.plans.listOwned', file: 'packages/plan-service/src/services/place.ts' },
        note: "which plan is the actor's",
      },
      {
        from: 'service',
        to: 'store',
        label: { text: 'ports.plans.get', file: 'packages/plan-service/src/services/place.ts' },
      },
      {
        from: 'store',
        to: 'service',
        label: { text: 'StoredPlan', file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'with the revision of this read',
        reply: true,
      },
      {
        from: 'service',
        to: 'store',
        label: { text: 'ports.plans.save', file: 'packages/plan-service/src/services/plans.ts' },
        note: 'after mustOwn and applyChange',
      },
      {
        from: 'store',
        to: 'service',
        label: { text: "Result<PlanRevision, 'conflict'>", file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'a conflict: once more from the read',
        reply: true,
      },
      {
        from: 'service',
        to: 'route',
        label: { text: 'Result<PlanView, PlanFailure>', file: 'packages/plan-service/src/services/plans.ts' },
        reply: true,
      },
      {
        from: 'route',
        to: 'client',
        label: { text: 'respond', file: 'apps/web/src/server/respond.ts' },
        note: 'the report, or the status of the failure',
        reply: true,
      },
    ],
  },
  'two-writers-one-conflict': {
    kind: 'sequence',
    title: 'Two writers and one conflict',
    actors: [
      { id: 'first', label: 'First writer (web app)' },
      { id: 'repo', label: { text: 'PlanRepository', file: 'packages/plan-service/src/ports/plans.ts' } },
      { id: 'second', label: 'Second writer (MCP server)' },
    ],
    messages: [
      {
        from: 'first',
        to: 'repo',
        label: { text: 'get', file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'reads the plan at revision r0',
      },
      {
        from: 'second',
        to: 'repo',
        label: { text: 'get', file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'reads the same revision r0',
      },
      {
        from: 'second',
        to: 'repo',
        label: { text: 'save', file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'expected r0: it is current',
      },
      { from: 'repo', to: 'second', label: 'new revision r1', reply: true },
      {
        from: 'first',
        to: 'repo',
        label: { text: 'save', file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'expected r0: the plan is at r1',
      },
      {
        from: 'repo',
        to: 'first',
        label: { text: "'conflict'", file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'nothing is written',
        reply: true,
      },
      {
        from: 'first',
        to: 'repo',
        label: { text: 'retried', file: 'packages/plan-service/src/services/plans.ts' },
        note: "reads again: r1, with the second writer's change",
      },
      {
        from: 'first',
        to: 'repo',
        label: { text: 'save', file: 'packages/plan-service/src/ports/plans.ts' },
        note: 'expected r1: both changes are stored',
      },
      { from: 'repo', to: 'first', label: 'new revision r2', reply: true },
    ],
  },
  'one-suite-two-adapters': {
    kind: 'topology',
    title: 'One suite, two adapters',
    lanes: [
      { id: 'contract', label: 'The port and its suite' },
      { id: 'tests', label: 'Test files' },
      { id: 'adapters', label: 'Adapters' },
    ],
    nodes: [
      {
        id: 'port',
        lane: 'contract',
        label: { text: 'PlanRepository', file: 'packages/plan-service/src/ports/plans.ts' },
        detail: 'the interface and its TSDoc',
      },
      {
        id: 'suite',
        lane: 'contract',
        label: { text: 'describePlanRepository', file: 'packages/plan-service/src/testing/contracts/plans.ts' },
        detail: 'the promises as Vitest tests',
      },
      {
        id: 'memory-test',
        lane: 'tests',
        label: { text: 'memory PlanRepository', file: 'packages/plan-service/src/testing/memory.test.ts' },
        detail: 'plan-service, memory.test.ts',
      },
      {
        id: 'fs-test',
        lane: 'tests',
        label: { text: 'fs plans', file: 'packages/plan-data/src/fs/fs.test.ts' },
        detail: 'plan-data, fs.test.ts',
      },
      {
        id: 'memory',
        lane: 'adapters',
        label: { text: 'createMemoryPorts', file: 'packages/plan-service/src/testing/memory.ts' },
        detail: 'a variable and a counter',
      },
      {
        id: 'fs',
        lane: 'adapters',
        label: { text: 'createFsPlans', file: 'packages/plan-data/src/fs/plans.ts' },
        detail: 'three JSON files in a directory',
      },
    ],
    edges: [
      { from: 'port', to: 'suite', label: 'stated as tests' },
      { from: 'suite', to: 'memory-test', label: 'called with a factory' },
      { from: 'suite', to: 'fs-test', label: 'called with a factory' },
      {
        from: 'memory-test',
        to: 'memory',
        label: { text: 'make', file: 'packages/plan-service/src/testing/contracts/plans.ts' },
      },
      {
        from: 'fs-test',
        to: 'fs',
        label: { text: 'make', file: 'packages/plan-service/src/testing/contracts/plans.ts' },
      },
    ],
  },
  'container-topology': {
    kind: 'topology',
    title: 'The planner in a container: who talks to whom, and where the files are',
    lanes: [
      { id: 'outside', label: 'Outside Docker' },
      { id: 'services', label: 'Compose services' },
      { id: 'volumes', label: 'Named volumes' },
    ],
    nodes: [
      { id: 'browser', lane: 'outside', label: 'Browser', detail: 'a domain on a server, localhost at home' },
      {
        id: 'seed-dir',
        lane: 'outside',
        label: { text: 'PLAN_SEED_DIR', file: 'compose.yaml' },
        detail: 'a folder on the host with a plan',
      },
      {
        id: 'proxy',
        lane: 'services',
        label: { text: 'proxy', file: 'compose.yaml' },
        detail: 'Caddy: HTTPS and a password',
      },
      {
        id: 'planner',
        lane: 'services',
        label: { text: 'planner', file: 'compose.yaml' },
        detail: 'the Nitro server, run as node',
      },
      {
        id: 'seed',
        lane: 'services',
        label: { text: 'seed', file: 'compose.yaml' },
        detail: 'runs once, then exits',
      },
      {
        id: 'proxy-data',
        lane: 'volumes',
        label: { text: 'proxy-data', file: 'compose.yaml' },
        detail: 'certificates and their keys',
      },
      {
        id: 'plan-data',
        lane: 'volumes',
        label: { text: 'plan-data:/data', file: 'compose.yaml' },
        detail: 'plan, edits, history, tokens',
      },
    ],
    edges: [
      { from: 'browser', to: 'proxy', label: { text: "'443:443'", file: 'compose.yaml' }, runtime: true },
      { from: 'browser', to: 'planner', label: { text: 'PLANNER_PORT', file: 'compose.yaml' }, runtime: true },
      { from: 'proxy', to: 'planner', label: { text: 'reverse_proxy planner:3000', file: 'Caddyfile' }, runtime: true },
      { from: 'proxy', to: 'proxy-data' },
      { from: 'planner', to: 'plan-data', label: { text: 'PLAN_DATA_DIR=/data', file: 'apps/web/Dockerfile' } },
      { from: 'seed-dir', to: 'seed', label: { text: '/seed:ro', file: 'compose.yaml' } },
      { from: 'seed', to: 'plan-data', label: 'copies a plan in' },
    ],
  },
}
