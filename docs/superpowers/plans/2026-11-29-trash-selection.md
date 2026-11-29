# Trash Selection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pick items in the Trash dialog and restore or delete just those, Google Calendar style.

**Architecture:** `trash.empty` gains the optional `events` / `calendars` lists that `trash.restore` already has; the
domain purges exactly the listed items with the same code that purges expired ones. The Trash dialog keeps a selection
of ids (pruned to what is still in the trash), shows a "Select all" line in the Modal's sticky `head`, and swaps its
button row between "nothing picked" and "something picked".

**Tech Stack:** TypeScript (strict, `exactOptionalPropertyTypes`), React 19, Tailwind 4, Paraglide (`m.key()`, ru/en/es),
Vitest (domain), Storybook play tests in Vitest browser mode (stand).

**Spec:** `docs/superpowers/specs/2026-11-29-trash-selection-design.md`

## Global Constraints

- `trash.empty` without `events` and `calendars` empties the whole trash, as today; with either, only the listed ids.
- `trash.empty` stays out of what an update may carry (`schema.ts`: "Emptying the trash and removing calendars stay
  with the person"); the schema and the guide describe no trash change, so only the type and `parseChange` change.
- A listed calendar is deleted with the events that would come back with it.
- Ids that are not restorable in the trash right now are ignored, never an error.
- One row's Delete forever does not ask; Delete forever (N) and Empty the trash ask once, inline in the button row.
- Phone (below `md`): every row checkbox, Restore and Delete forever is at least 44 px tall.
- Every new string in `packages/i18n/messages/{ru,en,es}.json`; run `pnpm run check:i18n`. No hardcoded UI text.
- No `any`, `as`, `!`; comments only for *why*.
- Not included: Shift range selection, search in the trash, changing the 30 days.

## Review Focus

1. The selection changes while "Delete N items for good?" shows → the question closes, so the number asked is the
   number deleted (T2 `ChangingTheChoiceCancelsTheQuestion`).
2. A picked item leaves the trash some other way (its own Restore, its own delete, expiry) and later comes back → it
   is not ticked again (T2 `PickedItemsLeaveWithTheTrash`).
3. The save fails → the choice stays ticked, the error shows, the question closes (T2 `AFailedSaveKeepsTheChoice`).
4. A picked added calendar → its added events, order, hidden and labels go with it, as on expiry (T1
   `a listed added calendar goes with its events and labels`).
5. A second click sends ids already gone → nothing changes (T1 `unknown and already deleted ids are ignored`).

---

### Task 1: `trash.empty` with lists

**Files:**

- Modify: `packages/plan-domain/src/core/changes.ts` (union at ~91–94, `parseChange` at ~328–339, `applyChange` at ~707)
- Modify: `packages/plan-domain/src/core/trash.ts` (`purgeTrash`)
- Modify: `apps/docs/src/content/syllabus/part-3.ts:714` (the sentence on `trash.empty`)
- Test: `packages/plan-domain/src/core/changes.test.ts` (`describe('trash')`, ~410–437)

**Interfaces:**

- Produces:
  `{ type: 'trash.empty'; events?: string[] | undefined; calendars?: string[] | undefined }` in `PlanChange`, doc
  comment: "Removes the listed events and calendars from the trash for good (a calendar with the events that would come
  back with it), or the whole trash when neither is given".
- Produces (internal to `plan-domain`, not exported from the package):
  `deleteFromTrash(base: Plan, edits: PlanEdits, pick: { events?: string[] | undefined; calendars?: string[] | undefined }): PlanEdits`
  in `trash.ts`.

- [ ] **Step 1: Write the failing tests** in `describe('trash')`, using the file's `apply`, `planOf`, `find`,
      `trashOf`, `SESSION`, `NEXT`, `EXAMPLES`:

