# One dialog frame, one page heading, deploys without errors

Status: approved by the owner, 2026-11-28.

## Why

The owner asked for the popups and the top of every page to follow one pattern, after a fix that kept the History
title in view while its list scrolls, and for the local server to be rebuilt without errors in open tabs. Today:

- **Dialogs (24 `Modal`s).** Only History keeps its title row in view (`HEAD`); only the event dialog has a close
  button; titles are `h2` in seven dialogs and `h3` in the rest; 22 keep their buttons in view (`FOOT`). Each dialog
  builds its own title row, so they drift apart one fix at a time.
- **Top pages.** Plan opens with the plan's name as a large heading and a summary line (`PlanHeading`); Progress has
  a small grey line with the name and the end date; Timeline and Focus have neither.
- **Deploys.** The owner's server on :3000 is `node .output/server/index.mjs` in `apps/web`. It serves only the files
  listed in its build-time manifest, so a build into `apps/web/.output` under it makes every open tab ask for script
  files that are gone. The server's own log showed no exceptions; the errors were in the browser.

## Goals

- Every dialog has the same frame: a title row that stays in view, with an optional summary line, optional buttons
  and a close button; a body that scrolls; a button row that stays in view at the bottom.
- The frame is drawn by `Modal` from props, so a dialog cannot leave part of it out.
- Plan, Timeline, Focus and Progress start with the same heading: the plan's name, one summary line, the page's own
  controls on the right, on the same edges and spacing.
- A rebuild of :3000 never breaks a tab that is open, and a tab that still asks for a script of the previous build
  recovers by itself.

## Non-goals

- New content in any dialog or page; the dialogs keep their fields, wording and order.
- The app bar (`AppBar`, one sticky bar on every page) and the docs site's `PageHeader`.
- The `/design-taste-frontend` pipeline (heroes, photographs, its gate): it is made for marketing sites. Its "one
  system" rules apply: one button style, one radius scale, one heading scale, visible focus, hover and press
  feedback, 44 px touch targets on a phone.

## Anti-goals

- A dialog whose title row or close button scrolls away.
- A second way to build a dialog's head or foot next to the props.
- Losing the event dialog's reading layout (its larger title when expanded) or the History clear confirmation that
  sits under its title.
- A deploy that leaves :3000 down for longer than the restart, or one built into the directory the server reads.

## Approaches

1. **`Modal` draws the frame from props (picked).** `title`, `meta`, `actions`, `head`, `footer`, `closeLabel`.
   Each dialog passes its parts; `HEAD` and `FOOT` stop being exported for dialogs. One place to change, and the
   type checker finds every dialog that has to move.
2. **Keep the class strings, add `HEAD` and a close button to each dialog.** Smallest diff, but the next dialog can
   leave them out again, which is how the drift happened.
3. **A `DialogFrame` component used inside `Modal`'s children.** Same result as 1 with two components to know
   instead of one; no gain.

## Design

### Dialog frame (`packages/ui/src/modal.tsx`)

- New props:
  - `title?: ReactNode`: when present, `Modal` draws the head and names the dialog by it (`aria-labelledby`).
  - `titleSize?: 'normal' | 'large'`: `large` is the event dialog's reading layout (22 px).
  - `meta?: ReactNode`: the line under the title (`META`).
  - `actions?: ReactNode`: buttons in the title row, before the close button.
  - `head?: ReactNode`: content that stays in view under the title (History's clear confirmation).
  - `footer?: ReactNode`: the button row; `Modal` puts it last and keeps it in view (`FOOT`).
  - `closeLabel: string`: the close button's name and tooltip (`@lc/ui` cannot import the messages; callers pass
    `m.close()`).
- The head: `HEAD` (sticky, fading lower edge), a row with the `h2` title (`TITLE`) and, on the right, `actions` and
  the close button (`X`, 32 px, the event dialog's `HEAD_BUTTON` look; 44 px on a phone), then `meta`, then `head`.
- Every dialog title is an `h2`. A dialog whose body is a form puts its submit button in `footer` with `form=<id>`.
- `label` stays for a dialog without a visible title; the command palette gets a title row anyway (approved: "the
  same title row and ×"), with its search box first in the body.
- The plan-file reader (`size="full"`) keeps its own layout inside the body and gets the same head.
- `padStickyRows` keeps padding the scroll by the head and foot heights; it now finds them by their own markers
  rather than by walking the first and last child.
- A phone: footer buttons full width and 44 px tall.

### Page heading (`packages/ui/src/page-heading.tsx`, new)

- `PageHeading({ title, summary, children })`: one row, wrapping on a narrow screen: `title` (a node, so Plan keeps
  its rename control), `summary` in `text-[14px] text-muted`, then `children` (the page's controls) pushed right.
- Plan's `PlanHeading` renders through it. Timeline, Focus and Progress render it first in their page container with
  the plan's name and the same summary line, built by one helper per module from the plan (`m.plan_summary`). The
  sr-only `h1` with the page's name stays; the plan's name is an `h2` on those pages (Plan keeps its `h1`, its own
  page title).
- Progress's existing row (name · end date, the grouping switch) becomes this heading, its switch as `children`;
  in its wide layout it keeps sticking to the top.
- The same container edges on all four pages: `mx-auto max-w-[1240px] px-3 md:px-5 pt-3.5 md:pt-5` and the side
  panel 340 px, which Timeline and Focus already use.

### Deploys without errors

- **Process (recorded in memory, not code):** build in a scratch `git worktree` of `HEAD`, then stop :3000, move the
  new `apps/web/.output` in, start it, and check that the page and every script it names answer 200.
- **Client:** `apps/web` listens for `vite:preloadError` (Vite's event when a lazily loaded script fails) and reloads
  the page once; a flag in `sessionStorage` stops a reload loop when the script is missing for another reason.

## Testing

- `modal.stories.tsx`: the head stays in view while a long body scrolls, the close button closes, the footer stays
  at the bottom, `aria-labelledby` names the dialog, `head` content stays under the title.
- Every dialog's existing stories still pass; those that looked for an `h3` look for the dialog's heading.
- `page-heading.stories.tsx`, and the four pages' stories show the heading.
- The preload reload: checked live in a built app on a scratch port (reloads once, not twice within 30 s);
  `apps/web` has no unit-test runner and this plan does not add one.
- `pnpm run check && pnpm run test && pnpm run stand:test`, then a rebuild of :3000 the new way and a look at every
  top page and a few dialogs in a browser.

## Calls made without the owner

- The close button sits in the title row of every dialog, Esc and the backdrop still close.
- Every dialog title is an `h2`.
- The command palette gets a small title row.
- On Timeline, Focus and Progress the plan's name is an `h2`; the page's own name stays the sr-only `h1`.
- The deploy process lives in memory, not in a repository script; the reload guard lives in the app.
