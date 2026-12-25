// Chapters 25 to 27: the operations move into a service layer behind ports, every port gets a contract suite, and the
// planner runs in a container. Every path and line range is read at the chapters' pin in the catalogue.
import type { Syllabus } from './types'

export const PART_7 = [
  {
    id: 'service-layer',
    summary:
      'A new package, `@lc/plan-service`, becomes the one place where an operation on the plan is written. It owns the ports (the interfaces a store or an outside service implements), the use cases built over them, the actor a call is made for and the failures a caller must handle, returned as values. The server functions, the `/api/*` routes and the MCP server shrink to adapters that parse, call and map.',
    diagrams: ['edit-through-the-service'],
    whereWeAre:
      'The planner is complete: it edits, undoes, syncs with calendar apps, re-balances and talks to a model through an update protocol (chapters 14 to 19). Every entry point reaches the files itself: a server function in `apps/web/src/server`, the `/api/plan-update` route and the MCP script each call the read and write functions of `@lc/plan-data` and each check on their own whether the host may write.',
    problem:
      'The design document counts the cost: the same handful of store calls is recombined in three places, the read-only check `mustWrite` is copied three times, history travel (real application logic) lives in a server function, and input validators are written by hand per function. An HTTP API would be a fourth copy, and accounts would need "who is asking" threaded through all of them. Storage is also about to get a second implementation, which is impossible while callers import the file store by name.',
    outcomes: [
      'say what a port, an adapter, a use case and a composition root are, and find each in this repository',
      'return an expected failure as a value and let the compiler make the caller handle it',
      'pass the actor into every use case instead of reading who is asking inside it',
      'write a use case that reads, checks access, changes and saves through ports only',
      'reduce a server function, an HTTP route or an MCP tool to parse, call, map',
      'keep a layer honest with one lint override',
    ],
    concepts: [
      {
        term: 'Use case (application layer)',
        explanation:
          'One operation the application offers, written once: "apply these changes to the actor\'s plan", "move the plan to a step of its history". It decides who may do it, what is stored and what happens afterwards, and it calls the pure rules of the domain for the rest. It knows nothing of HTTP, React or files. Compare it to a custom hook that holds the logic several components share, moved to the server and shared by several entry points.',
      },
      {
        term: 'Port and adapter',
        explanation:
          'A port is an interface the application layer owns and words in its own terms: `PlanRepository` has `get`, `listOwned`, `revision` and `save`, not `readEditsJson`. An adapter is one implementation of it: JSON files today, a database later, a `Map` in a test. The use case receives the port as an argument, so swapping the implementation never touches the use case.',
        link: {
          label: 'Hexagonal architecture (Alistair Cockburn)',
          href: 'https://alistair.cockburn.us/hexagonal-architecture/',
        },
      },
      {
        term: 'Composition root',
        explanation:
          'The one place in a deployable where real implementations are chosen and handed in. Here it is a single expression, `createPlanServices(localPorts(...))`, written once in the web app and once in the MCP server. Everything below it receives its dependencies; nothing below it imports a concrete store.',
      },
      {
        term: 'Result: a failure as a value',
        explanation:
          'A discriminated union with two shapes, `{ ok: true, value }` and `{ ok: false, error }`. A function that can fail in a way its caller is expected to handle returns it instead of throwing, and TypeScript refuses to read `value` until `ok` has been checked. A thrown error stays for faults: a bug, a broken disk.',
        link: {
          label: 'TypeScript handbook: discriminated unions',
          href: 'https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions',
        },
      },
      {
        term: 'Actor',
        explanation:
          'Who a call is made for: a person with a user id, or anonymous. The server resolves it and passes it as the first argument of every use case; it is never read from a request body or a URL. On a host without accounts it is always the same constant, `LOCAL_ACTOR`, which is why nothing visible changes in this chapter.',
      },
      {
        term: 'Optimistic concurrency',
        explanation:
          'Instead of locking the plan while it is edited, every read carries a revision and every save names the revision it was computed from. If the stored revision has moved, the save writes nothing and answers `conflict`, and the caller reads again and repeats. It suits a store written rarely and by few writers: here the web app, the MCP server and `pnpm run plan`.',
      },
    ],
    decisions: [
      {
        question: 'How far should the workspace be split to give the use cases a home?',
        options: [
          {
            name: 'Ports and adapters at the real seams, entries elsewhere',
            pros: [
              'One new layer where the rule about imports really differs',
              'A database, an HTTP API or accounts become a wiring change',
            ],
            cons: ['Every operation gains an interface and a factory between its caller and the files'],
          },
          {
            name: 'A package per area',
            pros: ['`nx affected` gets finer'],
            cons: [
              'About 12 more projects',
              'Existing cross-area imports become package cycles to untangle first',
              'Packages that exist only to be shared',
            ],
          },
          {
            name: 'Separate services now',
            pros: ['Most robust under load'],
            cons: [
              'Three deployments and a network hop per edit before there is a second user',
              'A session cookie from another site is a third-party cookie that browsers block',
            ],
          },
        ],
        chosen: 'Ports and adapters at the real seams, entries elsewhere',
        why: 'The design document lists the three approaches and picks the first: an application layer that owns the ports and the use cases, with `plan-data` turned into adapters. It keeps the third option open: "Approach 1 reaches approach 3\'s deployables in phase 4, when there is a reason to; the ports make that a wiring change." The same document gives the test for a new package, and `plan-service` passes it because it belongs to another layer and so may import different things.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md',
            note: '"Approaches" and "When a folder becomes a package"',
          },
          {
            kind: 'commit',
            ref: 'd36a31e',
            note: 'the package, with the lint override that keeps it on the domain only',
          },
        ],
      },
      {
        question: 'How does a use case tell its caller that the call did not work?',
        options: [
          {
            name: 'Return a `Result` with a `PlanFailure`',
            pros: [
              'The failure is in the signature, and the caller cannot reach the value without checking',
              'One table per transport turns a failure into a status or a message',
              'A test compares the answer with `toEqual`',
            ],
            cons: [
              'Every step that can fail needs an `if (!x.ok) return x`',
              'A helper that forgets to return the failure loses it',
            ],
          },
          {
            name: 'Throw an error',
            pros: ['Less code on the happy path', 'What the server functions did before'],
            cons: [
              'Nothing in a signature says what can be thrown',
              'Each entry point guesses the status from a message',
              'An expected refusal and a bug look the same in a `catch`',
            ],
          },
        ],
        chosen: 'Return a `Result` with a `PlanFailure`',
        why: 'The code states the rule where the type is declared: "Failures a caller handles are values; a thrown error is a fault." The design document adds what it buys: each transport maps a failure once, and that "replaces the three `mustWrite` copies and the status handling in `plan-update.ts`".',
        evidence: 'evidenced',
        sources: [
          { kind: 'file', ref: 'packages/plan-service/src/result.ts', note: 'the comment on `Result`' },
          { kind: 'file', ref: 'packages/plan-service/src/failure.ts', note: '"Each transport maps it once"' },
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md',
            note: '"Failures are values"',
          },
        ],
      },
      {
        question: 'How does a save report that somebody else wrote the plan first?',
        options: [
          {
            name: "A `Result<PlanRevision, 'conflict'>`",
            pros: ['The new revision cannot be read without handling the conflict', 'No lint suppression'],
            cons: ['A second error type beside `PlanFailure`, which the use case has to translate'],
          },
          {
            name: "A union `Revision | 'conflict'`",
            pros: ['One line shorter'],
            cons: [
              'A revision is a plain string, so the union is just `string` to the compiler',
              'It needed a lint suppression',
            ],
          },
          {
            name: 'Throw from the adapter',
            pros: ['Nothing to check at the call'],
            cons: ['A conflict is expected and handled by a retry, so it is not a fault'],
          },
        ],
        chosen: "A `Result<PlanRevision, 'conflict'>`",
        why: 'The first version of the port used the union. The next commit replaced it and says why: "With the revision a plain string, `Revision | \'conflict\'` was only a string to the compiler and needed a lint suppression", and with a result "a caller cannot read the new revision without handling the conflict". The third option is ours, added for contrast; the repository does not discuss it.',
        evidence: 'evidenced',
        sources: [
          { kind: 'commit', ref: '18eea25', note: 'the commit body gives the reason' },
          { kind: 'file', ref: 'packages/plan-service/src/ports/plans.ts', note: 'the contract of `save`' },
        ],
      },
      {
        question: 'Who chooses the plan a call is about?',
        options: [
          {
            name: 'The service, from the actor',
            pros: [
              'No plan id in a URL or a server-function input, so no route changes shape',
              'A caller cannot ask for a plan that is not theirs',
            ],
            cons: ['One plan per person: a second plan needs a new way to choose'],
          },
          {
            name: 'The caller passes a plan id',
            pros: ['Several plans per person from the start', 'What the design document first sketched'],
            cons: ['Every adapter has to obtain an id and every use case has to check it against the actor'],
          },
        ],
        chosen: 'The service, from the actor',
        why: 'The design document rules "One plan per person, chosen by the server; no plan ids in URLs", so that "the planner, focus, timeline and dashboard routes keep their shape", and its security section says the server decides access on every call from the actor. The document\'s own sketch of `PlanService` still shows a `plan: PlanId` parameter; the code dropped it ("No plan id crosses it"). That last step is not explained anywhere, so read it as our reconstruction: with one plan per person the parameter would carry no information.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md',
            note: '"Plans per person", "Security" and "Calls made"',
          },
          { kind: 'file', ref: 'packages/plan-service/src/services/plans.ts', note: 'the comment on `PlanService`' },
          { kind: 'commit', ref: '9ea411c', note: '"Each method resolves the actor\'s plan itself"' },
        ],
      },
      {
        question: 'Do the Google, Outlook, iCal and HiGHS adapters each become a package?',
        options: [
          {
            name: 'Entries of `plan-data`',
            pros: ['No new projects', 'A host still imports only the adapter it needs, by entry'],
            cons: ['`package.json` cannot tell the entries apart, so lint has to'],
          },
          {
            name: 'A package per adapter',
            pros: ['Each has its own dependency list'],
            cons: ['Four packages in the same layer with the same consumers'],
          },
        ],
        chosen: 'Entries of `plan-data`',
        why: 'The design document applies its package test: the four adapters "share `plan-data`\'s layer and its only consumers, the composition roots, so they are entries there". Its anti-goals name the opposite as a failure: "A package whose only consumer is one other package in the same layer should have been a folder."',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md',
            note: '"When a folder becomes a package" and "Anti-goals"',
          },
          { kind: 'commit', ref: '4e78c55', note: '"each behind its own @lc/plan-data entry"' },
        ],
      },
    ],
    steps: [
      {
        title: 'Create a package that may import the domain only',
        detail:
          'The application layer gets its own project because its import rule differs from every neighbour: it may use `@lc/plan-domain` and nothing else, not React, not `node:*`, not the store. `package.json` lists the one dependency and the `type:service` tag; an Oxlint override refuses everything else on the import statements, with a message that says where a store should come from instead.',
        files: [
          {
            path: 'packages/plan-service/package.json',
            lines: [15, 34],
            note: 'one dependency, and the `type:service` tag',
          },
          { path: '.oxlintrc.json', lines: [481, 509], note: 'the override for `packages/plan-service/**`' },
        ],
        commit: 'd36a31e',
      },
      {
        title: 'Give failures a type',
        detail:
          '`Result` is two object shapes told apart by `ok`, with `ok()` and `fail()` to build them. `PlanFailure` lists the five ways a call on a plan can be refused, and `failureMessage` puts each into words. Its `default` branch is `failure satisfies never`: add a sixth kind and this function stops compiling until it has words for it.',
        files: [
          { path: 'packages/plan-service/src/result.ts', lines: [1, 11], note: '`Result`, `ok` and `fail`' },
          {
            path: 'packages/plan-service/src/failure.ts',
            lines: [1, 15],
            note: 'the five kinds of `PlanFailure`, and the statuses they map to',
          },
          {
            path: 'packages/plan-service/src/failure.ts',
            lines: [21, 36],
            note: '`failureMessage` and its exhaustive `switch`',
          },
        ],
        commit: 'd36a31e',
      },
      {
        title: 'Name the actor and write the one access rule',
        detail:
          "`Actor` is a person or anonymous; `LOCAL_ACTOR` is the person of a host without accounts. `accessOf` is a pure function of the actor, the plan and the host's rules: the owner writes, or only reads on a read-only host; anyone reads the public plan; any other plan is `not-found` to a person, so a private plan looks like no plan at all. `mustOwn` turns a reader into `forbidden`. A table test covers the six cases.",
        files: [
          {
            path: 'packages/plan-service/src/actor.ts',
            lines: [3, 16],
            note: '`Actor`, `LOCAL_OWNER`, `LOCAL_ACTOR`, `DEFAULT_PLAN`',
          },
          { path: 'packages/plan-service/src/access.ts', lines: [8, 27], note: '`accessOf` and `mustOwn`' },
          { path: 'packages/plan-service/src/access.test.ts', lines: [18, 25], note: 'the six cases as a table' },
        ],
        commit: 'd36a31e',
      },
      {
        title: 'Describe the outside world as ports',
        detail:
          'Each port is an interface in `src/ports/`, worded as operations a database could serve and documented with what every implementation guarantees. `PlanRepository` is the central one. `HostRules` and `Clock` are ports too: whether the host can write and what time it is are facts from outside, and a test sets both. `PlanPorts` groups them into the one object a composition root passes in.',
        files: [
          {
            path: 'packages/plan-service/src/ports/plans.ts',
            lines: [42, 66],
            note: '`PlanRepository`: `get`, `listOwned`, `revision`, `save`',
          },
          {
            path: 'packages/plan-service/src/ports/host.ts',
            lines: [3, 12],
            note: '`HostRules`: `writable()` and `publicPlan`',
          },
          {
            path: 'packages/plan-service/src/ports/index.ts',
            lines: [33, 54],
            note: '`PlanPorts`, the set a composition root builds',
          },
        ],
        commit: 'd36a31e',
      },
      {
        title: 'Make a conflict impossible to ignore',
        detail:
          'A save names the revision it was computed from and answers a result: the new revision, or `conflict` with nothing written. The same commit makes every write member of a port say that it is called only where the store can be written: the read-only check belongs to the service, not to an adapter.',
        files: [
          {
            path: 'packages/plan-service/src/ports/plans.ts',
            lines: [59, 65],
            note: 'the contract of `save` and its return type',
          },
          {
            path: 'packages/plan-service/src/ports/plans.ts',
            lines: [5, 9],
            note: '`PlanRevision`: only ever compared for equality',
          },
        ],
        commit: '18eea25',
      },
      {
        title: 'Write the use cases over the ports',
        detail:
          "`placeOf` finds the plan a call is about from the actor and asks `accessOf`; `openPlan` loads it. `createPlanService(ports, afterSave)` returns the operations: `apply` purges the trash, runs each change through the domain's `applyChange`, records it as a step of the history and saves; a conflict is retried once on a fresh read. `createPlanServices(ports)` builds every service from one set of ports.",
        files: [
          {
            path: 'packages/plan-service/src/services/place.ts',
            lines: [25, 58],
            note: '`placeOf`, `ownPlace` and `openPlan`',
          },
          {
            path: 'packages/plan-service/src/services/plans.ts',
            lines: [120, 124],
            note: '`retried`: one more try on a fresh read',
          },
          {
            path: 'packages/plan-service/src/services/plans.ts',
            lines: [196, 215],
            note: '`apply`, the use case behind every edit',
          },
          {
            path: 'packages/plan-service/src/parse.ts',
            lines: [36, 46],
            note: 'one parser per input: `parseChanges`, `parseCursor`',
          },
        ],
        commit: '9ea411c',
      },
      {
        title: 'Turn the outside services into adapters and wire them once',
        detail:
          'Google and Outlook become `CalendarConnector` adapters, the iCal reader a `BusyFeedReader`, HiGHS the `Solve` port, each behind its own entry of `@lc/plan-data`. `localPorts` builds the whole `PlanPorts` of a checkout from a directory and an environment. The sync rounds move into the service; `createPlanServices` gives them a plan service whose hook does nothing, so storing what a round took in does not start another round.',
        files: [
          {
            path: 'packages/plan-data/src/local/index.ts',
            lines: [42, 77],
            note: '`localPorts`: every port of a checkout',
          },
          {
            path: 'packages/plan-service/src/services/create.ts',
            lines: [19, 39],
            note: '`createPlanServices` and the two plan services',
          },
        ],
        commit: '4e78c55',
      },
      {
        title: 'Shrink the entry points to parse, call, map',
        detail:
          'The web app builds the services once and maps a failure in one file: `unwrap` throws its message for a server function, `respond` and `failed` answer the status for a route. The MCP server is its own app with the same wiring and its own `unwrap`, whose thrown message becomes a tool error. These two commits follow the four this chapter is built on; they are shown here because they are what the layer was built for.',
        files: [
          { path: 'apps/web/src/server/services.ts', lines: [5, 12], note: 'the composition root of the web app' },
          { path: 'apps/web/src/server/respond.ts', lines: [3, 30], note: 'the one mapping of a failure to HTTP' },
          {
            path: 'apps/web/src/server/plan.ts',
            lines: [19, 22],
            note: '`savePlanChange`: validator, one call, `unwrap`',
          },
          {
            path: 'apps/web/src/routes/api/plan-update.ts',
            lines: [17, 43],
            note: 'the route: `parseUpdate`, the service, `respond`',
          },
          { path: 'apps/mcp/src/main.ts', lines: [10, 12], note: 'the composition root of the MCP server' },
          {
            path: 'apps/mcp/src/server.ts',
            lines: [90, 97],
            note: '`apply_update`: preview, then `apply` for the actor',
          },
        ],
        commit: 'a616d99',
      },
    ],
    checkpoint: {
      commands: ['pnpm exec nx run @lc/plan-service:test', 'pnpm exec nx run @lc/mcp:test', 'pnpm run check'],
      expect: [
        'Vitest runs the service\'s test files without a failure; among them `access.test.ts` with its six access cases and `services/plans.test.ts` with "on a read-only host every write is forbidden and the revision is null"',
        "the MCP server's tests pass over the same services",
        '`scripts/check-graph.ts` runs first and names no forbidden edge, then typecheck, Oxlint, Steiger, the translation check and the format check end without an error',
      ],
      quiz: [
        {
          question: 'On a read-only host a person renames an event. Where is the edit refused?',
          options: [
            'In the server function, which calls `mustWrite()` before anything else',
            'In the file adapter, whose `save` throws when the disk is read-only',
            'In the use case: `accessOf` makes the owner a reader, `mustOwn` answers `forbidden`, and no write member of a port is called',
          ],
          answer: 2,
          explanation:
            'The check lives once, in the service. The test replaces every write member of the ports with a function that rejects, and `apply` still answers `forbidden` without touching them.',
        },
        {
          question: "Why does `PlanRepository.save` answer a `Result` instead of `PlanRevision | 'conflict'`?",
          options: [
            'A revision is a string, so the union collapses to `string` and nothing forces the caller to look for a conflict',
            'A union cannot be returned from an async function',
            'Results are faster than unions',
          ],
          answer: 0,
          explanation:
            'With a result the new revision sits behind `saved.ok`. The commit that made the change says exactly this.',
        },
        {
          question: 'A new `/api/*` route needs to say 409 when a save conflicts twice. What do you write?',
          options: [
            'A `try`/`catch` around the call that inspects the error message',
            'Nothing for 409: return `respond(result, ok)` and the status comes from the table in `respond.ts`',
            'A new failure kind for this route',
          ],
          answer: 1,
          explanation:
            '`conflict` is already a `PlanFailure`, and `STATUS` maps every kind once. The route only says what a success looks like.',
        },
      ],
    },
    pitfalls: [
      'A `Result` that is not checked is silently dropped: `await services.plans.apply(...)` without reading `ok` compiles and loses the failure. Return it, `unwrap` it or `respond` with it.',
      'A port shaped like its first implementation (`readEditsJson`, `writeLocal`) only moves the coupling. The design document lists it as an anti-goal: word a port as an operation a database could serve.',
      'Building the services twice in one process gives two calendar-sync queues that meet only at the lock file. `services.ts` exports one instance for the life of the server.',
      "The retry runs the whole write again, on a fresh read. A use case that keeps what it read outside the retried function would save stale edits over the other writer's.",
      '`afterSave` must not wait for the calendar apps: it is called without `await`, and `syncAll` never rejects so that a save can start it and return.',
      'The rounds store what they take in through a second plan service whose hook does nothing. Handing them the hooked one would start a round from inside a round.',
    ],
    tradeoffs: [
      'An edit now passes through a route or server function, a use case and a port before it reaches the file: more names to follow for a single-user app, paid back when a second entry point or a second store appears.',
      'Failures as values make the unhappy path explicit and testable, at the price of an `if (!x.ok) return x` after every call that can fail.',
      'One retry hides a rare collision from the person; two writers that keep colliding still get `conflict` and have to try again themselves.',
      'The service chooses the plan from the actor, which keeps every URL as it was and allows one plan per person only.',
      'The adapters are thin but not empty: the update route and the MCP tool still read, preview and apply in three calls to report what changed.',
    ],
    links: [
      {
        label: 'Hexagonal architecture (Alistair Cockburn)',
        href: 'https://alistair.cockburn.us/hexagonal-architecture/',
      },
      {
        label: 'TypeScript handbook: discriminated unions',
        href: 'https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions',
      },
      {
        label: 'TypeScript handbook: exhaustiveness checking',
        href: 'https://www.typescriptlang.org/docs/handbook/2/narrowing.html#exhaustiveness-checking',
      },
      {
        label: 'TanStack Start: server functions',
        href: 'https://tanstack.com/start/latest/docs/framework/react/guide/server-functions',
      },
      { label: 'Model Context Protocol', href: 'https://modelcontextprotocol.io/' },
      { label: 'HTTP response status codes (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status' },
    ],
    next: 'Chapter 26 (`contract-suites`) gives every port an in-memory adapter and a contract suite, so a new store is correct when the suite passes.',
  },
  {
    id: 'contract-suites',
    summary:
      'Every port of `plan-service` gets a second implementation that lives in memory, and one Vitest suite that states what any implementation must do. The suite runs against the in-memory adapter and against the file adapter of `plan-data`, so a use case tested on the first behaves the same on the second. Two promises get the most attention: a save that meets another writer answers `conflict`, and one calendar round runs at a time, across processes too.',
    diagrams: ['one-suite-two-adapters'],
    whereWeAre:
      'Chapter 25 put the application layer in `packages/plan-service`: ports, use cases built by `createPlanServices(ports)`, an actor, and failures as values. `packages/plan-data` implements the ports over JSON files. The web app and the MCP server each build the services over the same data directory.',
    problem:
      'A use case written against ports is easy to test only if a test can hand it ports that need no disk. That second implementation is useful only while it behaves like the real one, and nothing checks that: a TypeScript interface says what the methods are called, not what `null` means, when a save must refuse, or whether a value read can be changed by the caller. Two processes also write the same files, so the refusal and the turn-taking are behaviour that has to be pinned down somewhere.',
    outcomes: [
      'write a contract suite: a function that takes a factory and declares the tests every implementation of an interface must pass',
      'run one suite against an in-memory adapter and a file adapter, and read a failure as "this adapter breaks the port"',
      "tell which promises belong in the contract and which belong to one adapter's own tests",
      'explain how a revision makes a save notice another writer, and why the retry must read again',
      'write a test with a real competing writer instead of a store that only pretends to refuse',
      'explain how a lock file keeps two processes from running the same work at once, and when it is taken over',
    ],
    concepts: [
      {
        term: 'Contract suite',
        explanation:
          'A test suite written once against an interface and run against every implementation of it. Here each one is a function such as `describePlanRepository(name, make)`: it takes a factory that builds a fresh implementation and declares the Vitest tests inside. An adapter does not copy the tests, it calls the function from its own test file.',
        link: { label: 'ContractTest (Martin Fowler)', href: 'https://martinfowler.com/bliki/ContractTest.html' },
      },
      {
        term: 'In-memory adapter',
        explanation:
          'An implementation of a port that keeps its data in variables of the test process: a `Map` where the file adapter has a JSON file. It is a real implementation, not a mock: it has no expectations about how it is called, it only keeps the promises of the port. `createMemoryPorts()` builds every port this way, so a use case test starts in microseconds and leaves nothing behind.',
      },
      {
        term: 'Revision and optimistic concurrency',
        explanation:
          'Every read of a stored plan carries a revision, an opaque string that moves with every write. A save hands back the revision it read; the store writes only if that is still the current one and answers `conflict` otherwise. Nobody waits for anybody: writers work in parallel and the loser finds out at the moment of saving. HTTP does the same with `ETag` and `If-Match`.',
        link: { label: 'If-Match (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/If-Match' },
      },
      {
        term: 'Copy on the way in and out',
        explanation:
          "A file adapter gives the caller a new object on every read, because it parses JSON. An in-memory one would hand out the very object it stores unless it copies, and then a test that changes what it read would silently change the store. The ports promise that a value read is the caller's own, and the memory adapter keeps that with `structuredClone`.",
        link: {
          label: 'structuredClone (MDN)',
          href: 'https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone',
        },
      },
      {
        term: 'Lock file',
        explanation:
          'A file whose existence means "somebody is working here". It is created with the `wx` flag, which fails when the file is already there, so of two processes that try at the same moment exactly one succeeds. The other looks again a little later. The file names its holder, so a lock left by a process that died can be recognised and removed.',
        link: { label: 'File system flags (Node.js)', href: 'https://nodejs.org/api/fs.html#file-system-flags' },
      },
      {
        term: 'Promise queue',
        explanation:
          'Inside one process a lock needs no file: each job waits for the promise of the job before it. The queue keeps only its tail, a promise that settles when the last job does, whether it worked or not. The memory adapter keeps one tail per plan; that is its whole implementation of the lock.',
      },
    ],
    decisions: [
      {
        question: 'How do we know the in-memory adapter and the file adapter behave the same?',
        options: [
          {
            name: 'One contract suite per port, exported from `@lc/plan-service/testing` and run by every adapter',
            pros: [
              'The promises of a port are written once, beside the port',
              'A new adapter is correct when the suites pass',
              'A fake that drifts from the real store fails its own tests',
            ],
            cons: [
              'The suite can only state what every adapter can keep, so adapter-specific behaviour needs its own tests',
              'The service package now has an entry that depends on Vitest',
            ],
          },
          {
            name: 'Separate tests per adapter',
            pros: ["Each test file is free to use the adapter's internals"],
            cons: ['Two lists of tests that agree only as long as somebody keeps them in step'],
          },
          {
            name: 'Mock the ports in each use case test',
            pros: ['No second implementation to write'],
            cons: [
              'Every test restates how the store behaves, and nothing checks the restatement against the real store',
            ],
          },
        ],
        chosen: 'One contract suite per port, exported from `@lc/plan-service/testing` and run by every adapter',
        why: 'The design document gives the reason in one sentence: each real adapter runs the same suite, "which is what makes them interchangeable in practice". `docs/architecture.md` draws the consequence: "a new store is correct when the suites pass".',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md',
            note: 'section "Testing kit"',
          },
          {
            kind: 'file',
            ref: 'docs/architecture.md',
            note: 'the `./testing` bullet, and "Liskov / interface segregation"',
          },
          { kind: 'commit', ref: '3c5c673', note: 'adds the kit; the commit has no body' },
        ],
      },
      {
        question: 'How does a save handle a plan that somebody else wrote in the meantime?',
        options: [
          {
            name: 'Compare a revision, answer `conflict`, retry once on a fresh read',
            pros: [
              'No writer waits for another',
              'Works across processes and for `pnpm run plan`, which knows nothing of the services',
              'The second attempt is computed on what the other writer stored, so both changes are kept',
            ],
            cons: [
              'A change can still be refused when the plan is written twice while it runs',
              'In the file adapter the check and the write are not one atomic step',
            ],
          },
          {
            name: 'Last write wins',
            pros: ['Nothing to implement'],
            cons: ['A save computed on an old read silently drops what was stored after it'],
          },
          {
            name: 'A lock around every read and save',
            pros: ['No conflict can happen'],
            cons: ['Every writer has to take part, also a script', 'A slow writer holds everyone up'],
          },
        ],
        chosen: 'Compare a revision, answer `conflict`, retry once on a fresh read',
        why: 'The repository records what was chosen, not the comparison: the port says a save fails with `conflict` "when the plan was written after `expected` was read: by this process, another one (the MCP server) or `pnpm run plan`", and the architecture document says the save "is retried once on a fresh read; only a second conflict is reported". Why this and not a lock is our reconstruction: the three writers it lists share nothing but the files.',
        evidence: 'inferred',
        sources: [
          { kind: 'file', ref: 'packages/plan-service/src/ports/plans.ts', note: 'TSDoc of `save`' },
          { kind: 'file', ref: 'docs/architecture.md', note: '"Failures are values"' },
          {
            kind: 'file',
            ref: 'packages/plan-data/src/fs/plans.ts',
            note: 'TSDoc of `createFsPlans`: what the file adapter does not notice',
          },
        ],
      },
      {
        question: 'How should the test of the retry make two writers meet?',
        options: [
          {
            name: 'A real competing writer: a second save through the memory ports between the first read and the first save',
            pros: [
              'The stored plan really changed, so the test can check that both changes survive',
              'A retry that reuses the stale read fails',
            ],
            cons: ['A dozen more lines: the test wraps `save` to slip the other writer in'],
          },
          {
            name: 'A counter that makes the store answer `conflict` (`conflictsLeft`)',
            pros: ['One line in the test'],
            cons: ['Nothing was stored in between, so a retry that never reads again also passes'],
          },
        ],
        chosen:
          'A real competing writer: a second save through the memory ports between the first read and the first save',
        why: 'The commit says what was wrong with the first version: "The retry test only made the store answer conflict, so a retry that reused the stale read passed it." With a real writer, "with the stale revision the retry conflicts again, and with only the revision refreshed the other writer\'s change is lost". The counter stays for the test where the outcome is the refusal itself.',
        evidence: 'evidenced',
        sources: [{ kind: 'commit', ref: 'e83923d' }],
      },
      {
        question: 'How do the web app and the MCP server keep their calendar rounds apart?',
        options: [
          {
            name: 'A lock on the port: `SyncStateStore.exclusive(plan, work)`, a lock file in the file adapter',
            pros: [
              'Holds across processes',
              'The service does not know how: memory uses a promise queue, files use `sync.lock`',
              'The contract suite checks the turns for every adapter',
            ],
            cons: [
              'A lock file can outlive its holder, so staleness has to be decided',
              'A waiter polls, with no time limit',
            ],
          },
          {
            name: 'The queue inside the service only',
            pros: ['Already there, no file'],
            cons: ['Each process has its own queue, so two processes run rounds side by side'],
          },
          {
            name: 'Revisions on the sync state, as for the plan',
            pros: ['No waiting'],
            cons: ['A conflict would be found only at the save, after the calendar app was already sent the change'],
          },
        ],
        chosen: 'A lock on the port: `SyncStateStore.exclusive(plan, work)`, a lock file in the file adapter',
        why: 'The commit names the fault: "only an in-process queue kept them apart: two rounds could insert the same calendar or Outlook event and the later sync.json write orphaned the other\'s ids." A round talks to an outside service before it saves, so it has to be kept from starting, not refused at the end; the port says so: "A round reads the state, talks to an app and saves the state inside it, so two hosts never send the same change twice." The third option is ours, for contrast; the repository does not discuss it.',
        evidence: 'evidenced',
        sources: [
          { kind: 'commit', ref: 'b56da6e' },
          { kind: 'file', ref: 'packages/plan-service/src/ports/sync-state.ts', note: 'TSDoc of `exclusive`' },
        ],
      },
    ],
    steps: [
      {
        title: 'Give the service package a testing entry',
        detail:
          'The kit is a second entry of `@lc/plan-service`, so an adapter in another package can import it by name. It depends on Vitest, which becomes an optional peer dependency: production code never imports this entry. A lint override keeps the folder to the domain and Vitest, so the kit cannot reach for an adapter.',
        files: [
          { path: 'packages/plan-service/package.json', lines: [6, 9], note: 'the `./testing` entry beside `.`' },
          {
            path: 'packages/plan-service/package.json',
            lines: [18, 28],
            note: 'Vitest as an optional peer dependency',
          },
          {
            path: 'packages/plan-service/src/testing/index.ts',
            note: 'one `describe*` function per port, and `createMemoryPorts`',
          },
          {
            path: '.oxlintrc.json',
            lines: [510, 536],
            note: 'what `src/testing/**` may import: "The testing kit depends on the domain and Vitest only."',
          },
        ],
        commit: '3c5c673',
      },
      {
        title: 'Write the promises of a port as a suite',
        detail:
          'A contract is a function that takes a name and a factory, `make`, and declares tests with `describe` and `test`. The factory hides everything that differs between adapters; the TSDoc says what state it must return. Each test builds a fresh implementation, so no test depends on another.',
        files: [
          {
            path: 'packages/plan-service/src/testing/contracts/plans.ts',
            lines: [18, 26],
            note: 'what `make` must build, and the signature of `describePlanRepository`',
          },
          {
            path: 'packages/plan-service/src/testing/contracts/plans.ts',
            lines: [63, 78],
            note: 'the conflict: a save with a stale revision answers `conflict` and stores nothing',
          },
          {
            path: 'packages/plan-service/src/testing/contracts/plans.ts',
            lines: [80, 98],
            note: 'a value read or saved is a copy',
          },
        ],
        commit: '3c5c673',
      },
      {
        title: 'Build every port in memory',
        detail:
          "`createMemoryPorts()` answers a complete `PlanPorts`: one plan over the domain's fixture, maps for the rest. The plan repository is a variable and a counter; `save` compares the revision exactly as the port demands. `conflictsLeft` is the one extra, a test hook that makes the next saves refuse.",
        files: [
          {
            path: 'packages/plan-service/src/testing/memory.ts',
            lines: [72, 93],
            note: 'what the memory ports hold when they are created',
          },
          {
            path: 'packages/plan-service/src/testing/memory.ts',
            lines: [109, 126],
            note: 'the plan repository: `structuredClone` on every read and write, and the revision check in `save`',
          },
          {
            path: 'packages/plan-service/src/testing/memory.ts',
            lines: [42, 46],
            note: '`MemoryPorts` adds `conflictsLeft` to `PlanPorts`',
          },
        ],
        commit: '3c5c673',
      },
      {
        title: 'Run the suites against both adapters',
        detail:
          "Each adapter's test file calls the same functions with its own factory: the memory one builds ports in place, the file one builds them over a temporary directory that holds a `plan.json`. From here on, changing a port means changing its suite, and both adapters have to follow.",
        files: [
          {
            path: 'packages/plan-service/src/testing/memory.test.ts',
            lines: [16, 30],
            note: 'the memory adapter runs every suite',
          },
          {
            path: 'packages/plan-data/src/fs/fs.test.ts',
            lines: [34, 64],
            note: 'the file adapter runs the same suites over a temporary directory',
          },
        ],
        commands: ['pnpm exec nx run @lc/plan-service:test', 'pnpm exec nx run @lc/plan-data:test'],
        commit: '3c5c673',
      },
      {
        title: 'Make the suites check what they claim',
        detail:
          'The first save test wrote the history it had read, so an adapter that never stored the history passed. The helper now records a change, and the test first asserts that the history differs from the stored one. The library suite gains ids that no file could have (`../plan-one`, `a/b`, an empty string): they must read as null and remove nothing, in any adapter.',
        files: [
          {
            path: 'packages/plan-service/src/testing/contracts/plans.ts',
            lines: [9, 16],
            note: '`written` records a change, so the history it saves is a new one',
          },
          {
            path: 'packages/plan-service/src/testing/contracts/plans.ts',
            lines: [44, 61],
            note: 'the save test: line 58 guards the comparison on line 59',
          },
          {
            path: 'packages/plan-service/src/testing/contracts/library.ts',
            lines: [77, 87],
            note: 'ids no file could have',
          },
        ],
        commit: '5c35247',
      },
      {
        title: 'Retry a conflicting save, and test it with a real second writer',
        detail:
          'The use case runs its whole write once more when the store answers `conflict`: the write reads the plan itself, so the second run starts from what the other writer stored. The test proves it by letting another writer save between the first read and the first save, then checking that both changes are in the stored plan.',
        files: [
          {
            path: 'packages/plan-service/src/services/plans.ts',
            lines: [120, 124],
            note: '`retried`: the write is a function, so running it again reads again',
          },
          {
            path: 'packages/plan-service/src/services/plans.test.ts',
            lines: [50, 77],
            note: 'the competing writer, slipped in by wrapping `save`',
          },
          {
            path: 'packages/plan-service/src/services/plans.test.ts',
            lines: [79, 84],
            note: 'two conflicts in a row are reported; here `conflictsLeft` is enough',
          },
        ],
        commit: 'e83923d',
      },
      {
        title: 'Add a lock to the sync state port',
        detail:
          "`exclusive(plan, work)` runs `work` while no other holder works on that plan's calendar sync, and releases when it settles. The contract states three things: two holders take turns, a rejection releases the lock, and another plan does not wait. In memory it is a promise queue per plan. The service takes it around everything a round reads, sends and saves, and only on the owner's plan with a connected app.",
        files: [
          {
            path: 'packages/plan-service/src/ports/sync-state.ts',
            lines: [27, 34],
            note: 'the promise of `exclusive`',
          },
          {
            path: 'packages/plan-service/src/testing/contracts/sync-state.ts',
            lines: [98, 139],
            note: 'turns, release on rejection, and a plan that does not wait',
          },
          { path: 'packages/plan-service/src/testing/memory.ts', lines: [153, 161], note: 'a promise queue per plan' },
          {
            path: 'packages/plan-service/src/services/calendar-sync/service.ts',
            lines: [199, 219],
            note: 'a round reads, talks to the app and saves inside the lock',
          },
        ],
        commit: 'b56da6e',
      },
      {
        title: 'Hold the lock in a file',
        detail:
          "The file adapter creates `sync.lock` beside `sync.json` with the `wx` flag and writes its pid into it. A holder renews the file's modification time every 15 seconds; a waiter looks again every 150 ms. A lock whose pid no longer runs, or that was not renewed for a minute, is stale: it is read once more and removed only if unchanged. These rules are the adapter's own, so its own tests cover them.",
        files: [
          {
            path: 'packages/plan-data/src/fs/lock.ts',
            lines: [103, 137],
            note: '`holdLock`: create, wait or take over, renew, release',
          },
          {
            path: 'packages/plan-data/src/fs/lock.ts',
            lines: [80, 90],
            note: 'when a lock is stale, and the second look before it is removed',
          },
          {
            path: 'packages/plan-data/src/fs/sync-state.ts',
            lines: [45, 45],
            note: "`exclusive` is `holdLock` on the plan's `sync.lock`",
          },
          {
            path: 'packages/plan-data/src/fs/fs.test.ts',
            lines: [299, 326],
            note: 'a dead holder, an old lock, and a live one that is waited for',
          },
        ],
        commit: 'b56da6e',
      },
    ],
    checkpoint: {
      commands: [
        'pnpm --filter @lc/plan-service exec vitest run src/testing/memory.test.ts --reporter=verbose',
        'pnpm --filter @lc/plan-data exec vitest run src/fs/fs.test.ts --reporter=verbose',
        'pnpm exec nx run @lc/plan-service:test',
      ],
      expect: [
        'the first run lists every contract test under the name the memory adapter gave its suite, for example `memory PlanRepository > save with a stale revision answers conflict and get still shows the earlier write`',
        "the second run lists the same test titles under `fs plans`, `fs library`, `fs sync state`, `fs settings` and `fs focus`, followed by the file adapter's own tests, such as `a lock whose holder no longer runs is taken over`",
        'each sync state suite takes a little over half a second: its test of the turns waits 600 ms on purpose',
        'the third run passes every test of the service package, the retry test of this chapter among them',
      ],
      quiz: [
        {
          question: 'What does `make` do in `describePlanRepository(name, make)`?',
          options: [
            'It mocks the repository with `vi.fn()`',
            'It builds a fresh implementation in the state the suite expects: one seeded plan, no edits, writable',
            'It runs the tests of the adapter before the contract',
          ],
          answer: 1,
          explanation:
            'The suite knows the port only. Everything that differs between adapters, a directory or a variable, is inside the factory, and each test calls it for a fresh store.',
        },
        {
          question:
            'A retry reuses the plan it read before the conflict and only asks the store for the new revision. Which test fails?',
          options: [
            'None: the save succeeds with the fresh revision',
            'The contract test for a stale revision',
            'The service test with the competing writer: the stored plan has `Mine` but has lost `Theirs`',
          ],
          answer: 2,
          explanation:
            'The save would succeed and overwrite what the other writer stored. Only a test in which something really was stored in between can see that; this is what commit `e83923d` added.',
        },
        {
          question:
            'Why is the rule "a lock not renewed for a minute is stale" tested in `fs.test.ts` and not in the contract suite?',
          options: [
            'Because the contract suite cannot use timers',
            'Because it is how the file adapter keeps the promise, not the promise: the memory adapter has no file to go stale',
            'Because `plan-service` may not import Vitest',
          ],
          answer: 1,
          explanation:
            'The contract says what every implementation guarantees: turns, release when the work settles, no waiting across plans. Pids, renewal and takeover exist only where the lock is a file.',
        },
      ],
    },
    pitfalls: [
      'An in-memory adapter that hands out the object it stores. A test changes what it read, the store changes with it, and the test passes for the wrong reason. The suites catch it with a test that changes a value after reading and after saving it.',
      'A contract test that cannot fail. Saving the history that was just read proves nothing about whether the history is stored; assert first that the value you save differs from the one that is there.',
      'A fake conflict. `conflictsLeft` makes the store refuse without anything having been stored, so it can test "a second conflict is reported" and cannot test "the retry keeps the other change".',
      'Putting adapter behaviour in the contract. A test about `sync.lock`, file modes or the layout of `sync.json` in the shared suite would fail for the memory adapter, or force it to pretend.',
      'Importing `@lc/plan-service/testing` from production code. The entry imports Vitest; the README says "no production code imports it".',
      "Reading the file adapter's revision as a guarantee. It is the size and modification time of three files, checked just before three renames: its own TSDoc says a writer that starts between the check and the first rename is not noticed.",
      'Expecting the lock to time out. A waiter polls every 150 ms with no limit; only a dead pid or a minute without renewal frees a lock that was not released.',
    ],
    tradeoffs: [
      'A contract can only promise what every adapter can keep. Atomic renames, the one-minute staleness rule and the three-file revision stay in `fs.test.ts`, so "passes the suite" means "can stand in for another adapter in a use case", not "is as safe as the other".',
      'The sync state suite proves that something did not happen by waiting: one test sleeps 600 ms before it checks that the second holder has not started, and two more race the lock against a 600 ms timer. That is slow by design and tied to real time; how the suite would behave on a machine that stalls for longer is not recorded anywhere, and our guess is that the two races could then fail.',
      'One retry, not a loop. A plan written twice while one change runs still answers `conflict`, mapped to HTTP 409, and the caller decides. A loop would hide a writer that never stops.',
      'The lock is per plan, not per calendar app: a Google round and an Outlook round of the same plan also take turns, in every process.',
      'The lock file trusts pids and clocks of one machine. On a network mount shared by two hosts neither `process.kill(pid, 0)` nor modification times mean the same thing. This is our reading of `lock.ts`; the repository does not discuss it.',
      'The memory ports report no calendar app as connected, so a use case test never starts a round after a save. Tests of the calendar sync build their own connected app on top.',
    ],
    links: [
      { label: 'Vitest: describe, test and test.each', href: 'https://vitest.dev/api/' },
      { label: 'Vitest: fake timers (vi.useFakeTimers)', href: 'https://vitest.dev/api/vi.html#vi-usefaketimers' },
      { label: 'Node.js: file system flags (`wx`)', href: 'https://nodejs.org/api/fs.html#file-system-flags' },
      {
        label: 'Node.js: process.kill(pid, signal)',
        href: 'https://nodejs.org/api/process.html#processkillpid-signal',
      },
      {
        label: 'structuredClone (MDN)',
        href: 'https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone',
      },
      {
        label: 'If-Match: optimistic concurrency in HTTP (MDN)',
        href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/If-Match',
      },
      { label: 'ContractTest (Martin Fowler)', href: 'https://martinfowler.com/bliki/ContractTest.html' },
      {
        label: 'package.json: peerDependenciesMeta (npm)',
        href: 'https://docs.npmjs.com/cli/v10/configuring-npm/package-json#peerdependenciesmeta',
      },
    ],
    next: 'The services no longer care where the files are, so the planner can leave the laptop: chapter 27 puts it in a container, with a volume for its data, a seed, a proxy and a smoke test.',
  },
  {
    id: 'container',
    summary:
      'The planner becomes one image and one volume. A two-stage Dockerfile builds the workspace and keeps only the server output; Compose runs it with the plan on a volume, a one-off service copies a plan in, an optional Caddy proxy puts HTTPS and a password in front, and a script proves all of it in throwaway containers.',
    diagrams: ['container-topology'],
    whereWeAre:
      'The planner has a service layer written against ports (chapter 25), and its file adapters pass the same contract suites as the in-memory ones (chapter 26). The file adapter finds its directory through `PLAN_DATA_DIR` or by walking up from the working directory. Chapter 22 compared hosts and concluded that the planner needs a process that stays up and a disk it can write; nothing packages it yet, and it runs from a checkout with `pnpm run dev` or `pnpm start`.',
    problem:
      'A checkout is not something a server can run: it needs Node 26, pnpm at one exact version, a full install and a build, and the plan sits in a folder inside the repository next to a file of secrets. A container fixes the first half and raises a new question for the second: a container’s own file system is thrown away with it, so the files the planner writes need a home that outlives the container, a way to get there, and an owner the server is allowed to be.',
    outcomes: [
      'write a two-stage Dockerfile for a pnpm workspace whose dependency layer stays cached until the lockfile changes',
      'say what belongs in an image, what belongs on a volume and what belongs in an environment file',
      'run a one-off Compose service that fills an empty volume and does nothing the second time',
      'explain why a server process starts as root, hands over a directory and then drops to an unprivileged user',
      'put a reverse proxy with HTTPS and a password in front of a container that listens on localhost only',
      'test an image with a script that cleans up after itself',
    ],
    concepts: [
      {
        term: 'Multi-stage build',
        explanation:
          'A Dockerfile may have several `FROM` lines, and each starts a new image from nothing. A later stage copies chosen files out of an earlier one with `COPY --from`, and only the last stage is what you run. The compiler, the sources and the development dependencies stay in a stage that is thrown away: think of it as a CI job whose only artefact is the `.output` folder.',
        link: { label: 'Docker: multi-stage builds', href: 'https://docs.docker.com/build/building/multi-stage/' },
      },
      {
        term: 'Layers and the build cache',
        explanation:
          'Every instruction in a Dockerfile produces a layer, and Docker reuses a layer when the instruction and the files it copied are unchanged. Once one layer is rebuilt, every layer after it is rebuilt too. So the order matters: copy what changes rarely (the lockfile) before what changes on every commit (the sources).',
        link: {
          label: 'Docker: optimise cache usage in builds',
          href: 'https://docs.docker.com/build/cache/optimize/',
        },
      },
      {
        term: 'Build context and .dockerignore',
        explanation:
          'The build context is the folder sent to the builder; `COPY . .` can copy anything in it. `.dockerignore` removes paths from the context before the build sees them. It works like `.gitignore`, but it guards something else: whatever is copied into a layer stays readable in the image for anyone who can pull it.',
        link: { label: 'Docker: build context', href: 'https://docs.docker.com/build/concepts/context/' },
      },
      {
        term: 'Volume',
        explanation:
          'A container’s file system is created with the container and deleted with it. A named volume is a directory Docker keeps outside any container and mounts at a path inside one, so the files survive a rebuild, a restart and a new image. The planner’s volume is mounted at `/data`, and `PLAN_DATA_DIR=/data` tells the file adapter to look there.',
        link: { label: 'Docker: volumes', href: 'https://docs.docker.com/engine/storage/volumes/' },
      },
      {
        term: 'Compose services and profiles',
        explanation:
          '`compose.yaml` describes containers as services: which image, which volumes, which ports, which environment file. A service with `profiles` is skipped by a plain `docker compose up` and runs only when its profile is named. That is how one file holds the always-on planner, a seed that runs once and a proxy that only a server needs.',
        link: { label: 'Docker Compose: profiles', href: 'https://docs.docker.com/compose/how-tos/profiles/' },
      },
      {
        term: 'Reverse proxy',
        explanation:
          'A server that takes the public request and passes it on to another server that is not reachable from outside. Here Caddy owns ports 80 and 443, obtains the certificate, asks for a password and forwards to `planner:3000` on the Compose network. The planner behind it sees plain HTTP and learns the original scheme from the `X-Forwarded-Proto` header.',
        link: {
          label: 'Caddy: reverse_proxy',
          href: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy',
        },
      },
    ],
    decisions: [
      {
        question: 'Where do the plan’s files live when the planner runs in a container?',
        options: [
          {
            name: 'On a volume at /data, with the committed plan bundled in the image as a read-only fallback',
            pros: [
              'The files outlive the container and the image',
              'An empty volume still shows a plan, and refuses writes instead of losing them',
              'No live data or secret is ever in a layer',
            ],
            cons: ['A second step, the seed, before the planner can be edited', 'One container per volume'],
          },
          {
            name: 'Copy the whole data folder into the image',
            pros: ['One artefact, nothing to seed'],
            cons: [
              'Every edit is lost when the container is replaced',
              'The secrets in `local.json` become part of an image',
            ],
          },
          {
            name: 'Bind-mount the checkout’s data folder',
            pros: ['The container and `pnpm run dev` share one plan'],
            cons: ['Needs a checkout next to the container', 'Two servers writing the same files'],
          },
        ],
        chosen: 'On a volume at /data, with the committed plan bundled in the image as a read-only fallback',
        why: 'The repository says it in three places. `.dockerignore`: live data and secrets belong on the `/data` volume, never in an image, and `plan.json` stays because the build bundles it as the read-only fallback. `compose.yaml`: one volume that outlives the container. The Dockerfile: empty, the data directory serves the plan bundled at build time, read-only, until `plan.json` is copied in.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'commit',
            ref: '31397e8',
            note: 'the plan on a volume (`PLAN_DATA_DIR=/data`); live data and secrets out of the context',
          },
          { kind: 'file', ref: '.dockerignore', note: 'lines 16-19: what is kept out and why `plan.json` stays' },
          { kind: 'file', ref: 'compose.yaml', note: 'lines 19-22: one volume, one container' },
          { kind: 'file', ref: 'apps/web/Dockerfile', note: 'lines 40-43: the data directory and the fallback' },
        ],
      },
      {
        question: 'How does a plan get into an empty volume?',
        options: [
          {
            name: 'A one-off seed service that copies the plan and the sync state, never local.json',
            pros: [
              'Runs only when asked for, and does nothing when the volume already holds a plan',
              'Uses the image that is already built, as the server’s user',
              'Secrets never travel as files',
            ],
            cons: ['A manual step after the first start', 'The calendar apps must be connected again on the server'],
          },
          {
            name: 'Copy the plan in from the entrypoint on every start',
            pros: ['No extra command'],
            cons: ['The image or a mount must carry the live plan', 'A start-up script that can overwrite data'],
          },
          {
            name: 'Copy by hand with docker cp',
            pros: ['Nothing to maintain'],
            cons: ['The files arrive owned by the wrong user', 'Easy to copy `local.json` along'],
          },
        ],
        chosen: 'A one-off seed service that copies the plan and the sync state, never local.json',
        why: 'The comment above the service records what it copies and why: it keeps `sync.json`, so the server goes on with the calendars the checkout made instead of adding new ones, and `local.json` stays behind, with the OAuth clients set in `planner.env` instead. It writes as `node` so the planner can change the files it finds. The repository does not say why this is a Compose service and not a step of the entrypoint: the comparison with the other two options is our reconstruction.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'commit',
            ref: '31397e8',
            note: '"a one-off seed service that copies the plan from the checkout, never local.json"',
          },
          {
            kind: 'file',
            ref: 'compose.yaml',
            note: 'lines 29-33 and 39-40: what the seed keeps, what it leaves, whom it writes as',
          },
          { kind: 'file', ref: 'docs/deployment.md', note: 'lines 52-54: before and after the seed' },
        ],
      },
      {
        question: 'Which user runs the server, when some hosts mount the volume owned by root?',
        options: [
          {
            name: 'Start as root, hand the data directory to node, then drop to node',
            pros: [
              'Works on a Docker volume and on a hosted volume owned by root',
              'The server itself never runs as root',
              'Still starts when the platform forces a non-root user',
            ],
            cons: ['An entrypoint script to keep', 'A recursive `chown` on every start'],
          },
          {
            name: 'USER node in the Dockerfile',
            pros: ['No script: the first commit did exactly this'],
            cons: ['A volume mounted owned by root cannot be written, so the planner stays read-only'],
          },
          {
            name: 'Run the server as root',
            pros: ['Any volume is writable'],
            cons: ['A bug in the server has root inside the container'],
          },
        ],
        chosen: 'Start as root, hand the data directory to node, then drop to node',
        why: 'The first commit ended the image with `USER node`. The second replaced it with an entrypoint, and both the commit and the script say why: hosted volumes (Fly.io, Railway, Render) are mounted owned by root, so the directory is handed to `node` first. The Dockerfile adds that the container starts as root only for that. The smoke test holds both ends: a root-owned volume becomes writable, and a container started with `--user node` still becomes healthy.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'commit',
            ref: '12fc6ad',
            note: '"The entrypoint hands a root-owned volume (Fly.io, Railway, Render) to the node user and drops to it."',
          },
          { kind: 'file', ref: 'apps/web/docker-entrypoint.sh', note: 'lines 7-16' },
          { kind: 'file', ref: 'apps/web/Dockerfile', note: 'line 45' },
          { kind: 'file', ref: 'scripts/docker-smoke.sh', note: 'lines 66-76: the two starts it checks' },
        ],
      },
      {
        question: 'How is a planner with no sign-in of its own exposed on a server?',
        options: [
          {
            name: 'Publish it on 127.0.0.1 only, and put an optional Caddy proxy with HTTPS and basic auth in front',
            pros: [
              'One public door, and it asks for a password',
              'The certificate is obtained and renewed by the proxy',
              'Nothing changes for a local run: the proxy is a profile',
            ],
            cons: [
              'One account for everyone',
              'Calendar apps that subscribe to the `.ics` feeds cannot type a password',
              'Ports 80 and 443 and a domain are needed',
            ],
          },
          {
            name: 'Publish port 3000 on every interface',
            pros: ['Nothing to configure: the first commit did this'],
            cons: ['Anyone who reaches the server can edit the plan and connect calendars', 'No HTTPS'],
          },
          {
            name: 'Build sign-in into the planner',
            pros: ['Accounts per person', 'Works on any host'],
            cons: ['A feature the planner does not have yet'],
          },
        ],
        chosen: 'Publish it on 127.0.0.1 only, and put an optional Caddy proxy with HTTPS and basic auth in front',
        why: 'The deployment guide states the problem: the planner has no sign-in of its own yet, so anyone who reaches it can edit the plan and connect calendars. `compose.yaml` states the answer: reachable from this machine only, and on a server the proxy is the one public door. The `Caddyfile` marks it as temporary: one account for the whole planner, until it has sign-in of its own. Why Caddy and not another proxy is not recorded anywhere.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'commit',
            ref: '12fc6ad',
            note: 'publishes the planner on localhost only; a Caddy proxy profile with HTTPS and basic auth',
          },
          { kind: 'file', ref: 'compose.yaml', note: 'lines 23-26 and 55-74' },
          { kind: 'file', ref: 'Caddyfile', note: 'lines 5-8' },
          { kind: 'file', ref: 'docs/deployment.md', note: 'lines 92-97: "Protect it."' },
        ],
      },
      {
        question: 'What goes into the image that runs?',
        options: [
          {
            name: 'Only Nitro’s .output, copied out of a build stage',
            pros: ['No sources, no pnpm, no development dependencies in the running image', 'One folder to copy'],
            cons: ['Relies on Nitro tracing every run-time dependency, the solver’s `.wasm` included'],
          },
          {
            name: 'One stage: the built workspace as it is',
            pros: ['The simplest Dockerfile'],
            cons: ['The whole `node_modules` and every source file ship with the server'],
          },
          {
            name: 'A pruned production install next to the build output',
            pros: ['Does not depend on the tracer'],
            cons: ['A second install to keep in step with the build'],
          },
        ],
        chosen: 'Only Nitro’s .output, copied out of a build stage',
        why: 'The Dockerfile records why one folder is enough: Nitro’s output is self-contained, it traced its dependencies, highs and its `.wasm` included (chapter 22 shows the two lines of `vite.config.ts` that make the tracer copy the solver). The commit says the image keeps only that output. Neither says why the other two were not taken: that a smaller image without the toolchain was the aim is our reconstruction.',
        evidence: 'inferred',
        sources: [
          {
            kind: 'commit',
            ref: '31397e8',
            note: '"builds the workspace in one stage and keeps only Nitro\'s output in the image"',
          },
          { kind: 'file', ref: 'apps/web/Dockerfile', note: 'lines 31-38' },
          {
            kind: 'file',
            ref: 'apps/web/vite.config.ts',
            note: 'lines 10-11 and 22-23: highs kept external and traced whole',
          },
        ],
      },
    ],
    steps: [
      {
        title: 'Decide what the build may see',
        detail:
          'Before the first `COPY`, list what must never reach a layer. `.dockerignore` drops everything in the data folder except `plan.json`, which the build bundles as the fallback plan, and every settings file that can hold a secret. `planner.env` is ignored by git as well, since it is the file the secrets go into.',
        files: [
          {
            path: '.dockerignore',
            lines: [16, 25],
            note: 'live data, exports and settings files stay out; `plan.json` stays in',
          },
          { path: '.gitignore', lines: [6, 7], note: '`planner.env` is never committed' },
          {
            path: 'packages/plan-data/src/fs/bundled.ts',
            lines: [11, 15],
            note: '`bundledPlan`: the plan a host with no data directory serves',
          },
        ],
        commit: '31397e8',
      },
      {
        title: 'Build the workspace in a stage that is thrown away',
        detail:
          'The build stage installs pnpm at the version `package.json` pins, downloads every dependency from the lockfile alone, and only then copies the sources. Changing a source file reuses the download layer; changing the lockfile does not. `pnpm install --offline` links what was fetched, and Nx builds `@lc/web`.',
        files: [
          {
            path: 'apps/web/Dockerfile',
            lines: [6, 29],
            note: 'the base image, pnpm, `pnpm fetch`, then the sources and the build',
          },
          {
            path: 'package.json',
            lines: [45, 48],
            note: '`engines.node` and `packageManager`, which the Dockerfile reads',
          },
        ],
        commands: ['docker build -f apps/web/Dockerfile -t learning-curve-planner .'],
        commit: '31397e8',
      },
      {
        title: 'Keep only the server in the image that runs',
        detail:
          'The runtime stage starts again from the slim Node image and copies one folder out of the build stage. It sets the three variables the server reads, creates `/data` owned by `node`, declares it a volume, and adds a health check that asks the server for the plan with Node’s own `fetch`, because the slim image has no curl.',
        files: [
          {
            path: 'apps/web/Dockerfile',
            lines: [31, 53],
            note: 'the runtime stage: environment, `.output`, `/data`, entrypoint, health check, command',
          },
          {
            path: 'packages/plan-data/src/fs/files.ts',
            lines: [12, 18],
            note: '`findDataDir`: `PLAN_DATA_DIR` wins over the search for a checkout',
          },
        ],
        commit: '31397e8',
      },
      {
        title: 'Run it with Compose: the image, the settings, the volume, the port',
        detail:
          'The `planner` service builds from the repository root, reads an optional environment file, mounts the named volume `plan-data` at `/data` and publishes port 3000 on `127.0.0.1` only. Started on an empty volume, the planner shows the plan bundled in the image and refuses every write: `canWritePlan` is true only when the directory holds a `plan.json` the process may write.',
        files: [
          { path: 'compose.yaml', lines: [8, 27], note: 'the `planner` service' },
          { path: 'compose.yaml', lines: [76, 79], note: 'the named volumes' },
          { path: 'planner.env.example', lines: [1, 19], note: 'every setting of the planner, all optional' },
          {
            path: 'packages/plan-data/src/fs/plans.ts',
            lines: [20, 28],
            note: '`canWritePlan`: the mark of a writable data directory',
          },
        ],
        commands: ['cp planner.env.example planner.env', 'docker compose up -d --build'],
        commit: '31397e8',
      },
      {
        title: 'Seed the volume once',
        detail:
          'The `seed` service runs the same image as `node`, with the volume and a read-only mount of the folder to copy from. It stops when the volume already holds a plan; otherwise it copies `plan.json` and `edits.json`, then `history.json`, `sync.json` and `library/` when they exist. `local.json`, the file with secrets, is never copied. On a server `PLAN_SEED_DIR` names a folder outside the checkout.',
        files: [
          { path: 'compose.yaml', lines: [29, 53], note: 'the `seed` service and its script' },
          { path: 'docs/deployment.md', lines: [140, 147], note: 'seeding a server from a folder copied with rsync' },
        ],
        commands: ['docker compose --profile seed run --rm seed'],
        commit: '31397e8',
      },
      {
        title: 'Hand a root-owned volume to the server’s user',
        detail:
          'A Docker volume mounted over `/data` inherits the owner the image gave that directory, so `USER node` was enough locally. Hosted volumes arrive owned by root. The entrypoint therefore starts as root, makes `node` the owner of the data directory, and replaces itself with the server running as `node`. Started as another user already, it changes nothing and runs the command.',
        files: [
          { path: 'apps/web/docker-entrypoint.sh', lines: [1, 16], note: 'the whole script' },
          { path: 'apps/web/Dockerfile', lines: [45, 47], note: 'the entrypoint replaces `USER node`' },
        ],
        commit: '12fc6ad',
      },
      {
        title: 'Put HTTPS and a password in front',
        detail:
          'The `proxy` service is a profile: Caddy on ports 80 and 443, the `Caddyfile` mounted read-only, and two volumes of its own so certificates are not requested again after a restart. The `Caddyfile` takes the domain, the user and the password hash from `planner.env` and forwards to `planner:3000`. The planner builds its calendar sign-in callbacks from `X-Forwarded-Proto`, so they stay `https` behind the proxy.',
        files: [
          { path: 'Caddyfile', lines: [1, 19], note: 'the whole configuration' },
          { path: 'compose.yaml', lines: [55, 74], note: 'the `proxy` service' },
          { path: 'planner.env.example', lines: [21, 27], note: 'the proxy’s three settings and how to make the hash' },
          {
            path: 'apps/web/src/server/public-url.ts',
            lines: [7, 12],
            note: '`publicUrl` takes the scheme the proxy forwards',
          },
        ],
        commands: [
          "docker run --rm caddy:2 caddy hash-password --plaintext 'your password'",
          'docker compose --profile proxy up -d',
        ],
        commit: '12fc6ad',
      },
      {
        title: 'Prove it with a smoke test, then write the guide',
        detail:
          'The script builds the image and runs it under a throwaway Compose project on its own port, with a temporary settings file, and a `trap` removes every container, volume and file whatever happens. Each line it prints is one promise of this chapter: healthy on an empty volume, running as `node`, read-only before the seed, writable after it, writable on a root-owned volume. `docs/deployment.md` then says how to run all of it, locally and on a server.',
        files: [
          {
            path: 'scripts/docker-smoke.sh',
            lines: [9, 26],
            note: 'the throwaway project, port and settings file, and the clean-up',
          },
          { path: 'scripts/docker-smoke.sh', lines: [46, 76], note: 'the checks without the proxy' },
          {
            path: 'scripts/docker-smoke.sh',
            lines: [78, 92],
            note: 'the proxy checks behind `--proxy`, and the verdict',
          },
          { path: 'package.json', lines: [19, 19], note: 'the `docker:smoke` script' },
          { path: 'docs/deployment.md', lines: [68, 88], note: 'what each check proves' },
        ],
        commands: ['pnpm run docker:smoke', 'pnpm run docker:smoke --proxy'],
        commit: 'db94db3',
      },
    ],
    checkpoint: {
      commands: [
        'docker compose up -d --build',
        'docker compose ps',
        'docker compose --profile seed run --rm seed',
        'curl -s localhost:3000/api/plan',
        'pnpm run docker:smoke',
      ],
      expect: [
        '`docker compose ps` shows the planner as `healthy`',
        'before the seed, http://localhost:3000 shows the plan baked into the image with no editing controls',
        'the seed prints `Plan copied into the volume.`, and `The volume already holds a plan: nothing copied.` when run again',
        '`curl` returns the plan as JSON, and an edit made in the browser survives `docker compose restart planner`',
        'the smoke test prints one `ok` line per check, among them `ok   the server runs as node, not root`, `ok   a write is refused` and `ok   a write is stored`, and ends with `All checks passed.`',
      ],
      quiz: [
        {
          question: 'Why does the Dockerfile copy `pnpm-lock.yaml` and run `pnpm fetch` before `COPY . .`?',
          options: [
            'pnpm cannot install once the sources are present',
            'The layer with the downloaded dependencies is reused until the lockfile changes, so a source change does not download them again',
            'It makes the final image smaller',
          ],
          answer: 1,
          explanation:
            'A layer is reused while its instruction and the files it copied are unchanged. The sources change on every commit, the lockfile rarely. The final image is small for another reason: it is a second stage that copies only `.output`.',
        },
        {
          question: 'You start the planner on a new, empty volume and try to rename the plan. What happens?',
          options: [
            'The server fails its health check, because there is no `plan.json`',
            'The rename is written into the image’s copy of the plan',
            'The plan bundled in the image is shown, and the write is refused with 403 until a `plan.json` is copied into the volume',
          ],
          answer: 2,
          explanation:
            'A data directory without a writable `plan.json` reads as the bundled plan and cannot be written. The smoke test checks exactly this before it runs the seed: the plan answers 200 and a write answers 403.',
        },
        {
          question: 'Why does the container start as root when the server must not run as root?',
          options: [
            'To hand a volume that a host mounted owned by root to the `node` user, after which the entrypoint runs the server as `node`',
            'Port 3000 can only be opened by root',
            'The health check needs root',
          ],
          answer: 0,
          explanation:
            'Only root can change the owner of a directory. The entrypoint does that one thing and then replaces itself with the server as `node`; the smoke test reads the owner of process 1 to confirm it.',
        },
      ],
    },
    pitfalls: [
      'The image contains `plan.json`, your plan, as the fallback: push it only to a private registry.',
      'An image built on an Apple Silicon Mac is `arm64`, and most servers are `amd64`: the container stops with `exec format error`. Build on the server or with `--platform linux/amd64`.',
      'The password hash contains `$` signs: keep `PROXY_PASSWORD_HASH` in single quotes in `planner.env`, so they are taken as they are.',
      '`docker compose down -v` deletes the volume and everything in it. `docker compose down` and `stop` do not.',
      'Calendar apps that subscribe to the `.ics` feeds cannot type a password. The `Caddyfile` shows how to leave `/api/ics/*` open, which makes the feeds readable by anyone who has their address.',
      'A volume that cannot change owners (SMB, Azure Files) makes the entrypoint log `planner: could not hand /data to uid 1000`: mount it as uid 1000 instead.',
      'After the seed, the container and the checkout hold separate copies of the plan. If both sync the same calendar apps, events are duplicated: disconnect the apps in one of them.',
      'Inside `compose.yaml` a shell variable is written `$$file`: a single `$` belongs to Compose, which would substitute it before the shell runs.',
    ],
    tradeoffs: [
      'One container per volume: the files and the calendar-sync lock assume a single server, so there are no replicas and every update is a short gap.',
      'The seed is a manual, one-time step. In exchange nothing at start-up can overwrite a plan, and secrets never travel as files.',
      'Basic auth at the proxy is one account for the whole planner. It closes the door without adding sign-in to the app, and it locks out calendar subscriptions unless the feeds are left open.',
      'The image is built from the whole workspace on the machine that runs it, which needs about 2 GB of memory on a small server. A registry and a cross-build avoid that at the price of a private registry to keep.',
      'The smoke test and the proxy were run on one machine, on `https://localhost`. The steps for Fly.io, Railway, Render and Azure in the guide follow the providers’ documentation and were not run from this repository.',
    ],
    links: [
      { label: 'Docker: multi-stage builds', href: 'https://docs.docker.com/build/building/multi-stage/' },
      { label: 'Dockerfile reference', href: 'https://docs.docker.com/reference/dockerfile/' },
      { label: 'Docker: optimise cache usage in builds', href: 'https://docs.docker.com/build/cache/optimize/' },
      { label: 'Docker: build context and .dockerignore', href: 'https://docs.docker.com/build/concepts/context/' },
      { label: 'Docker: volumes', href: 'https://docs.docker.com/engine/storage/volumes/' },
      { label: 'Compose file reference', href: 'https://docs.docker.com/reference/compose-file/' },
      { label: 'Docker Compose: profiles', href: 'https://docs.docker.com/compose/how-tos/profiles/' },
      { label: 'pnpm fetch', href: 'https://pnpm.io/cli/fetch' },
      { label: 'Caddy: reverse_proxy', href: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy' },
      { label: 'Caddy: basic_auth', href: 'https://caddyserver.com/docs/caddyfile/directives/basic_auth' },
      { label: 'Caddy: automatic HTTPS', href: 'https://caddyserver.com/docs/automatic-https' },
    ],
    next: 'Chapter 28 (`shared-stopwatch`) moves the Focus stopwatch from the browser’s storage to the server, so that a second client can share it.',
  },
] satisfies readonly Syllabus[]