```ts
test('trash.empty with lists removes only those', () => {
  const removed = apply([EXAMPLES['event.remove'], { type: 'event.remove', uid: NEXT }])
  const emptied = apply([{ type: 'trash.empty', events: [SESSION] }], removed)
  expect(trashOf(base, emptied, NOW).events.map((t) => t.event.uid)).toEqual([NEXT])
  expect(find(planOf(apply([EXAMPLES['trash.restore']], emptied)), SESSION)).toBeUndefined()
  expect(find(planOf(apply([EXAMPLES['trash.restore']], emptied)), NEXT)).toBeDefined()
})

test('a listed calendar goes with its events', () => {
  const removed = apply([EXAMPLES['calendar.remove']])
  const emptied = apply([{ type: 'trash.empty', calendars: ['journey'] }, EXAMPLES['trash.restore']], removed)
  expect(planOf(emptied).calendars.some((c) => c.id === 'journey')).toBe(false)
  expect(planOf(emptied).events.some((e) => e.calendar === 'journey')).toBe(false)
})

test('a listed added calendar goes with its events and labels', () => {
  const course = apply([{ ...EXAMPLES['course.add'], labels: ['Partners'] }])
  const [id = ''] = Object.keys(course.calendars)
  const removed = apply([{ type: 'calendar.remove', id }], course)
  const emptied = apply([{ type: 'trash.empty', calendars: [id] }], removed)
  expect(emptied.calendars[id]).toBeUndefined()
  expect(emptied.labels).toBeUndefined()
  expect(emptied.added.some((e) => e.calendar === id)).toBe(false)
})

test('unknown and already deleted ids are ignored', () => {
  const removed = apply([EXAMPLES['event.remove']])
  const once = apply([{ type: 'trash.empty', events: [SESSION] }], removed)
  expect(apply([{ type: 'trash.empty', events: [SESSION, 'nope'], calendars: ['nope'] }], once)).toEqual(once)
})

test('parseChange reads the lists of trash.empty and refuses anything else', () => {
  expect(parseChange({ type: 'trash.empty', events: ['a'], calendars: [] })).toEqual({
    type: 'trash.empty',
    events: ['a'],
    calendars: [],
  })
  expect(() => parseChange({ type: 'trash.empty', events: 'a' })).toThrow('events must be a list of ids')
})
```

The existing `trash.empty removes for good` test stays as the "no lists empties everything" case.

- [ ] **Step 2: Run them and see them fail**

Run: `cd packages/plan-domain && pnpm exec vitest run src/core/changes.test.ts -t trash`
Expected: the new tests FAIL (typecheck of the change literal, and lists ignored).

- [ ] **Step 3: Implement**
  - `parseChange`: lift restore's `ids` helper so both cases share it; `trash.empty` returns
    `{ type: 'trash.empty', events: ids('events'), calendars: ids('calendars') }`.
  - `trash.ts`: move `purgeTrash`'s body into a private `purge(base, edits, calendars: ReadonlySet<string>, events:
    ReadonlySet<string>)` that purges exactly those ids, each only while its mark is still a time string at that
    moment (the calendar step turns some event marks into `null`). `purgeTrash` passes the expired ids;
    `deleteFromTrash` passes the listed ones.
  - `applyChange`: `trash.empty` calls `deleteFromTrash` when `change.events || change.calendars`, else
    `purgeTrash(base, next, Infinity)` as today.
  - Syllabus `part-3.ts:714`: add that with lists `trash.empty` purges only the listed items the same way.

- [ ] **Step 4: Run the domain tests and the protocol drift test**

Run: `cd packages/plan-domain && pnpm exec vitest run`
Expected: all pass, including `schema.test.ts` (`trash.empty` still refused by the update schema).

- [ ] **Step 5: Check and commit**

Run: `pnpm run check` — expected clean (the planner still compiles: it sends `{ type: 'trash.empty' }`).

```bash
git add packages/plan-domain/src/core/changes.ts packages/plan-domain/src/core/trash.ts \
  packages/plan-domain/src/core/changes.test.ts apps/docs/src/content/syllabus/part-3.ts
