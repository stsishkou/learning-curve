// Chapters 28 to 30: the stopwatch moves to the server, its protocol is decoded in Swift, and a Mac menu-bar app becomes
// the second client. Every path and line range is read at the chapters' pin in the catalogue.
import type { Syllabus } from './types'

export const PART_8 = [
  {
    id: 'shared-stopwatch',
    summary:
      'The Focus stopwatch leaves the browser. Its rules move into a `focus` area of `plan-domain`, a `FocusService` in `plan-service` holds one stopwatch per person behind two ports, and three thin routes let any screen read it, press it and hear of a change. The Focus page then shows a press at once and takes the server’s answer.',
    diagrams: ['a-press-reaches-another-screen'],
    whereWeAre:
      'The Focus page from `planner-grows` times one session with a stopwatch kept in `localStorage`, so it exists in one tab of one browser. Chapters 25 to 27 gave every plan operation one implementation in `packages/plan-service`, written against ports, with a contract suite per port and adapters in `packages/plan-data`. The host has no accounts: every call is made by the local owner.',
    problem:
      'The owner wants the timer outside the browser too: a Mac app first, a watch later. Every place that shows the timer must show the same one. A stopwatch in `localStorage` cannot be read by a second screen, and the rules that decide what the page lists and what Finish logs sit inside the page, where no server can run them.',
    outcomes: [
      'model a timer as state that keeps the moment it was started, and read its time as a pure function of that state and a moment',
      'describe every button press as a command and apply it with a reducer that the server and the page share',
      'send a client one snapshot that holds everything it draws, the server’s clock included',
      'refuse a press made on an older state with a revision, and answer the loser with the state that won',
      'push changes to open pages with server-sent events from a route that streams a `ReadableStream`',
      'show a press before the server answers, and keep one press while the server is out of reach',
    ],
    concepts: [
      {
        term: 'State that keeps a moment, not a count',
        explanation:
          'A timer that adds one every second is right only while its process runs and only in that process. A timer that stores when it was started, and the time banked before that start, has nothing to keep up to date: its reading is `banked + (now - startedAt)`, computed by whoever asks. Two screens that hold the same record and agree on the present show the same time without talking to each other.',
      },
      {
        term: 'Command and reducer',
        explanation:
          'A command is a small object that says what was pressed: `{ type: "pause", revision, at }`. A reducer is a pure function from a state and a command to the next state, the same shape as the function you pass to `useReducer`. Because it is pure TypeScript in the domain, the server runs it to store the change and the page runs it to show the press before the answer arrives.',
        link: {
          label: 'Extracting state logic into a reducer (React)',
          href: 'https://react.dev/learn/extracting-state-logic-into-a-reducer',
        },
      },
      {
        term: 'Snapshot',
        explanation:
          'One JSON object that holds everything a screen needs to draw: the state, the server’s clock at the moment it was made, today’s list, the session to time and the block under way. A screen that receives whole snapshots holds no rule of its own and can drop a message without harm, because the next one carries everything again.',
      },
      {
        term: 'Server-sent events and EventSource',
        explanation:
          'A response with the content type `text/event-stream` that the server never finishes. It writes text frames, `event:` and `data:` lines ended by an empty line, whenever it has something to say. In the browser `new EventSource(url)` reads them, fires a listener per named event, and reconnects by itself when the connection drops. It is one-way: a press still travels as an ordinary `POST`.',
        link: {
          label: 'Using server-sent events (MDN)',
          href: 'https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events',
        },
      },
      {
        term: 'Revision on a command',
        explanation:
          'The state carries a number that moves by one on every stored change. A command names the revision its screen saw. The server applies the command only if that is still the stored revision and answers `409` with the current snapshot otherwise. It is the optimistic concurrency of chapter 26, with one difference: the loser is not retried, because a press made on an old picture may no longer mean what the person intended.',
        link: { label: '409 Conflict (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/409' },
      },
      {
        term: 'Optimistic press and clock offset',
        explanation:
          'The page applies a press to its copy of the state with the domain’s reducer and sends it; the answer replaces the copy. To tick between answers it needs the server’s present, so it keeps `offset = snapshot.now - Date.now()` and adds it to its own clock. A laptop whose clock is minutes off still shows the time every other screen shows.',
      },
    ],
    decisions: [
      {
        question: 'Who owns the stopwatch once more than one screen shows it?',
        options: [
          {
            name: 'The server owns everything and a screen only displays, with an offline fallback',
            pros: [
              'One record, so screens cannot disagree',
              'The rules run in one place, in TypeScript',
              'A screen that loses the server still shows the right time, because the record holds a moment',
            ],
            cons: ['A press needs the server: while it is out of reach the press waits'],
          },
          {
            name: 'Each app owns its stopwatch and pushes its status; the server owns the rules',
            pros: ['Timing never depends on the network'],
            cons: ['Devices can disagree'],
          },
          {
            name: 'Each app is independent and re-implements the rules against `GET /api/plan`',
            pros: ['No server work'],
            cons: ['The rules exist twice'],
          },
        ],
        chosen: 'The server owns everything and a screen only displays, with an offline fallback',
        why: 'The design document compares the three and records the choice: "The owner requires one stopwatch in sync everywhere. Because the record holds the moment the timer started and not a count, a device that loses the server keeps showing the right time and only its next button press has to wait." Its anti-goals name what the other two would bring: "Two stopwatches that can disagree" and "Session or finish rules written a second time in Swift".',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: 'sections "Approaches" (who owns the stopwatch and the rules) and "Anti-goals"',
          },
        ],
      },
      {
        question: 'What does the record hold: a running count, or the moment of the start?',
        options: [
          {
            name: 'The moment of the last start, the time banked before it and the first start',
            pros: [
              'Nothing has to tick on the server',
              'Every screen computes the same reading from the same record',
              'Right after a reload, a sleeping laptop or a lost connection',
            ],
            cons: ['Screens must agree on the present, so the snapshot carries the server’s clock'],
          },
          {
            name: 'A count of elapsed time that the server advances',
            pros: ['A screen displays a number as it arrives'],
            cons: [
              'The server writes on every tick, and a screen is behind by the age of its last message',
              'A screen with no connection shows a frozen number',
            ],
          },
        ],
        chosen: 'The moment of the last start, the time banked before it and the first start',
        why: 'The commit that adds the area says it: "The stopwatch keeps the moment it was started, not a count, so every screen that reads it shows the same time." The browser’s stopwatch already worked this way for reloads; the design keeps the meaning of `startedAt`, `banked` and `began` and moves the times to the server’s clock.',
        evidence: 'evidenced',
        sources: [
          { kind: 'commit', ref: 'b64dda3' },
          { kind: 'file', ref: 'packages/plan-domain/src/focus/state.ts', note: 'TSDoc of `elapsedAt`' },
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: 'section "The record"',
          },
        ],
      },
      {
        question: 'How does a screen hear that the stopwatch changed?',
        options: [
          {
            name: 'Server-sent events for changes and plain HTTP for commands',
            pros: [
              'A browser and Apple’s `URLSession` speak both with no library',
              'The stream is an ordinary `GET`: the route returns a `Response`',
              '`EventSource` reconnects by itself',
            ],
            cons: [
              'One-way, so a press is a second request',
              'An open connection per screen, and a heartbeat to keep proxies from closing it',
            ],
          },
          {
            name: 'WebSocket',
            pros: ['Both directions on one connection'],
            cons: ['An upgrade handshake and a message format of its own, where a `POST` already carries a press'],
          },
          {
            name: 'Polling',
            pros: ['Nothing to keep open'],
            cons: ['A press on one screen shows on another only at the next poll'],
          },
        ],
        chosen: 'Server-sent events for changes and plain HTTP for commands',
        why: 'The design document: "Server-sent events, WebSocket and polling were compared. Chosen: server-sent events for changes and plain HTTP for commands, with a fetch whenever an app or page comes to the front. Apple’s `URLSession` and every browser speak both with no library, and a watch app is suspended off-wrist under any option." An anti-goal rules out "a protocol that only one server framework or one client library can speak". The cons listed for WebSocket and polling are ours; the document names the options without listing their faults.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: 'sections "Approaches" (how a device hears of a change) and "Anti-goals"',
          },
        ],
      },
      {
        question: 'What happens to a press made on a state that has since moved?',
        options: [
          {
            name: 'The command names the revision it saw; a stale one is refused with `conflict` and answered with the current snapshot',
            pros: [
              'Of two presses on the same state exactly one is applied',
              'The screen that lost shows what won without a second request',
            ],
            cons: ['The person may have to press again'],
          },
          {
            name: 'Retry the command on a fresh read, as a plan save does',
            pros: ['No press is refused'],
            cons: ['A Pause aimed at a running timer could land on one that another screen has already reset'],
          },
          {
            name: 'Last press wins, no revision',
            pros: ['Nothing to compare'],
            cons: ['Two screens can both believe their press was the one applied'],
          },
        ],
        chosen:
          'The command names the revision it saw; a stale one is refused with `conflict` and answered with the current snapshot',
        why: 'The repository records what was chosen and part of the reason. The port: "of two writers who read the same state, one wins". The design: "A stale revision is the existing `conflict` failure, answered with the current snapshot so the caller can show it." Why a press is not retried the way chapter 26 retries a save is our reconstruction: a plan change is computed again from a fresh read, while a press is a decision made by a person looking at a picture.',
        evidence: 'inferred',
        sources: [
          { kind: 'file', ref: 'packages/plan-service/src/ports/focus.ts', note: 'TSDoc of `FocusStore`' },
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: 'section "Ports and use cases", `command`',
          },
          { kind: 'commit', ref: '116499e', note: '"A press names the revision it saw and loses to a conflict"' },
        ],
      },
      {
        question: 'Where are the rules and the protocol described?',
        options: [
          {
            name: 'A `focus` area of `@lc/plan-domain`, entry `./focus`, that imports only core',
            pros: [
              'The service, the routes and the page may all import the domain',
              'The reducer the server runs is the one the page runs',
              'Types, parsers, JSON Schema and fixtures sit together, with a test that fails when they drift',
            ],
            cons: ['The domain package grows another area'],
          },
          {
            name: 'A separate contract package',
            pros: ['The protocol has a package of its own to version'],
            cons: ['Under the layer rule the module, the service and the app could not all import it'],
          },
          {
            name: 'Leave the rules in the page and repeat them on the server',
            pros: ['The page does not change'],
            cons: ['Two copies of what Finish logs and of what today’s list holds'],
          },
        ],
        chosen: 'A `focus` area of `@lc/plan-domain`, entry `./focus`, that imports only core',
        why: 'The design document: "The parts a server must run move to a new area of `@lc/plan-domain`, entry `./focus`, depending on core only", and for the protocol: "The service, the routes and the page can all import it there; a separate contract package could be imported by none of the three under the layer rule, so none is added."',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: 'sections "Rules move into the domain" and "The protocol"',
          },
          { kind: 'file', ref: 'docs/architecture.md', note: 'the `./focus` row of the areas table' },
        ],
      },
    ],
    steps: [
      {
        title: 'Open a `focus` area in the domain',
        detail:
          'The rhythm and finish rules sat in the Focus page’s `model/` folder, where only a browser could run them. They move to `packages/plan-domain/src/focus`, a new entry `./focus` of the package. A lint override keeps the area to core, so the areas of the domain still depend one way. The page’s own files shrink to what is per device and import the rest by name.',
        files: [
          { path: 'packages/plan-domain/package.json', lines: [6, 15], note: 'the `./focus` entry among the areas' },
          {
            path: '.oxlintrc.json',
            lines: [289, 320],
            note: 'what `src/focus/**` may import: "focus may import only core"',
          },
          {
            path: 'packages/plan-domain/src/focus/index.ts',
            note: 'the public entry: rhythm, finish, queue, commands, state, parsers, schema, snapshot',
          },
          {
            path: 'modules/planner/src/pages/focus/model/blocks.ts',
            lines: [1, 23],
            note: 'the page keeps the face and `still`, and imports the shared rhythm from the domain',
          },
        ],
        commit: 'b64dda3',
      },
      {
        title: 'Write the stopwatch as state, commands and a reducer',
        detail:
          '`FocusState` is the record: a revision, the watch, the rhythm and the place in it. `elapsedAt` reads the time at a moment and `stoppedAt` banks a run. `FocusCommand` lists every press, each with the revision it saw and its moment. `reduceFocus` gives the next state for any command but finish; `finishStep` says what a finish comes to, because a finish also changes the plan.',
        files: [
          {
            path: 'packages/plan-domain/src/focus/state.ts',
            lines: [3, 36],
            note: 'the record, the empty state, `elapsedAt` and `stoppedAt`',
          },
          {
            path: 'packages/plan-domain/src/focus/commands.ts',
            lines: [9, 24],
            note: 'every press as a member of `FocusCommand` (`pull` on a start came with a later commit, `b26de84`)',
          },
          {
            path: 'packages/plan-domain/src/focus/commands.ts',
            lines: [44, 90],
            note: 'one case per command, and `reduceFocus`: the revision moves by one even when nothing else does',
          },
          {
            path: 'packages/plan-domain/src/focus/commands.ts',
            lines: [92, 123],
            note: '`finishStep`: log, ask about a long run, or nothing to finish',
          },
          {
            path: 'packages/plan-domain/src/focus/commands.test.ts',
            lines: [35, 59],
            note: 'start, pause and resume as plain assertions on the reducer',
          },
        ],
        commands: ['pnpm exec nx run @lc/plan-domain:test'],
        commit: 'b64dda3',
      },
      {
        title: 'Describe what a screen receives: the snapshot',
        detail:
          '`focusSnapshot` turns a plan, a state and a moment into everything a screen draws, so a screen decides nothing. `now` is the server’s clock when the snapshot was made. Parsers read a command and a snapshot from outside, and a test checks JSON fixtures against the parsers, the JSON Schema and the reducer. Chapter 29 decodes the same fixtures in Swift.',
        files: [
          {
            path: 'packages/plan-domain/src/focus/snapshot.ts',
            lines: [57, 76],
            note: '`FocusSnapshot` (`more`, `today` and `progress` were added by later commits: `0a87e42`, `b2c0af5`, `b26de84`)',
          },
          {
            path: 'packages/plan-domain/src/focus/parse.ts',
            lines: [47, 54],
            note: '`parseFocusCommand` throws an error that names the field at fault',
          },
          {
            path: 'packages/plan-domain/src/focus/protocol.test.ts',
            lines: [247, 291],
            note: 'every command fixture fits the schema and the parser; every transition fixture gives its state after',
          },
        ],
        commit: 'b64dda3',
      },
      {
        title: 'Add two ports, each with its contract suite',
        detail:
          '`FocusStore` reads a person’s state and writes it only at the revision given. `FocusFeed` tells whoever listens that an owner’s stopwatch changed; it carries no payload. Their promises are written as two suites in the testing kit of chapter 26, and the memory ports gain a `Map` for each.',
        files: [
          {
            path: 'packages/plan-service/src/ports/focus.ts',
            lines: [6, 30],
            note: 'the two ports and what every implementation promises',
          },
          {
            path: 'packages/plan-service/src/testing/contracts/focus.ts',
            lines: [18, 56],
            note: '`describeFocusStore`: empty at first, a write at another revision stores nothing, a read is a copy',
          },
          {
            path: 'packages/plan-service/src/testing/contracts/focus.ts',
            lines: [58, 93],
            note: '`describeFocusFeed`: once per publish, nothing after stopping, a listener that throws stops no other',
          },
          {
            path: 'packages/plan-service/src/testing/memory.ts',
            lines: [171, 197],
            note: 'both ports in memory',
          },
          {
            path: 'packages/plan-service/src/testing/memory.test.ts',
            lines: [29, 30],
            note: 'the memory adapter runs both suites',
          },
        ],
        commit: '116499e',
      },
      {
        title: 'Write `FocusService`: view, command, watch',
        detail:
          '`view` answers the snapshot; only the plan’s owner on a writable host has a shared stopwatch. `command` checks the revision, keeps the moment of the press between the last start and the present, reduces, stores and publishes. A finish logs through the plan service before the stopwatch lets go. `watch` subscribes a listener to the feed and, while anyone watches, reads the plan’s revision every three seconds to notice a write by another process.',
        files: [
          {
            path: 'packages/plan-service/src/services/focus.ts',
            lines: [39, 56],
            note: 'the interface: three operations, each answering a `Result`',
          },
          {
            path: 'packages/plan-service/src/services/focus.ts',
            lines: [86, 97],
            note: '`stored`: write at the expected revision, publish, answer the snapshot after',
          },
          {
            path: 'packages/plan-service/src/services/focus.ts',
            lines: [118, 160],
            note: '`command` (lines 132 to 137 are the later `pull`)',
          },
          {
            path: 'packages/plan-service/src/services/focus.ts',
            lines: [99, 113],
            note: 'the poll for a plan written by another process',
          },
          {
            path: 'packages/plan-service/src/services/create.ts',
            lines: [26, 37],
            note: 'a saved plan is published on the feed too, and the service is built over `plans`',
          },
          {
            path: 'packages/plan-service/src/services/focus.test.ts',
            lines: [63, 82],
            note: 'two presses at one revision, and a press from a clock that is off',
          },
        ],
        commands: ['pnpm exec nx run @lc/plan-service:test'],
        commit: '116499e',
      },
      {
        title: 'Keep the state in a file and tell watchers in the process',
        detail:
          'The file adapter keeps `focus.json` in the data directory and replaces it by a rename. A file that is missing or broken reads as the empty state. The feed is a `Map` of listeners per owner, which is enough for a host that is one process. `localPorts` hands both to the services.',
        files: [
          {
            path: 'packages/plan-data/src/fs/focus.ts',
            lines: [10, 40],
            note: 'the store, and what it does beyond the port',
          },
          { path: 'packages/plan-data/src/local/feed.ts', lines: [4, 26], note: '`createProcessFeed`' },
          {
            path: 'packages/plan-data/src/local/index.ts',
            lines: [62, 76],
            note: '`focus` and `focusFeed` among the ports of the host',
          },
          {
            path: 'packages/plan-data/src/fs/fs.test.ts',
            lines: [64, 78],
            note: 'the contract suite over files, and a broken file read as empty',
          },
        ],
        commands: ['pnpm exec nx run @lc/plan-data:test'],
        commit: '49b141d',
      },
      {
        title: 'Add three thin routes',
        detail:
          '`GET /api/focus` answers the snapshot and `POST /api/focus` takes one command. The only thing the route adds to the service is the answer to a conflict: status 409 with the current snapshot. `GET /api/focus/events` returns a `ReadableStream`: the snapshot at once, one `focus` event per change, a comment line every 25 seconds, and a clean end when the caller goes away.',
        files: [
          {
            path: 'apps/web/src/routes/api/focus.ts',
            lines: [14, 48],
            note: 'the two handlers and the 409 with the snapshot',
          },
          {
            path: 'apps/web/src/routes/api/focus_.events.ts',
            lines: [8, 68],
            note: 'the stream: frames, heartbeat, the end on abort, the headers',
          },
          {
            path: 'apps/web/src/server/focus.ts',
            lines: [8, 11],
            note: 'a server function gives the page its first snapshot',
          },
        ],
        commit: '8a30eb8',
      },
      {
        title: 'Put the Focus page on the server’s stopwatch',
        detail:
          'A module imports no server code, so the host passes a `FocusSource` in as a prop: the first snapshot, `send` and `subscribe`. `useSharedWatch` holds the last snapshot, the clock offset and one pending press; four pure functions say what a press, an answer and a pushed snapshot do to that. `useStopwatch` keeps its interface and sends each press when it is given the shared handle. A stopwatch left in `localStorage` is handed to the server once.',
        files: [
          {
            path: 'modules/planner/src/pages/focus/model/use-shared-watch.ts',
            lines: [29, 43],
            note: '`FocusSource`: what the host passes in',
          },
          {
            path: 'modules/planner/src/pages/focus/model/use-shared-watch.ts',
            lines: [48, 103],
            note: '`sharedOf`, `shown`, `pressed`, `answered`, `heard`',
          },
          {
            path: 'modules/planner/src/pages/focus/model/use-shared-watch.ts',
            lines: [191, 230],
            note: 'a press, the retry while stuck, and the one-time move out of the browser',
          },
          {
            path: 'modules/planner/src/pages/focus/model/use-stopwatch.ts',
            lines: [82, 97],
            note: 'the same interface over the shared handle',
          },
          {
            path: 'apps/web/src/shell/focus-source.ts',
            lines: [31, 73],
            note: 'the source in a browser: `fetch` and `EventSource`',
          },
          {
            path: 'apps/web/src/routes/focus.tsx',
            lines: [17, 38],
            note: 'the loader reads the snapshot; one source for the life of the page',
          },
          {
            path: 'modules/planner/src/pages/focus/ui/FocusPage.stories.tsx',
            lines: [1081, 1124],
            note: '`fakeFocus`: a server for the stories, built on the domain’s reducer',
          },
        ],
        commands: ['pnpm exec nx run @lc/planner:test'],
        commit: '8a30eb8',
      },
    ],
    checkpoint: {
      commands: [
        'pnpm exec nx run @lc/plan-domain:test',
        'pnpm exec nx run @lc/plan-service:test',
        'pnpm exec nx run @lc/plan-data:test',
        'pnpm exec nx run @lc/planner:test',
        'pnpm run dev',
        'curl -s localhost:3000/api/focus',
        'curl -N localhost:3000/api/focus/events',
      ],
      expect: [
        'the four test runs pass; the service run lists `of two presses at one revision the second is a conflict and one change is stored`, and the data run lists the suite `fs focus`',
        '`curl -s` prints one JSON object that starts with `{"state":{"revision":` and holds `"now"`, `"queue"`, `"current"`, `"block"` and `"canCommand"`',
        '`curl -N` prints `event: focus` and a `data:` line with the same object at once, stays open, and prints `: ping` every 25 seconds',
        'with http://localhost:3000/focus open in two windows, Start in one shows as a running timer in the other, and each press adds one `event: focus` frame to the `curl -N` output',
        'on a host started with `PLAN_READONLY=1` the snapshot says `"canCommand":false`, and the page keeps its stopwatch in the browser',
      ],
      quiz: [
        {
          question:
            'Two windows show the stopwatch at revision 7. One sends Pause and the other, a moment later, sends Reset, both naming revision 7. What does the second window get?',
          options: [
            'Status 200: the reset is applied after the pause',
            'Status 409 with the snapshot at revision 8: its press was not applied and the window shows the paused timer',
            'Status 409 and nothing else: the window fetches the state again',
            'The service retries the reset on a fresh read, as a plan save is retried',
          ],
          answer: 1,
          explanation:
            'The service compares `command.revision` with the stored revision and answers `conflict`; the route turns that into 409 and adds the current snapshot, so "the screen that lost shows what won without asking again". A press is not retried.',
        },
        {
          question: 'Why does the snapshot carry `now`, the server’s clock?',
          options: [
            'So the server can tell how old a request is',
            'So a screen can sort the queue',
            'So a screen can work out the difference to its own clock and read the stopwatch at the server’s present',
            'So the JSON differs on every request and is never cached',
          ],
          answer: 2,
          explanation:
            'The record holds `startedAt` on the server’s clock. A screen keeps `offset = snapshot.now - Date.now()` and reads `elapsedAt(watch, Date.now() + offset)`, so two devices whose clocks differ show the same time.',
        },
        {
          question: 'The connection drops for a minute while the timer runs. What does the Focus page show?',
          options: [
            'A frozen time, until the stream is back',
            'The time keeps counting; a press made meanwhile waits and is sent again, except Finish, which reports that it was not sent',
            'An error instead of the timer',
            'The page switches to a stopwatch in `localStorage`',
          ],
          answer: 1,
          explanation:
            'The reading is computed from the moment of the start, so it needs no message to advance. One press is kept and sent again when the stream opens or every three seconds while stuck. A finish does not wait: `deliver` is called with `waits` false for it, and the page says the finish was not sent.',
        },
      ],
    },
    pitfalls: [
      'An event stream that says nothing gets closed: the route’s comment says "Proxies and browsers drop a stream that says nothing for long", so it sends `: ping` every 25 seconds.',
      'An answer to a `POST` can arrive after the event that follows it on the stream. `answered` ignores a snapshot older than the one the page holds, or a late answer would take the page back.',
      'The stream coming back is not the only sign that a press can be sent again: one request may fail while the stream stays up. The hook also retries every three seconds while a press is stuck (story `SharedStopwatchSendsALostPressAgain`).',
      'A finish must not be re-sent by itself. It is told to have failed instead, and the page says so (story `SharedStopwatchFinishThatDidNotArrive`).',
      'Finish writes to two stores. The time is logged in the plan before the stopwatch is cleared: "a failed save must not lose the run". The reverse order could clear a run that was never logged.',
      'A device’s clock may be off either way, so the service never trusts `at` as it comes: it keeps the press between the last start and its own present.',
      'A start of something that is not an open session is refused, because it "leaves a stopwatch that no finish can log".',
      '`curl` buffers its output: use `-N` to see the events as they are sent.',
    ],
    tradeoffs: [
      'A press now needs the server. The timer stays readable without it, and one press waits, but nothing can be finished offline.',
      'The feed lives in the memory of one process, and `focus.json` assumes the web server is its only writer. A host of several instances needs a shared channel behind `FocusFeed` and another store behind `FocusStore`.',
      'Each open screen holds a connection, and while anyone watches the service reads the plan’s revision every three seconds to notice the MCP server or `pnpm run plan`.',
      'A whole snapshot on every change is more bytes than a diff. In exchange a screen holds no rule, and a dropped or unreadable frame costs nothing.',
      'The loser of a conflict has to press again. The page says the stopwatch was changed elsewhere instead of guessing what the press should now mean.',
      'On a read-only host and for a reader nothing is shared: the page falls back to the browser’s stopwatch, so two code paths stay behind one hook.',
    ],
    links: [
      {
        label: 'Using server-sent events (MDN)',
        href: 'https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events',
      },
      { label: 'EventSource (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/API/EventSource' },
      { label: 'ReadableStream (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream' },
      {
        label: 'Server-sent events (HTML Standard)',
        href: 'https://html.spec.whatwg.org/multipage/server-sent-events.html',
      },
      { label: '409 Conflict (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/409' },
      {
        label: 'Extracting state logic into a reducer (React)',
        href: 'https://react.dev/learn/extracting-state-logic-into-a-reducer',
      },
      {
        label: 'TanStack Start: server routes',
        href: 'https://tanstack.com/start/latest/docs/framework/react/guide/server-routes',
      },
    ],
    next: 'Chapter 29 (`protocol-in-swift`) decodes the same protocol in Swift for a Mac app, and replays the fixtures of this chapter so that the two sides cannot drift.',
  },
  {
    id: 'protocol-in-swift',
    summary:
      'The stopwatch protocol gets a second description, in Swift: `FocusKit`, a Swift package of `Codable` types under `apps/apple`. Its tests decode the JSON fixtures that lie beside the TypeScript protocol, from the same files, so a change made on one side only fails a test on one side or the other. A `project.json` lets Nx run the Swift tests while pnpm and the layer check do not see the folder.',
    diagrams: ['one-protocol-two-clients'],
    whereWeAre:
      'The Focus stopwatch lives on the server (chapter 28). A screen reads a snapshot from `GET /api/focus`, sends a press to `POST /api/focus` and hears of changes on `GET /api/focus/events`. The types, the parser, a JSON Schema and fixture files are in `packages/plan-domain/src/focus`, and the Focus page imports the types and the parser from there.',
    problem:
      'The second screen is a Mac app in Swift, and Swift cannot import a TypeScript type. Every shape of the protocol has to be written again by hand, and the design rules out the planning rules being written a second time. Two hand-written descriptions drift unless one set of facts is run against both, and the Swift code must sit in a pnpm workspace whose tools, lockfile and CI know nothing of Swift.',
    outcomes: [
      'read a Swift `struct` or `enum` of the protocol and name its TypeScript counterpart',
      'say what `Codable` derives for you and when the decoding has to be written by hand',
      'make a decoder accept a server older than the client, and an encoder write the `null` a parser expects',
      'hold two implementations in two languages to one set of fixture files',
      'read a `Package.swift` as you read a `package.json`, and run its tests with `swift test`',
      'add a project to an Nx workspace that pnpm, the layer check and CI leave alone',
    ],
    concepts: [
      {
        term: 'Codable',
        explanation:
          'Two Swift protocols, `Decodable` and `Encodable`, that say a type can be read from and written to a format such as JSON. For a type whose parts are all codable the compiler writes both conversions from the property names, so the type is its own parser. Compare a TypeScript interface plus the hand-written `parseFocusSnapshot` that must be kept in step with it. When the JSON does not match what the compiler would derive, you write `init(from:)` or `encode(to:)` yourself.',
        link: {
          label: 'Apple: Encoding and decoding custom types',
          href: 'https://developer.apple.com/documentation/foundation/archives_and_serialization/encoding_and_decoding_custom_types',
        },
      },
      {
        term: 'Enum with raw values, enum with payloads',
        explanation:
          "`enum GlassMode: String` is a string union: each case has a string, by default its own name, and decoding any other string throws. An enum case may also carry values, `case start(uid: String)`, which is a member of a discriminated union; a `switch` over an enum must cover every case. The compiler's own JSON for an enum with payloads is not the flat object the protocol uses, so that coding is written by hand.",
        link: {
          label: 'The Swift Programming Language: Enumerations',
          href: 'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/enumerations/',
        },
      },
      {
        term: 'Optional',
        explanation:
          '`String?` is `string | null`: a value or `nil`, which the compiler makes you check before use. In derived coding a missing key and `null` both decode to `nil`, and `nil` is encoded by leaving the key out. A property with a default value is not optional to the derived decoder: the key must still be there.',
      },
      {
        term: 'Sendable and @MainActor',
        explanation:
          'Swift code runs on several threads, and in language mode 6 the compiler checks for data races. A value may pass from one thread to another only if its type is `Sendable`; a struct of plain values is. `@MainActor` on a class confines everything in it to the main thread, the one that draws. JavaScript gives you that confinement without asking, since your code runs on one thread; the nearest thing to `Sendable` is a value that can be posted to a Worker.',
        link: {
          label: 'Apple: Sendable',
          href: 'https://developer.apple.com/documentation/swift/sendable',
        },
      },
      {
        term: 'Swift package',
        explanation:
          'A folder with a `Package.swift` manifest, `Sources/` and `Tests/`: what a workspace package is in pnpm. The manifest is Swift code. `products` are what others may link, like `exports`; a target named `FocusKit` is the folder `Sources/FocusKit` by convention. Dependencies would be listed in the manifest; this package has none, so nothing is fetched. `swift test` builds the package and runs its tests.',
        link: {
          label: 'Swift.org: Swift Package Manager',
          href: 'https://www.swift.org/documentation/package-manager/',
        },
      },
      {
        term: 'Swift Testing',
        explanation:
          "The test library that comes with the Swift tools. `@Suite struct` is `describe`, `@Test func` is `test`, `#expect(a == b)` is `expect(a).toBe(b)`. A test marked `throws` fails when a `try` in it throws. `@testable import FocusKit` lets a test use the package's declarations that are not `public`.",
        link: {
          label: 'Apple: Swift Testing',
          href: 'https://developer.apple.com/documentation/testing',
        },
      },
    ],
    decisions: [
      {
        question: 'What keeps a hand-written Swift copy of the protocol equal to the TypeScript one?',
        options: [
          {
            name: 'Shared fixture files, read where they lie',
            pros: [
              'One set of JSON files is checked by both test suites, so a drift fails on one side or the other',
              'No generator and no generated code to review',
              'The Swift types are free to be idiomatic: `.take(uid:)` for a start with `pull`',
            ],
            cons: [
              'Only the examples are held: a field without a fixture is not',
              'The Swift tests need the whole repository on disk, not the package alone',
            ],
          },
          {
            name: 'Generate the Swift types from the JSON Schema',
            pros: ['The types cannot be forgotten', 'Every field is covered, not only those in a fixture'],
            cons: [
              'A code generator becomes part of the build',
              'A generated enum with payloads rarely reads like hand-written Swift',
            ],
          },
          {
            name: 'Copy the fixtures into the Swift package',
            pros: ['The package tests alone, anywhere'],
            cons: ['A copy is a third thing that can drift'],
          },
        ],
        chosen: 'Shared fixture files, read where they lie',
        why: 'The design document settles it with the protocol itself: beside the types "sit fixture files, plain JSON: snapshots, commands, and transitions", and "the Swift tests decode the same files and replay the transitions, so a drift fails on one side or the other". The rule spec keeps it as MAC-shared-fixtures, with the reason "the protocol changes on both sides in one change". Generating from the schema and copying the files are ours, added for contrast; the repository does not discuss them.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: '"The protocol is described once", the paragraph on fixture files',
          },
          { kind: 'file', ref: 'docs/specs/desktop-app.md', note: 'the rule MAC-shared-fixtures and its "Why"' },
          {
            kind: 'file',
            ref: 'apps/apple/FocusKit/Tests/FocusKitTests/Fixtures.swift',
            note: 'the comment on `Fixtures`',
          },
          {
            kind: 'commit',
            ref: 'a89f0a8',
            note: '"FocusKit decodes the focus protocol from plan-domain\'s own fixtures"',
          },
        ],
      },
      {
        question: 'Where do the Swift sources live?',
        options: [
          {
            name: '`apps/apple` in this repository',
            pros: [
              'A change to the protocol and to its Swift client is one commit',
              'The fixtures are a relative path away',
            ],
            cons: ['A JavaScript workspace has to make room for a project its tools cannot build'],
          },
          {
            name: 'A repository of its own',
            pros: ['Only Swift tooling in it', 'Its own CI on a Mac'],
            cons: ['The fixtures have to be copied or fetched', 'A protocol change is two changes that can land apart'],
          },
        ],
        chosen: '`apps/apple` in this repository',
        why: 'The design document names both and the reason: "Chosen: `apps/apple`, so a change to the protocol and to its Swift client is one change". It marks the call as one made for the owner. The pros and cons of the other option are ours.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: '"Where the sources live"',
          },
          {
            kind: 'file',
            ref: 'docs/architecture.md',
            note: '"A screen for the stopwatch": the two folders change together',
          },
        ],
      },
      {
        question: 'How does a pnpm and Nx workspace hold a project it cannot build on Linux?',
        options: [
          {
            name: 'A `project.json` and no `package.json`',
            pros: [
              'Nx can run it by name',
              'pnpm, the lockfile and `scripts/check-graph.ts` do not see it',
              'Targets named `swift-test` and `xcode-build` are not matched by `-t test` or `-t build`',
            ],
            cons: [
              'Nothing runs the Swift tests unless somebody asks',
              'The `type:app` tag in `project.json` is read by no check',
            ],
          },
          {
            name: 'A `package.json` with scripts',
            pros: ['Looks like every other project'],
            cons: [
              'The layer check would demand a tag and count it as a project',
              'A `test` or `build` script would be run on a Linux CI that has no Swift',
            ],
          },
          {
            name: 'Outside Nx: a README with commands',
            pros: ['Nothing to configure'],
            cons: ['No project name to run or to list', 'The commands live in prose only'],
          },
        ],
        chosen: 'A `project.json` and no `package.json`',
        why: 'The design document says what the single file buys: "A folder with only `project.json` is invisible to `scripts/check-graph.ts` and to pnpm, so the layer check and the lockfile are unaffected", and it notes that CI "cannot build Swift". The architecture document repeats it, and the README adds "These targets are not part of `pnpm run build` or `pnpm run test`: CI runs on Linux." That the target names are what keeps them out of `run-many` and `affected` is our reading of `package.json`; the design leaves the names to the builder.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: '"Project 2: the Mac app", Layout; and "Constraints"',
          },
          { kind: 'file', ref: 'docs/architecture.md', note: '"it has a `project.json` and no `package.json`"' },
          { kind: 'file', ref: 'apps/apple/README.md', note: '"Build and run"' },
          { kind: 'commit', ref: 'a89f0a8', note: '"outside pnpm run build and CI"' },
        ],
      },
      {
        question: 'How strict is the Swift decoder about a snapshot?',
        options: [
          {
            name: 'Hand-written decoding with defaults for the newer fields',
            pros: [
              'An app newer than its planner still shows the queue',
              'The rest of the code sees `today` as a plain array, not an optional',
            ],
            cons: [
              'Every property is listed twice, once declared and once decoded',
              'A property added later and forgotten in `init(from:)` is a compile error at best and a silent default at worst',
            ],
          },
          {
            name: 'Derived decoding, every key required',
            pros: ['No decoding code at all', 'Exactly as strict as `parseFocusSnapshot`'],
            cons: ['An app updated before its planner reads nothing'],
          },
          {
            name: 'Derived decoding, the newer fields optional',
            pros: ['No decoding code'],
            cons: ["Every reader of `today` and of a row's `state` has to handle `nil`"],
          },
        ],
        chosen: 'Hand-written decoding with defaults for the newer fields',
        why: 'The code says whom the defaults are for: `today` is "empty from a planner older than the app", and a row without `state` is read as open because "A planner older than the app does not say what a row is: its rows were all open sessions." The commit that added the day says the same. Why defaults were preferred to optionals is not written down; read the comparison of the options as our reconstruction.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusSnapshot.swift',
            note: 'the comments on `today` and `progress`',
          },
          {
            kind: 'file',
            ref: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusSession.swift',
            note: 'the comment above `init(from:)`',
          },
          { kind: 'commit', ref: 'ea786e9', note: '"A planner older than the app does not send the day"' },
        ],
      },
      {
        question: 'How much of the reducer may exist in Swift?',
        options: [
          {
            name: 'Start and pause only, held by the transition fixtures',
            pros: [
              'The two commonest presses show at once',
              'The copy is a few lines of arithmetic with a test over shared data',
            ],
            cons: ['A rule exists twice, however small', 'Every other press shows only when the server answers'],
          },
          {
            name: 'No reducer: every press waits for the server',
            pros: ['Nothing is written twice'],
            cons: ['A press on a slow connection looks ignored'],
          },
          {
            name: 'The whole reducer in Swift',
            pros: ['Every press shows at once'],
            cons: ['The rhythm, breaks and finish rules written a second time, which the design names as an anti-goal'],
          },
        ],
        chosen: 'Start and pause only, held by the transition fixtures',
        why: 'The design document: "A press shows at once for start and pause only: that much of the reducer, a few lines of arithmetic on the record, is written in Swift and held to the TypeScript one by the transition fixtures. Every other press waits for the server\'s answer." Its anti-goals list "Session or finish rules written a second time in Swift." The rule MAC-no-plan-rules pins it to `replaysStartAndPauseTransitions`.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md',
            note: '"What it shows" and the anti-goals',
          },
          { kind: 'file', ref: 'docs/specs/desktop-app.md', note: 'the rule MAC-no-plan-rules' },
          {
            kind: 'file',
            ref: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/Elapsed.swift',
            note: 'the comment on `reduce`',
          },
        ],
      },
    ],
    steps: [
      {
        title: 'Declare a Swift package',
        detail:
          '`FocusKit` gets a manifest: a library product, one target and one test target, three Apple platforms and language mode 6. There is no `dependencies` list, so there is nothing to fetch and no lockfile. The folders follow the convention, `Sources/FocusKit` and `Tests/FocusKitTests`, and the README lists what each folder inside holds.',
        files: [
          { path: 'apps/apple/FocusKit/Package.swift', lines: [1, 13], note: 'the whole manifest' },
          { path: 'apps/apple/README.md', lines: [7, 21], note: 'the layout of `apps/apple`, folder by folder' },
        ],
        commit: 'a89f0a8',
      },
      {
        title: 'Write the plain types: an enum for a string union, a struct for an object',
        detail:
          'Each type of the protocol gets a file in `Protocol/`. A union of strings becomes an enum with `String` raw values; an object becomes a struct whose property names are the JSON keys. All of them conform to `Codable` and `Sendable`, and most to `Equatable` so a test can compare them. A `public` struct needs its initialiser written out to be built from outside the package, which is why `FocusRhythm` has one.',
        files: [
          {
            path: 'packages/plan-domain/src/focus/blocks.ts',
            lines: [3, 6],
            note: '`GlassMode` and its guard in TypeScript',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/GlassMode.swift',
            lines: [1, 3],
            note: 'the same four words as an enum',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusRhythm.swift',
            lines: [2, 12],
            note: 'a struct with a public initialiser',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusBlock.swift',
            lines: [2, 12],
            note: '`until: Double?` for `number | null`',
          },
        ],
        commit: 'a89f0a8',
      },
      {
        title: 'Decode the snapshot, and forgive an older planner',
        detail:
          "The snapshot starts as a struct the compiler can decode alone. When later fields arrive (`today`, a row's `state` and `allDay`, `progress`), the decoding is written by hand in an extension: required keys with `decode`, the newer ones with `decodeIfPresent` and a default. The first commit had only the struct; the lenient decoding came with the features that needed the fields.",
        files: [
          {
            path: 'packages/plan-domain/src/focus/snapshot.ts',
            lines: [57, 76],
            note: 'the TypeScript `FocusSnapshot`',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusSnapshot.swift',
            lines: [1, 33],
            note: 'the struct and its `init(from:)`',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusSession.swift',
            lines: [36, 52],
            note: 'a row without `state` is an open session',
          },
          {
            path: 'packages/plan-domain/src/focus/parse.ts',
            lines: [155, 178],
            note: '`parseFocusSnapshot`, which requires `today`',
          },
        ],
        commit: 'ea786e9',
      },
      {
        title: 'Code the command by hand, in both directions',
        detail:
          "A press is an enum with payloads, `FocusPress`; a command is a press with `revision` and `at`. The JSON is one flat object told apart by `type`, so `FocusCommand` has its own `CodingKeys`, a decoding `switch` and an encoding `switch`. `FinishAs`, a string or an object in JSON, tries one and then the other. The types of the state with a nullable field write `encode` so that `nil` goes out as `null`, which the server's parser requires.",
        files: [
          { path: 'packages/plan-domain/src/focus/commands.ts', lines: [13, 24], note: 'the TypeScript union' },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusPress.swift',
            lines: [2, 12],
            note: 'the cases of a press',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusCommand.swift',
            lines: [14, 38],
            note: '`CodingKeys` and the decoding `switch`',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusCommand.swift',
            lines: [40, 66],
            note: 'the encoding `switch`',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FinishAs.swift',
            lines: [8, 18],
            note: 'a word, or an object with `recalled`',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusWatch.swift',
            lines: [17, 24],
            note: '`startedAt` written even when `nil`',
          },
          {
            path: 'packages/plan-domain/src/focus/parse.ts',
            lines: [14, 23],
            note: '`isMoment` and `watchOf`: `null` passes, a missing key does not',
          },
        ],
        commit: 'a89f0a8',
      },
      {
        title: 'Read the fixtures where they lie, and test both directions',
        detail:
          "`Fixtures` finds the TypeScript package's fixture folder from the path of its own source file, six components up to the repository root. One test decodes every snapshot fixture and checks telling fields. Another decodes every command, encodes it again and compares the result with the original as a dictionary. A third looks for the written `null`s. The Vitest suite checks the same files against the parser and the schema.",
        files: [
          {
            path: 'apps/apple/FocusKit/Tests/FocusKitTests/Fixtures.swift',
            lines: [1, 23],
            note: 'the folder, and `decode` over it',
          },
          {
            path: 'apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift',
            lines: [7, 35],
            note: '`decodesEverySnapshot`',
          },
          {
            path: 'apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift',
            lines: [37, 47],
            note: '`commandsRoundTrip`',
          },
          {
            path: 'apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift',
            lines: [49, 54],
            note: '`nullsAreWritten`',
          },
          {
            path: 'packages/plan-domain/src/focus/protocol.test.ts',
            lines: [247, 254],
            note: 'the same commands against the schema and the parser',
          },
        ],
        commands: ['pnpm exec nx run @lc/apple:swift-test'],
        commit: 'a89f0a8',
      },
      {
        title: 'Tie the two copied rules to the transitions',
        detail:
          '`elapsedAt` and the start and pause cases of the reducer are the only rules the app computes. `reduce` answers the next state for those two presses and `nil` for the rest. The test replays `transitions.json`: the same state after as the fixture for a start or a pause, `nil` otherwise, and at least five replayed so the test cannot pass on an empty file. The Vitest suite runs the same file through `reduceFocus`.',
        files: [
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/Elapsed.swift',
            lines: [1, 37],
            note: '`elapsedAt` and `reduce`',
          },
          {
            path: 'apps/apple/FocusKit/Tests/FocusKitTests/ElapsedTests.swift',
            lines: [6, 19],
            note: '`replaysStartAndPauseTransitions`',
          },
          {
            path: 'apps/apple/FocusKit/Tests/FocusKitTests/Transition.swift',
            lines: [3, 9],
            note: 'one line of `transitions.json` as a `Decodable`',
          },
          { path: 'packages/plan-domain/src/focus/protocol.test.ts', lines: [281, 290], note: 'the TypeScript replay' },
        ],
        commit: 'a89f0a8',
      },
      {
        title: 'Give Nx a project that pnpm does not see',
        detail:
          "`apps/apple/project.json` names the project `@lc/apple` and gives it two `nx:run-commands` targets. With no `package.json`, pnpm does not treat the folder as a workspace package and `scripts/check-graph.ts` skips it. The target names differ from `test` and `build`, so neither `pnpm run test`, `pnpm run build` nor the `affected` run of CI reaches them. Swift's build folders go into `.gitignore`.",
        files: [
          { path: 'apps/apple/project.json', lines: [1, 19], note: 'the name and the two targets' },
          {
            path: 'scripts/check-graph.ts',
            lines: [37, 43],
            note: 'a folder without `package.json` is no project to the layer check',
          },
          {
            path: 'package.json',
            lines: [8, 13],
            note: '`build` runs every `build` target; `test` names its projects',
          },
          { path: 'package.json', lines: [28, 28], note: '`affected`, which CI runs' },
          { path: '.gitignore', lines: [26, 30], note: 'Swift and Xcode build products' },
          { path: 'docs/architecture.md', lines: [251, 253], note: 'the arrangement in one sentence' },
        ],
        commit: 'a89f0a8',
      },
      {
        title: 'Write the agreement down as rules that name their tests',
        detail:
          'The README\'s prose rules move into a rule spec: each rule has an id, a status and a pin to the test that holds it, by file and function name. The README keeps the four rules that shape the code and cites their ids. A pinned test\'s name is now part of the contract: the commit before renamed a test whose name said less than it checked, because "a rule pinned to it read one way and the test another".',
        files: [
          {
            path: 'docs/specs/desktop-app.md',
            lines: [27, 35],
            note: 'MAC-no-plan-rules and MAC-shared-fixtures, with their pins',
          },
          { path: 'apps/apple/README.md', lines: [37, 46], note: 'the rules, now by id' },
          {
            path: 'apps/apple/FocusKit/Tests/FocusKitTests/TimeTextTests.swift',
            lines: [20, 20],
            note: 'the renamed test',
          },
        ],
        commit: 'd4e2d19',
      },
    ],
    checkpoint: {
      commands: [
        'pnpm exec nx run @lc/apple:swift-test',
        'pnpm exec nx run @lc/plan-domain:test',
        'node scripts/check-graph.ts',
      ],
      expect: [
        'on a Mac with Xcode 27, `swift test` builds `FocusKit` and runs its Swift Testing suites without a failure; among them `ProtocolTests` with `decodesEverySnapshot`, `commandsRoundTrip`, `nullsAreWritten` and `replyDecodes`, and `ElapsedTests` with `replaysStartAndPauseTransitions`',
        'Vitest runs the domain\'s test files without a failure; in `protocol.test.ts`, "every fixture fits the schema and parses to itself" and "every fixture gives its state after" read the files the Swift tests read',
        'one line, `Dependency graph ok: … projects, … workspace dependencies.`: the layer check passes and `@lc/apple` is not among the projects it counted',
      ],
      quiz: [
        {
          question:
            'The server adds a command type to `FocusCommand`, its parser, the schema and `commands.json`, and nobody touches Swift. What happens?',
          options: [
            'Nothing: `Codable` ignores what it does not know',
            '`commandsRoundTrip` fails: the decoding `switch` throws on the unknown `type`, and the expected count of 11 is wrong',
            '`pnpm run test` fails in CI',
          ],
          answer: 1,
          explanation:
            'The fixture file is shared, so the Swift test meets the new command the next time it runs. It runs only when somebody runs `swift-test` on a Mac: `pnpm run test` and CI do not include it.',
        },
        {
          question: 'Why does `FocusWatch` write its own `encode(to:)` when the compiler could derive one?',
          options: [
            "The derived encoder leaves out a `nil` optional, and the server's parser requires the key `startedAt` to be present, holding `null`",
            'Derived encoders are slower',
            '`Double` cannot be encoded to JSON without help',
          ],
          answer: 0,
          explanation:
            'The comment in the file says it: "The server\'s parser wants the key present." `nullsAreWritten` checks the encoded text for `"watch":null` and `"sitting":null`.',
        },
        {
          question:
            'Why is `apps/apple` invisible to `pnpm install` and to the layer check, yet runnable as `@lc/apple`?',
          options: [
            'It is listed in `.gitignore`',
            'It has a `project.json`, which Nx reads, and no `package.json`, which is the only file pnpm and `scripts/check-graph.ts` look for',
            'Nx has a plugin for Swift that hides it',
          ],
          answer: 1,
          explanation:
            'Nx takes a project from either file. `readProject` in the layer check answers `null` when `package.json` cannot be read, and pnpm has no package to install there.',
        },
      ],
    },
    pitfalls: [
      "A derived encoder leaves a `nil` optional out of the JSON. The server's parser treats a missing `startedAt`, `watch` or `sitting` as unreadable, so those types encode by hand and a test looks for the `null`s.",
      'A default value on a property does not make its key optional to the derived decoder. `var today: [FocusSession] = []` alone still throws on a snapshot without `today`; the hand-written `init(from:)` with `decodeIfPresent` is what forgives it.',
      'An enum with raw values is closed: a mode or a row state this build has never heard of makes the whole snapshot undecodable. `FocusClient` reports that as `unreadable`, "a newer server, or something else at that address", and not as an unreachable server.',
      'A derived decoder skips keys it does not know. A field the server adds is ignored by an older app without a word, and by the Swift tests too unless a fixture and an assertion name it.',
      'A rule spec pins a test by its function name. Commit 2018ac5 renamed a test that checked the ring and the hourglass while its name mentioned only the ring: "a rule pinned to it read one way and the test another".',
      '`Fixtures.folder` counts six path components up from its own source file. Moving the test file, the package or the fixture folder breaks every protocol test at once, with a file-not-found and not a decoding error.',
      'Naming a target of `apps/apple` `test` or `build` would hand it to `nx run-many -t build` and to the `affected` run of CI, on a Linux runner without Swift.',
      'A README that restates the rules drifts: the commit that moved them into the spec found that the README "listed two faces of four".',
    ],
    tradeoffs: [
      'The protocol is written by hand twice. The fixtures hold the two together only as far as the examples go, where generated types would cover every field.',
      'The Swift tests run on a Mac, by hand. The design accepts it: "The Swift code is built locally only; a macOS CI job is added when there are Swift tests worth the minutes."',
      'The Swift decoder is more lenient than the TypeScript parser, so the two clients do not refuse exactly the same snapshots. That is deliberate for an installed app, and it means "decodes in Swift" does not imply "passes `parseFocusSnapshot`".',
      'The tests reach outside their package for the fixtures. `FocusKit` cannot be tested as a package on its own, away from this repository.',
      'No third-party packages keeps the build to Xcode alone, at the price of writing by hand what a library would give, such as the reading of the event stream.',
      'Start and pause exist in two languages so that a press shows at once; every other press shows only after the server answers.',
    ],
    links: [
      {
        label: 'Apple: Encoding and decoding custom types',
        href: 'https://developer.apple.com/documentation/foundation/archives_and_serialization/encoding_and_decoding_custom_types',
      },
      { label: 'Apple: Codable', href: 'https://developer.apple.com/documentation/swift/codable' },
      { label: 'Apple: JSONDecoder', href: 'https://developer.apple.com/documentation/foundation/jsondecoder' },
      {
        label: 'The Swift Programming Language: Enumerations',
        href: 'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/enumerations/',
      },
      {
        label: 'The Swift Programming Language: Concurrency',
        href: 'https://docs.swift.org/swift-book/documentation/the-swift-programming-language/concurrency/',
      },
      { label: 'Apple: Sendable', href: 'https://developer.apple.com/documentation/swift/sendable' },
      { label: 'Apple: MainActor', href: 'https://developer.apple.com/documentation/swift/mainactor' },
      { label: 'Swift.org: Swift Package Manager', href: 'https://www.swift.org/documentation/package-manager/' },
      { label: 'Apple: PackageDescription', href: 'https://developer.apple.com/documentation/packagedescription' },
      { label: 'Apple: Swift Testing', href: 'https://developer.apple.com/documentation/testing' },
      { label: 'Nx: project configuration', href: 'https://nx.dev/reference/project-configuration' },
    ],
    next: "Chapter 30 (`mac-app`) builds the menu-bar app on `FocusKit`: a client over `URLSession`, a model that keeps time against the server's clock, and the floating timer.",
  },
  {
    id: 'mac-app',
    summary:
      'The shared stopwatch gets a second screen: a Mac menu-bar app in SwiftUI with no third-party package. It has a menu with two views, Today and Plan, a floating timer with four faces, a Settings window, a global hot key, notifications that can be answered, three languages, and a debug mode in which it draws its own views to files. It holds no planning rule: it draws the snapshot and sends presses.',
    diagrams: ['mac-app-follows-the-server'],
    whereWeAre:
      'The Focus stopwatch lives on the server and speaks one protocol: a snapshot, commands and an event stream (chapter 28). The Swift package `FocusKit` decodes that protocol from the same fixtures as the planner, and its `FocusModel` reads a snapshot against the server’s clock and sends presses through a transport (chapter 29). Nothing draws it yet: there is no app, no window and no menu-bar item.',
    problem:
      'A stopwatch is used while working in another app, so a browser tab is the wrong place for it. A Mac app can sit in the menu bar, float a small timer above every window, hear a key from any app and send a notification. Each of those needs something SwiftUI alone does not give, and each is a temptation to copy a rule of the planner into Swift. The app has to do all of it and still decide nothing.',
    outcomes: [
      'read a SwiftUI view as a component and an `@Observable` class as a store',
      'start long-running work from an app model with `Task` and `for await`, and say how that differs from an `EventSource`',
      'keep an AppKit object, such as a menu-bar item or a panel, in step with observable state through `withObservationTracking`',
      'say which settings belong in `UserDefaults` on one Mac and which belong on the server',
      'register a global hot key and an actionable notification without asking for a permission the app does not need',
      'add a string in three languages to a String Catalog',
      'make pictures of an app from inside the app',
    ],
    concepts: [
      {
        term: 'A view is a struct',
        explanation:
          'A SwiftUI view is a `struct` with a `body` property: the function component of SwiftUI. It is created again on every render and holds nothing but its inputs, so a stored `let` is a prop and `@State` is `useState`. `$value` passes a two-way binding, what `value` plus `onChange` are in React.',
        link: { label: 'SwiftUI: View', href: 'https://developer.apple.com/documentation/swiftui/view' },
      },
      {
        term: '@Observable',
        explanation:
          'The macro of the Observation framework that turns a class into a store. SwiftUI records which properties a `body` read and runs it again when one of them changes, so there are no selectors to write. `@ObservationIgnored` takes a property out, and `withObservationTracking` is the plain `subscribe` for code that is not a view: it calls back once, so the code subscribes again each time.',
        link: { label: 'Observation', href: 'https://developer.apple.com/documentation/observation' },
      },
      {
        term: 'Task and for await',
        explanation:
          'A `Task` is a promise that is already running and can be cancelled. An `AsyncSequence` is an async iterator, read with `for await`, or `for try await` when it can throw. The event stream of the server is one: where a browser has an `EventSource` with `onmessage` and `onerror`, Swift has a loop that ends or throws when the connection drops, inside a `while` that opens it again.',
        link: { label: 'Swift: AsyncSequence', href: 'https://developer.apple.com/documentation/swift/asyncsequence' },
      },
      {
        term: 'Scenes, MenuBarExtra and AppKit',
        explanation:
          'A SwiftUI app is a list of scenes: `WindowGroup`, `Settings`, and `MenuBarExtra` for an item in the menu bar. Under SwiftUI lies AppKit, the older framework, with `NSStatusItem` for the same item and `NSPanel` for a floating window. `NSHostingController` puts a SwiftUI view inside an AppKit window or popover, so leaving a scene behind does not mean leaving SwiftUI.',
        link: {
          label: 'SwiftUI: MenuBarExtra',
          href: 'https://developer.apple.com/documentation/swiftui/menubarextra',
        },
      },
      {
        term: 'UserDefaults',
        explanation:
          'The key-value store every Mac app has, kept between launches: the counterpart of `localStorage`. `register(defaults:)` names the values a key has before anything was stored. A launch argument overrides a key for that launch: `-snapshots <folder>` is read with `UserDefaults.standard.string(forKey: "snapshots")`, which is how the snapshot mode is switched on.',
        link: {
          label: 'Foundation: UserDefaults',
          href: 'https://developer.apple.com/documentation/foundation/userdefaults',
        },
      },
      {
        term: 'String Catalog',
        explanation:
          'One file, `Localizable.xcstrings`, with every string of the app in every language: JSON underneath, edited as a table in Xcode. The key is the text written in the code, so `Text("Today")` needs no key of its own, and an interpolated value becomes a placeholder such as `%lld`. It is the counterpart of the planner’s three message files, with the key and one translation merged.',
        link: {
          label: 'Xcode: localizing and varying text with a string catalog',
          href: 'https://developer.apple.com/documentation/xcode/localizing-and-varying-text-with-a-string-catalog',
        },
      },
    ],
    decisions: [
      {
        question: 'What draws the item in the menu bar?',
        options: [
          {
            name: 'An AppKit NSStatusItem with the SwiftUI menu in an NSPopover',
            pros: [
              'A click opens the plan and a right click a short menu',
              'A tooltip says which session is timed',
              'The menu is still a SwiftUI view',
            ],
            cons: [
              'A controller to write and keep in step by hand',
              'The Settings scene can no longer be opened the SwiftUI way',
            ],
          },
          {
            name: 'SwiftUI’s MenuBarExtra scene',
            pros: ['A few lines in the `App`: the first commit of the app did this', 'Redrawn by SwiftUI itself'],
            cons: ['One kind of click', 'No tooltip'],
          },
        ],
        chosen: 'An AppKit NSStatusItem with the SwiftUI menu in an NSPopover',
        why: 'The controller says it in its first comment: SwiftUI’s own scene for a menu-bar item takes a single kind of click and has no tooltip, and here a click opens the plan, a right click a short menu, and the pointer resting on the item is told what is timed. The commit that made the change, `87fbe3f`, says the same. The price is recorded too: `SettingsOpener` exists because SwiftUI opens its Settings scene only from a view inside a scene.',
        evidence: 'evidenced',
        sources: [
          { kind: 'file', ref: 'apps/apple/Mac/MenuBar/StatusItemController.swift', note: 'lines 5-6' },
          {
            kind: 'commit',
            ref: '87fbe3f',
            note: '"The item is AppKit\'s now: SwiftUI\'s scene for one takes a single kind of click and has no tooltip."',
          },
          { kind: 'file', ref: 'apps/apple/Mac/LearningCurveApp.swift', note: 'line 10: the scene that is left' },
          { kind: 'file', ref: 'apps/apple/Mac/Settings/SettingsOpener.swift', note: 'lines 12-13: what it cost' },
        ],
      },
      {
        question: 'What kind of window is the floating timer?',
        options: [
          {
            name: 'A borderless, non-activating NSPanel, with hover from an AppKit tracking area',
            pros: [
              'A click on it does not take the keyboard from the app being worked in',
              'It joins every desktop and may sit above a full-screen app',
              'Only the face is drawn: the panel is clear',
            ],
            cons: [
              'SwiftUI’s own hover does not work in it',
              'Its place, its level and its dragging are handled by hand',
            ],
          },
          {
            name: 'A SwiftUI window scene',
            pros: ['No AppKit code', 'Hover and focus work as usual'],
            cons: ['A click activates the app and takes the keyboard', 'A framed window with a title bar to hide'],
          },
        ],
        chosen: 'A borderless, non-activating NSPanel, with hover from an AppKit tracking area',
        why: '`FloatingPanel` records that SwiftUI has no scene for a panel that does not activate its app, joins every Space and may sit above a full-screen app. The commit that made the timer a bare ring records the consequence: hover comes from an AppKit tracking area, because the panel never becomes the active window, and `PanelHover` repeats it.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'file',
            ref: 'apps/apple/Mac/FloatingTimer/FloatingPanel.swift',
            note: 'lines 3-4 and 15-16: the panel has been one since the app’s first commit',
          },
          {
            kind: 'commit',
            ref: '271e0f7',
            note: '"Hover comes from an AppKit tracking area, because the panel never becomes the active window."',
          },
          { kind: 'file', ref: 'apps/apple/Mac/FloatingTimer/PanelHover.swift', note: 'lines 4-6' },
        ],
      },
      {
        question: 'How does the app hear a key while another app is in front?',
        options: [
          {
            name: 'A Carbon hot key (RegisterEventHotKey)',
            pros: ['Asks the person for no permission', 'Hears exactly one combination and nothing else'],
            cons: ['A C API from before AppKit', 'One fixed combination, ⌃⌥P'],
          },
          {
            name: 'A global monitor of every key pressed',
            pros: ['Stays within AppKit', 'Any combination can be recognised'],
            cons: ['The person must let the app watch the keyboard'],
          },
          {
            name: 'A third-party shortcut package',
            pros: ['A recorder for the person’s own combination'],
            cons: ['The app has no third-party packages'],
          },
        ],
        chosen: 'A Carbon hot key (RegisterEventHotKey)',
        why: 'The commit says it in one line: a Carbon hot key, which asks no permission; Settings can turn it off. The file adds what the alternative would cost, a monitor of every key pressed would need the person to let the app watch the keyboard, and why the key is not ⌃⌥Space: the system gives that to the next input source. The third option is ruled out by the README: no third-party packages.',
        evidence: 'evidenced',
        sources: [
          {
            kind: 'commit',
            ref: '0657b92',
            note: '"A Carbon hot key, which asks no permission; Settings can turn it off."',
          },
          { kind: 'file', ref: 'apps/apple/Mac/Shortcuts/GlobalHotKey.swift', note: 'lines 4-6' },
          { kind: 'file', ref: 'docs/specs/desktop-app.md', note: 'lines 80-82: MAC-hot-key' },
          { kind: 'file', ref: 'apps/apple/README.md', note: 'line 46: no third-party packages' },
        ],
      },
      {
        question: 'Where does a setting live: on this Mac or on the server?',
        options: [
          {
            name: 'What this Mac alone decides in UserDefaults; the rhythm and every rule on the server',
            pros: [
              'The face, the colour and the hot key differ per Mac without a server change',
              'The rhythm is the same on the Focus page and in the app',
              'The app cannot disagree with the planner about the plan',
            ],
            cons: [
              'The breaks section is empty until the planner is connected',
              'A change of rhythm waits for the server’s answer',
            ],
          },
          {
            name: 'Everything in UserDefaults',
            pros: ['Settings work without a connection'],
            cons: ['Two screens of one stopwatch could run two rhythms', 'A rule of the planner copied into Swift'],
          },
        ],
        chosen: 'What this Mac alone decides in UserDefaults; the rhythm and every rule on the server',
        why: '`AppSettings` opens with the border: what this Mac alone decides; the rhythm is not here, it is the server’s, the same on every screen. `RhythmSettingsView` follows from it: the value lives on the server, so the control sends a press instead of holding state of its own. The README and the spec state the rule above both, MAC-no-plan-rules: the app decides nothing about the plan.',
        evidence: 'evidenced',
        sources: [
          { kind: 'file', ref: 'apps/apple/Mac/Settings/AppSettings.swift', note: 'line 5' },
          { kind: 'file', ref: 'apps/apple/Mac/Settings/RhythmSettingsView.swift', note: 'lines 4 and 34' },
          { kind: 'file', ref: 'apps/apple/README.md', note: 'lines 3-5 and 41' },
          { kind: 'file', ref: 'docs/specs/desktop-app.md', note: 'lines 27-30: MAC-no-plan-rules' },
        ],
      },
      {
        question: 'How are pictures of the app made?',
        options: [
          {
            name: 'A debug mode in which the app draws its own views to files',
            pros: [
              'Needs no permission and no screen',
              'A view can be posed in a state that is hard to reach by hand',
              'The same run gives every face, both views of the menu and the menu-bar item',
            ],
            cons: [
              'Parameters such as `wearing` and `posed` exist in the views only for pictures',
              'A view drawn apart from its window is laid out by other rules than the window’s',
            ],
          },
          {
            name: 'Capture the screen from outside',
            pros: ['Shows the real windows as they stand'],
            cons: ['Needs the screen-recording permission', 'Each state must be reached by hand or by a script'],
          },
        ],
        chosen: 'A debug mode in which the app draws its own views to files',
        why: '`Snapshots.swift` gives the reason in its first comment: looking at another app’s window needs the screen-recording permission; an app may always draw its own. The README describes the mode under "Looking at the app without a screen". The limit is recorded in the same file: a list that gives way in the menu-bar window is empty on the screen and whole in the picture, so the mode also writes the three heights to compare.',
        evidence: 'evidenced',
        sources: [
          { kind: 'file', ref: 'apps/apple/Mac/Debug/Snapshots.swift', note: 'lines 6-7 and 81-82' },
          { kind: 'file', ref: 'apps/apple/README.md', note: 'lines 57-61' },
        ],
      },
    ],
    steps: [
      {
        title: 'One scene, a delegate and a model that starts the work',
        detail:
          'The app has a single scene, `Settings`, and an app delegate that calls `AppModel.shared.start()` once the app has launched. The model is an `@Observable` class: it holds the settings and a `FocusModel` for the address they name, follows the server in a task, and counts a `tick` every second for views that show a time. The menu-bar item is an AppKit `NSStatusItem` that redraws itself through `withObservationTracking` and shows the SwiftUI menu in a popover. This step is the state of these files at the pin; the commits that first wrote them are not among this chapter’s.',
        files: [
          {
            path: 'apps/apple/Mac/LearningCurveApp.swift',
            lines: [4, 15],
            note: 'the `App`: one scene, and the delegate adaptor',
          },
          {
            path: 'apps/apple/Mac/AppDelegate.swift',
            lines: [3, 12],
            note: 'launch calls `start`; a link calls `open`',
          },
          {
            path: 'apps/apple/Mac/AppModel.swift',
            lines: [6, 66],
            note: 'the store, its ignored properties, `start` and its three loops',
          },
          {
            path: 'apps/apple/Mac/AppModel.swift',
            lines: [138, 149],
            note: '`follow` runs the model; `beat` moves `tick` and announces a block’s end',
          },
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/FocusModel.swift',
            lines: [69, 99],
            note: '`run`: `for try await` over the event stream, opened again when it drops',
          },
          {
            path: 'apps/apple/Mac/MenuBar/StatusItemController.swift',
            lines: [26, 62],
            note: '`follow` subscribes again on every change; `togglePlan` hosts `MenuBarContent` in a popover',
          },
          {
            path: 'apps/apple/Mac/MenuBar/StatusLabel.swift',
            lines: [16, 33],
            note: 'what the item shows: the face, the time, a tooltip',
          },
        ],
      },
      {
        title: 'Float the timer in a panel that never takes the keyboard',
        detail:
          'The timer was a framed window that could not be dragged. The window was already a borderless, non-activating `NSPanel`; now it is clear, without the system shadow, and only the ring is drawn in it, in the colour of the session’s calendar. The whole body drags the window. Because the panel is never the active window, hover comes from an always-active tracking area, kept in an `@Observable` class the view reads.',
        files: [
          {
            path: 'apps/apple/Mac/FloatingTimer/FloatingPanel.swift',
            lines: [5, 24],
            note: 'the panel: non-activating, clear, on every Space',
          },
          {
            path: 'apps/apple/Mac/FloatingTimer/FloatingPanelController.swift',
            lines: [26, 52],
            note: 'when the timer is wanted, and the level that puts it above a full-screen app',
          },
          {
            path: 'apps/apple/Mac/FloatingTimer/PanelHover.swift',
            lines: [31, 40],
            note: 'the tracking area with `.activeAlways`',
          },
          {
            path: 'apps/apple/Mac/FloatingTimer/RingOrb.swift',
            lines: [10, 34],
            note: 'the ring’s body: marks and buttons come out when the scene is hovered or open',
          },
          {
            path: 'apps/apple/Mac/FloatingTimer/FloatingTimerView.swift',
            lines: [204, 231],
            note: '`actions`: the buttons of the moment, each a `FocusPress`',
          },
        ],
        commit: '271e0f7',
      },
      {
        title: 'Add a face: the hourglass',
        detail:
          'A face is a case of `FaceKind` in the package, a drawing there, a name for Settings and a body for the floating timer. Every body receives the same `TimerScene`, so the new file only says how an hourglass shows it: the time on a belt round the neck, which widens under the pointer to let the buttons out.',
        files: [
          { path: 'apps/apple/FocusKit/Sources/FocusKit/Faces/FaceKind.swift', lines: [1, 6], note: 'the four faces' },
          {
            path: 'apps/apple/Mac/FloatingTimer/HourglassBody.swift',
            lines: [13, 47],
            note: 'the glass, its tip under the pointer, and the belt',
          },
          {
            path: 'apps/apple/Mac/FloatingTimer/FloatingTimerView.swift',
            lines: [146, 154],
            note: 'one body per face',
          },
          {
            path: 'apps/apple/Mac/FloatingTimer/TimerScene.swift',
            lines: [4, 31],
            note: 'all a body draws at one moment',
          },
          {
            path: 'apps/apple/Mac/Design/FaceKind+Name.swift',
            lines: [4, 13],
            note: 'the name Settings shows, a key of the catalog',
          },
        ],
        commit: '6256706',
      },
      {
        title: 'List the whole day, not only what is open',
        detail:
          'The menu listed what was still to be timed. A session of the snapshot now carries a state, and a row draws each in its own way: done, skipped, an event of the day that is over, or open. Only an open row has buttons. A planner older than the app does not send the day, and its rows read as open sessions.',
        files: [
          {
            path: 'apps/apple/Mac/Sessions/SessionRow.swift',
            lines: [28, 35],
            note: '`past`: what is behind the person',
          },
          { path: 'apps/apple/Mac/Sessions/SessionRow.swift', lines: [118, 138], note: '`mark`: Done, Skipped or Now' },
          { path: 'apps/apple/Mac/Sessions/SessionList.swift', lines: [57, 75], note: 'the rows in groups' },
        ],
        commit: 'ea786e9',
      },
      {
        title: 'Start and pause with ⌃⌥P from any app',
        detail:
          'Register one Carbon hot key and install one handler. The key does what the floating timer’s first button would do now, `mainPress`, so no second idea of "the right press" exists. The setting is watched with `withObservationTracking`, and turning it off unregisters the key.',
        files: [
          {
            path: 'apps/apple/Mac/Shortcuts/GlobalHotKey.swift',
            lines: [4, 37],
            note: 'the reason for Carbon, `register` and `unregister`',
          },
          {
            path: 'apps/apple/Mac/AppModel.swift',
            lines: [91, 97],
            note: '`mainPress`: pause what runs, otherwise start',
          },
          {
            path: 'apps/apple/Mac/AppModel.swift',
            lines: [122, 136],
            note: '`followHotKey`: registered while the setting is on',
          },
          { path: 'apps/apple/Mac/Settings/SettingsView.swift', lines: [71, 74], note: 'the toggle' },
        ],
        commit: '0657b92',
      },
      {
        title: 'Answer a block’s end from its notification',
        detail:
          'Declare two notification categories with the buttons the floating timer would offer, and make the alerts object the delegate of the notification centre. A pressed button arrives as an identifier, becomes a `BlockAnswer`, and the app model turns it into a press. The actions carry no option, so a press is sent without bringing the app forward.',
        files: [
          {
            path: 'apps/apple/Mac/Alerts/BlockAlerts.swift',
            lines: [16, 24],
            note: '`listen`: the delegate and the two categories',
          },
          {
            path: 'apps/apple/Mac/Alerts/BlockAlerts.swift',
            lines: [49, 72],
            note: 'the actions, the answer, and showing a banner while the app is in front',
          },
          {
            path: 'apps/apple/Mac/Alerts/BlockAnswer.swift',
            lines: [3, 18],
            note: 'the four answers and their titles',
          },
          { path: 'apps/apple/Mac/AppModel.swift', lines: [113, 120], note: 'an answer becomes a press' },
        ],
        commit: '2899e0c',
      },
      {
        title: 'A view of today that ends in a choice',
        detail:
          'Give the menu a picker between Today and Plan, kept as a setting. Today shows the day’s rows under a strip with the date, the streak and the progress. Once nothing of the day is open it adds a card: what the day came to, two weeks as a chart, hints, and rest or a session of a later day. Starting such a session sends `.take`, and the planner moves it. The same commit adds the strings in three languages and two posed pictures to the snapshot mode.',
        files: [
          { path: 'apps/apple/Mac/Settings/MenuMode.swift', lines: [3, 15], note: 'the two views' },
          {
            path: 'apps/apple/Mac/MenuBar/MenuBarContent.swift',
            lines: [12, 48],
            note: 'the picker, and which child is drawn',
          },
          {
            path: 'apps/apple/Mac/Today/TodayView.swift',
            lines: [15, 40],
            note: 'the strip, the rows, the card of a done day',
          },
          { path: 'apps/apple/Mac/Today/DayStrip.swift', lines: [16, 59], note: 'the date, the streak, the progress' },
          {
            path: 'apps/apple/Mac/Today/DayDoneView.swift',
            lines: [59, 103],
            note: '`choice`: the offer, rest, or nothing left ahead',
          },
          {
            path: 'apps/apple/Mac/Sessions/SessionRow.swift',
            lines: [141, 154],
            note: 'the button sends `.take` for an offered session',
          },
          { path: 'apps/apple/Mac/Localizable.xcstrings', lines: [27, 48], note: 'one string in ru, en and es' },
          {
            path: 'apps/apple/Mac/Debug/Snapshots.swift',
            lines: [65, 70],
            note: 'the Today view drawn plain and posed as done',
          },
          {
            path: 'apps/apple/README.md',
            lines: [48, 61],
            note: 'Today and Plan, and looking at the app without a screen',
          },
        ],
        commit: '31a42c3',
      },
      {
        title: 'Show in Settings how the connection goes',
        detail:
          'The model keeps a record of its talk with the server, `ConnectionHealth`, filled where the stream opens and drops and where each request is answered. Settings shows it under the address: the status, the last update, the response time, the clock difference when it is large, the counts, the last failure and the latest twelve exchanges, with a button to ask the server now.',
        files: [
          {
            path: 'apps/apple/FocusKit/Sources/FocusKit/Stopwatch/ConnectionHealth.swift',
            lines: [3, 42],
            note: 'the record, and `record`, which keeps the latest twelve',
          },
          {
            path: 'apps/apple/Mac/Settings/ConnectionSection.swift',
            lines: [15, 60],
            note: 'the standing and the rows of figures',
          },
          {
            path: 'apps/apple/Mac/Settings/SettingsView.swift',
            lines: [14, 27],
            note: 'the address, then the connection',
          },
          { path: 'docs/specs/desktop-app.md', lines: [94, 99], note: 'MAC-health and the tests that hold it' },
        ],
        commit: '0b73bf6',
      },
    ],
    checkpoint: {
      commands: [
        'pnpm exec nx run @lc/apple:swift-test',
        'pnpm exec nx run @lc/apple:xcode-build',
        'pnpm run dev',
        'open apps/apple/DerivedData/Build/Products/Debug/LearningCurve.app',
      ],
      expect: [
        '`swift-test` runs the package’s tests (`swift test --package-path FocusKit`) and they pass',
        '`xcode-build` builds the Debug configuration into `apps/apple/DerivedData`; no package is fetched',
        'with the planner running, the app talks to `http://localhost:3000` until another address is set in its Settings',
        'the app has no Dock icon: it is an item in the menu bar, and a click on it opens the menu on Today or Plan',
        'a debug build launched with `-snapshots <folder>` writes `timer-*.png`, `menu-*.png`, `label.png` and `settings.png` there every two seconds',
      ],
      quiz: [
        {
          question: 'The rhythm picker in Settings has no state of its own. What happens when you choose "50 + 10"?',
          options: [
            'The value is written to `UserDefaults` and read by the timer',
            'The setter sends a `.rhythm` press to the server, and the picker shows the new value when the snapshot comes back',
            'The app computes the new blocks and tells the server the result',
          ],
          answer: 1,
          explanation:
            'The rhythm is the server’s, the same on every screen. `RhythmSettingsView` builds a `Binding` whose getter reads the snapshot and whose setter calls `model.press(.rhythm(…))`. `UserDefaults` holds only what this Mac alone decides.',
        },
        {
          question:
            'Why does the floating timer learn about the pointer from an AppKit tracking area and not from SwiftUI’s `onHover`?',
          options: [
            'SwiftUI has no hover on macOS',
            'A tracking area is faster',
            'SwiftUI’s hover wants the window to be the active one, and a non-activating panel never is',
          ],
          answer: 2,
          explanation:
            'The panel is non-activating on purpose, so that a click on Pause does not take the keyboard from the app being worked in. The price is recorded in `PanelHover` and in commit `271e0f7`: a tracking area with `.activeAlways` reports the pointer instead.',
        },
        {
          question: 'The menu-bar item is an `NSStatusItem`, not a view. How does it change when the stopwatch does?',
          options: [
            '`follow` reads the label inside `withObservationTracking`; the change callback calls `follow` again',
            'SwiftUI redraws it, because the model is `@Observable`',
            'A timer polls the model every second',
          ],
          answer: 0,
          explanation:
            'Only a SwiftUI `body` is re-run by observation. Code outside a view subscribes with `withObservationTracking`, which calls back once, so `follow` subscribes again each time it runs. The label also reads `tick`, which is why the time beside the face moves every second.',
        },
      ],
    },
    pitfalls: [
      'SwiftUI’s `onHover` does nothing in a window that never becomes active. The floating panel is one: watch the pointer with a tracking area that has `.activeAlways`.',
      'A menu-bar window offers a scroll view no room at all: a list left to size itself is there with nothing of it in sight. State its height, as `SessionList` and `TodayView` do.',
      'An app without a Dock icon is not in front: its popover would not take the keyboard and its Settings window would open behind the others. Call `NSApp.activate()` first.',
      'SwiftUI opens its Settings scene only from a view inside a scene, and an AppKit menu-bar item is in none. `SettingsOpener` sends the action of the item SwiftUI put in the app’s menu.',
      'A status item that has a menu shows it at every click. For a menu under the right click only, give the item its menu for the length of that click.',
      'Once a notification delegate is set, a notification that comes while the app is in front is shown only if the delegate says so.',
      '⌃⌥Space is taken: the system gives it to the next input source. That is why the hot key is ⌃⌥P.',
      'The event stream may die quietly while the Mac sleeps or the app sits behind others. Ask for the snapshot again on wake and when the app becomes active.',
      'The `swift-test` and `xcode-build` targets are not part of `pnpm run test`, `pnpm run build` or CI, which runs on Linux. Run them by hand after changing the app or the focus protocol.',
    ],
    tradeoffs: [
      'Three AppKit pieces, the status item, the panel and the Carbon hot key, stand where SwiftUI alone would have been less code. Each buys one behaviour: two kinds of click and a tooltip, a window that takes no keyboard, a key that needs no permission.',
      'The hot key is one fixed combination that Settings can only turn off.',
      'The app needs Xcode 27 and macOS 27, is signed to run on this Mac only, and is built and tested outside CI.',
      'A `tick` once a second redraws every view that reads it. It is simple and keeps the time in one place; it is not free.',
      'The key of a string is its English text, so rewording the English is a change of key in the catalog and in every place that uses it.',
      'The pictures are of views drawn apart from their windows and posed through parameters that exist only for pictures. They need no permission and no screen, and they can differ from what the window shows; Settings, with its live figures, has no picture at all.',
      'The app arranges the snapshot (a day, groups, hints from the numbers) in Swift. That is presentation and is tested in the package, but it is code the Focus page does not share.',
    ],
    links: [
      { label: 'SwiftUI: View', href: 'https://developer.apple.com/documentation/swiftui/view' },
      { label: 'SwiftUI: MenuBarExtra', href: 'https://developer.apple.com/documentation/swiftui/menubarextra' },
      { label: 'SwiftUI: Settings', href: 'https://developer.apple.com/documentation/swiftui/settings' },
      {
        label: 'SwiftUI: NSHostingController',
        href: 'https://developer.apple.com/documentation/swiftui/nshostingcontroller',
      },
      { label: 'Observation', href: 'https://developer.apple.com/documentation/observation' },
      { label: 'Swift: AsyncSequence', href: 'https://developer.apple.com/documentation/swift/asyncsequence' },
      { label: 'AppKit: NSStatusItem', href: 'https://developer.apple.com/documentation/appkit/nsstatusitem' },
      { label: 'AppKit: NSPanel', href: 'https://developer.apple.com/documentation/appkit/nspanel' },
      { label: 'Foundation: UserDefaults', href: 'https://developer.apple.com/documentation/foundation/userdefaults' },
      { label: 'UserNotifications', href: 'https://developer.apple.com/documentation/usernotifications' },
      {
        label: 'UserNotifications: UNNotificationAction',
        href: 'https://developer.apple.com/documentation/usernotifications/unnotificationaction',
      },
      {
        label: 'Xcode: localizing and varying text with a string catalog',
        href: 'https://developer.apple.com/documentation/xcode/localizing-and-varying-text-with-a-string-catalog',
      },
      { label: 'Swift Charts', href: 'https://developer.apple.com/documentation/charts' },
    ],
    next: 'This is the last chapter written so far. The next part, not written yet, moves the plan from files to a database behind the same ports.',
  },
] satisfies readonly Syllabus[]
