// The diagrams of chapters 28 to 30. A label that names code is read against its file at the chapter's pin.
import type { Diagram } from './types.ts'

export const PART_8_DIAGRAMS: Readonly<Record<string, Diagram>> = {
  'a-press-reaches-another-screen': {
    kind: 'sequence',
    title: 'A press in one screen reaches another',
    actors: [
      { id: 'a', label: 'Screen A' },
      { id: 'routes', label: { text: '/api/focus', file: 'apps/web/src/routes/api/focus.ts' } },
      { id: 'service', label: { text: 'FocusService', file: 'packages/plan-service/src/services/focus.ts' } },
      { id: 'ports', label: 'Store and feed' },
      { id: 'b', label: 'Screen B' },
    ],
    messages: [
      {
        from: 'b',
        to: 'routes',
        label: { text: 'EventSource', file: 'apps/web/src/shell/focus-source.ts' },
        note: 'GET /api/focus/events, kept open',
      },
      {
        from: 'routes',
        to: 'service',
        label: { text: 'services.focus.watch', file: 'apps/web/src/routes/api/focus_.events.ts' },
        note: 'a listener on the feed, for the owner',
      },
      {
        from: 'a',
        to: 'routes',
        label: { text: 'POST /api/focus', file: 'apps/web/src/routes/api/focus.ts' },
        note: 'a command: type, revision, at',
      },
      {
        from: 'routes',
        to: 'service',
        label: { text: 'services.focus.command', file: 'apps/web/src/routes/api/focus.ts' },
        note: 'after parseFocusCommand',
      },
      {
        from: 'service',
        to: 'ports',
        label: { text: 'ports.focus.write', file: 'packages/plan-service/src/services/focus.ts' },
        note: 'the state from reduceFocus, at the revision read',
      },
      {
        from: 'service',
        to: 'ports',
        label: { text: 'ports.focusFeed.publish', file: 'packages/plan-service/src/services/focus.ts' },
      },
      {
        from: 'routes',
        to: 'a',
        label: 'the new snapshot',
        note: 'or 409 with the current one',
        reply: true,
      },
      {
        from: 'ports',
        to: 'service',
        label: 'the listener runs',
        note: 'view(actor) makes a fresh snapshot',
      },
      {
        from: 'routes',
        to: 'b',
        label: { text: 'event: focus', file: 'apps/web/src/routes/api/focus_.events.ts' },
        note: 'the snapshot, on the open stream',
        reply: true,
      },
    ],
  },
  'one-protocol-two-clients': {
    kind: 'topology',
    title: 'One protocol, two clients: only the fixtures cross the language line',
    lanes: [
      { id: 'planner', label: 'The planner (TypeScript)' },
      { id: 'tests', label: 'Two test suites' },
      { id: 'clients', label: 'Two clients' },
    ],
    nodes: [
      {
        id: 'protocol',
        lane: 'planner',
        label: { text: 'FocusSnapshot', file: 'packages/plan-domain/src/focus/snapshot.ts' },
        detail: 'types, parser, JSON Schema',
      },
      {
        id: 'fixtures',
        lane: 'planner',
        label: { text: 'fixtures/*.json', file: 'apps/apple/README.md' },
        detail: 'snapshots, commands, transitions',
      },
      {
        id: 'server',
        lane: 'planner',
        label: { text: '/api/focus', file: 'apps/web/src/routes/api/focus.ts' },
        detail: 'snapshot, press, event stream',
      },
      {
        id: 'vitest',
        lane: 'tests',
        label: { text: 'protocol.test.ts', file: 'packages/plan-domain/src/focus/schema.ts' },
        detail: 'Vitest: parser, schema, reducer',
      },
      {
        id: 'swift-tests',
        lane: 'tests',
        label: { text: 'ProtocolTests', file: 'apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift' },
        detail: 'Swift Testing: decode, round trip',
      },
      {
        id: 'page',
        lane: 'clients',
        label: { text: 'focusSource', file: 'apps/web/src/shell/focus-source.ts' },
        detail: 'the Focus page, in the browser',
      },
      {
        id: 'kit',
        lane: 'clients',
        label: { text: 'FocusClient', file: 'apps/apple/FocusKit/Sources/FocusKit/Client/FocusClient.swift' },
        detail: 'FocusKit, a Swift package',
      },
    ],
    edges: [
      {
        from: 'protocol',
        to: 'page',
        label: { text: 'parseFocusSnapshot', file: 'apps/web/src/shell/focus-source.ts' },
      },
      { from: 'protocol', to: 'vitest', label: 'held to the fixtures' },
      { from: 'fixtures', to: 'vitest', label: 'imported as JSON' },
      {
        from: 'fixtures',
        to: 'swift-tests',
        label: { text: '#filePath', file: 'apps/apple/FocusKit/Tests/FocusKitTests/Fixtures.swift' },
      },
      {
        from: 'swift-tests',
        to: 'kit',
        label: { text: '@testable import', file: 'apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift' },
      },
      { from: 'page', to: 'server', label: 'fetch, EventSource', runtime: true },
      { from: 'kit', to: 'server', label: 'URLSession', runtime: true },
    ],
  },
  'mac-app-follows-the-server': {
    kind: 'sequence',
    title: 'From launch to a press and back',
    actors: [
      { id: 'shell', label: 'The delegate and the views' },
      { id: 'app', label: { text: 'AppModel', file: 'apps/apple/Mac/AppModel.swift' } },
      {
        id: 'focus',
        label: { text: 'FocusModel', file: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/FocusModel.swift' },
      },
      {
        id: 'client',
        label: { text: 'FocusClient', file: 'apps/apple/FocusKit/Sources/FocusKit/Client/FocusClient.swift' },
      },
      { id: 'server', label: 'The planner' },
    ],
    messages: [
      {
        from: 'shell',
        to: 'app',
        label: { text: 'AppModel.shared.start()', file: 'apps/apple/Mac/AppDelegate.swift' },
        note: 'once, when the app has launched',
      },
      {
        from: 'app',
        to: 'focus',
        label: { text: 'model.run()', file: 'apps/apple/Mac/AppModel.swift' },
        note: 'in a task that is cancelled when the address changes',
      },
      {
        from: 'focus',
        to: 'client',
        label: {
          text: 'transport.events()',
          file: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/FocusModel.swift',
        },
        note: 'opened again whenever it drops',
      },
      {
        from: 'client',
        to: 'server',
        label: { text: 'api/focus/events', file: 'apps/apple/FocusKit/Sources/FocusKit/Client/FocusClient.swift' },
        note: 'one request, left open',
      },
      {
        from: 'client',
        to: 'focus',
        label: {
          text: 'FocusSnapshot',
          file: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/FocusTransport.swift',
        },
        note: 'the first event is the first snapshot; then one per change',
        reply: true,
      },
      {
        from: 'shell',
        to: 'app',
        label: { text: 'model.press', file: 'apps/apple/Mac/Sessions/SessionRow.swift' },
        note: 'a button, the hot key or a notification',
      },
      {
        from: 'app',
        to: 'focus',
        label: { text: 'await model.press(press)', file: 'apps/apple/Mac/AppModel.swift' },
        note: 'a start or a pause shows at once',
      },
      {
        from: 'focus',
        to: 'client',
        label: {
          text: 'transport.send(command)',
          file: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/FocusModel.swift',
        },
        note: 'a POST to api/focus, with the revision the press was made on',
      },
      {
        from: 'client',
        to: 'focus',
        label: {
          text: 'SendOutcome',
          file: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/FocusTransport.swift',
        },
        note: 'the reply carries the new snapshot, which replaces the guess',
        reply: true,
      },
    ],
  },
}