git commit -m "feat(plan-domain): delete chosen items from the trash"
```

---

### Task 2: Picking items in the Trash dialog

**Files:**

- Modify: `modules/planner/src/features/trash/ui/TrashDialog.tsx`
- Modify: `modules/planner/src/features/history/model/describe-step.ts:43`
- Modify: `packages/i18n/messages/{ru,en,es}.json`
- Test: `modules/planner/src/features/trash/ui/TrashDialog.stories.tsx`

**Interfaces:**

- Consumes: the `trash.empty` lists from Task 1.
- `TrashDialog`'s props do not change.

**Messages** (reused: `list_select` "Select: {title}" names a row checkbox, `list_selected` "Selected: {count}",
`restore`, `cancel`; `trash_empty_confirm` is replaced and removed from all three files):

| key | en | ru | es |
| --- | --- | --- | --- |
| `trash_select_all` | Select all | Выбрать всё | Seleccionar todo |
| `trash_restore_selected` | Restore selected: {count} | Восстановить выбранное: {count} | Restaurar lo seleccionado: {count} |
| `trash_delete_selected` | Delete forever: {count} | Удалить навсегда: {count} | Eliminar para siempre: {count} |
| `trash_delete_one` | Delete forever: {title} | Удалить навсегда: {title} | Eliminar para siempre: {title} |
| `trash_delete_now` | Delete | Удалить | Eliminar |
| `trash_delete_confirm` (plural on `count`, the `events_count` shape) | one: Delete {count} item for good? · other: Delete {count} items for good? | one: Удалить навсегда {count} элемент? · few: …{count} элемента? · many: …{count} элементов? · \*: …{count} элемента? | one: ¿Eliminar {count} elemento para siempre? · other: ¿Eliminar {count} elementos para siempre? |
| `history_trash_deleted` | Deleted from the trash for good: {count} | Удалено из корзины навсегда: {count} | Eliminado de la papelera para siempre: {count} |

**Behaviour:**

- Selection state: picked calendar ids and event uids. It holds only ids in the current `trash`: prune it when `trash`
  changes, so an item that left and came back is not ticked. It and the question reset whenever `open` turns false.
- Row: a checkbox named `m.list_select({ title })`, then today's dot, text, days left and Restore, then an icon
  Button (`Trash2`, size 14, `aria-label` and `data-tip` = `m.trash_delete_one({ title })`) that sends
  `{ type: 'trash.empty', events: [uid] }` or `{ type: 'trash.empty', calendars: [id] }` at once.
- Modal `head` (only when the trash is not empty): a "Select all" checkbox — checked when all rows are picked,
  `indeterminate` when some are, a click selects all unless all are picked, then clears — and
  `m.list_selected({ count })` while something is picked.
- Button row, nothing picked: Restore everything, Empty the trash, Close (as today). Something picked:
  `trash_restore_selected` → `{ type: 'trash.restore', calendars, events }`, `trash_delete_selected` → asks, Close.
  Changes sent for a selection carry both lists, in the dialog's order.
- The question replaces the buttons before Close: `m.trash_delete_confirm({ count })`, a `trash_delete_now` Button in
  today's danger look (`border-today text-today-ink`), Cancel. For Empty the trash, `count` is every row and Delete
  sends `{ type: 'trash.empty' }`. Changing the selection closes the question.
- A failed save keeps the selection, shows the error as today, and closes the question.
- Phone: row checkboxes (their label box), Restore and the delete button take `max-md:min-h-11` (the checkbox label
  also `max-md:min-w-11`); the dialog does not scroll sideways.
- `describeStep`: a `trash.empty` with lists reads `m.history_trash_deleted({ count })`, the count of listed ids;
  without lists `m.history_trash_emptied()` as today.

- [ ] **Step 1: Write the failing stories** (each a `play`, querying `within(canvasElement.ownerDocument.body)`;
      rows of `fixtureTrash`: calendar `journey`, events `first`, `second`):
  - `TickingARowChangesTheButtonRow`: tick `first` → buttons "Restore selected: 1" and "Delete forever: 1" and the
    text "Selected: 1" appear; "Restore everything" and "Empty the trash" are gone.
  - `SelectAllGoesMixedAndBack`: tick `first` → Select all `indeterminate` true, `checked` false; click it → all 3
    row checkboxes checked, `indeterminate` false, "Selected: 3"; click again → none checked, "Restore everything"
    back.
  - `DeleteChosenAsksFirst`: tick `journey` and `first`, click "Delete forever: 2" → `onChange` not called, "Delete 2
    items for good?" shown; click Delete → `onChange` called with
    `{ type: 'trash.empty', calendars: ['journey'], events: [first.uid] }`.
  - `ChangingTheChoiceCancelsTheQuestion`: tick `first`, click "Delete forever: 1", tick `second` → the question is
    gone and "Delete forever: 2" is back.
  - `RowDeleteRunsAtOnce`: click "Delete forever: <second title>" → `onChange` called once with
    `{ type: 'trash.empty', events: [second.uid] }`.
  - `RestoreSelected`: tick `first` and `second`, click "Restore selected: 2" → `onChange` called with
    `{ type: 'trash.restore', calendars: [], events: [first.uid, second.uid] }`.
  - `EmptyAsksWithTheCount`: click Empty the trash → "Delete 3 items for good?"; Delete → `{ type: 'trash.empty' }`.
  - `AFailedSaveKeepsTheChoice`: `onChange` rejects with `new Error('offline')`; tick `first`, Delete forever: 1,
    Delete → an alert appears, `first` is still checked, the question is gone.
  - `PickedItemsLeaveWithTheTrash`: a render wrapper holding `trash` with buttons that drop `first` from it and put it
    back; tick `first`, drop → "Restore everything" back; put back → `first` unchecked.
  - `ClearsOnClose`: a render wrapper toggling `open`; tick `first`, click Close, reopen → nothing checked.
  - `Empty` (existing): no "Select all" checkbox.
  - `Phone` (`globals: { viewport: { value: 'mobile2', isRotated: false } }`): every row checkbox's label, Restore and
    delete button has `offsetHeight` ≥ 44; the dialog's `scrollWidth` ≤ its `clientWidth`.

- [ ] **Step 2: Run them and see them fail**

Run: `cd apps/stand && pnpm exec vitest run --project stories ../../modules/planner/src/features/trash`
Expected: the new stories FAIL (no checkboxes yet); `Default` and `Empty` render.

- [ ] **Step 3: Add the messages to ru, en and es, then build the dialog and the History line**

Run: `pnpm run check:i18n` — expected clean.

- [ ] **Step 4: Run the stories, light and dark**

Run: `cd apps/stand && pnpm exec vitest run --project stories ../../modules/planner/src/features/trash` and again with
`VITE_STAND_THEME=dark`.
Expected: all pass.

- [ ] **Step 5: Full check and tests, then commit**

Run: `pnpm run fmt && pnpm run check && pnpm run test`
Expected: clean; all pass.

```bash
git add modules/planner/src/features/trash modules/planner/src/features/history/model/describe-step.ts \
  packages/i18n/messages
git commit -m "feat(planner): pick items in the trash to restore or delete forever"
```

---

### Task 3: Deploy to :3000 (controller)

Follow the deploy procedure in memory (`manage-dev-server-and-installs.md`): scratch worktree at the new HEAD, carry
the live assets, build with `--skip-nx-cache`, dry-run on `127.0.0.1:3217` with a scratch copy of the data, swap
`.output`, start, check the page and every named and carried asset answer 200, then look at the Trash dialog at 1400
and 390 with non-GET plan requests blocked (no pageerror, console error or 4xx).
