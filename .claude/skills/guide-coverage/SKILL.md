---
name: guide-coverage
description: Keeps learning-curve's guide (apps/docs, the chapters of how the app was built) in step with the code. Use it before and after changing an app, a module or a package, a store, a port or a protocol, a Storybook story, the Mac app in Swift, Python, Docker, environment variables, CI or deployment, and when adding a chapter, a diagram or a picture to the guide, or when asked what the guide is missing. It says whether the change needs a guide update, what the update is, and how to check it.
---

# Guide coverage

The guide in `apps/docs` teaches how this repository was built, chapter by chapter. This skill keeps it in step: a
change that the guide should show is shown in the same change, and a story the guide cannot tell yet is written down as
**untold**.

The skill holds three things the repository cannot answer:

- [coverage.md](coverage.md): the map from each area of the repository to the chapters that tell it;
- [untold.md](untold.md): the stories not written yet, ranked;
- [lessons.md](lessons.md): what cost a retry.

Chapters, `docs/specs/` and `docs/architecture.md` stay the source of truth for how things work. The skill points at
them.

## The test

Ask these four questions of the change. One "yes" means the guide needs an update; four "no" means **nothing to do**,
and you say so in one line.

1. Does it add a deployable, a language, a store, a port, a protocol, or a way to run or ship the app?
2. Does it remove, rename or reshape something a chapter numbered 25 or later quotes, or a surface a picture shows? Does
   it remove a story any chapter embeds, or change its id? An embedded story is live and redraws itself, so a change
   to how it looks is a "no"; a picture is a file, so a change to what it shows is a "yes".
3. Does it reverse a decision a chapter records?
4. Does it change how a reader runs a chapter's checkpoint: a command, an environment variable, a port?

To answer 2 to 4, search the chapters instead of recalling them: the catalogue
(`packages/docs-contract/src/catalog.ts`) for story ids, `apps/docs/src/content/syllabus/` for files, decisions,
commands and ports.

## What the update is

| The "yes" | The update |
|---|---|
| 1 | Always, in the same change: the row in [coverage.md](coverage.md) names the new paths, and the story in [untold.md](untold.md) names its commits and loses any "Blocked". The chapter is a piece of work of its own: write it on the same branch when the task asks for it; otherwise the untold story is the update. When the chapter lands, its id replaces `none yet` in the row and the story leaves the list. |
| 2 to 4, in a chapter numbered 25 or later | Move that chapter's `pin` in the catalogue to the new commit, run `pnpm --filter @lc/docs test` and fix every line range and diagram label it names, and make its pictures again (`pnpm exec nx run @lc/apple:shots` for the Mac app's). |
| 2 to 4, in chapters 1 to 24 | Fix only what is broken: what makes `pnpm --filter @lc/docs test` or the story check fail, such as a story id. These chapters describe the tree at the guide's pinned commit, so a command, a port or a decision that was true there stays as written, and what changed since becomes one line in [untold.md](untold.md). |

A picture is made from a commit, and the script notes one that fell behind: `picture <name>: N commit(s) since it was
made touch what it shows`. Make the pictures again in the change that altered the view; the note is gone when the
manifest names a commit after it.

## Steps

1. **Orient, before the work.**
   - Find the rows of [coverage.md](coverage.md) whose paths the task touches, and read the chapters they name.
   - Run `node .claude/skills/guide-coverage/scripts/check-guide.mjs` and read its notes.
   - Done when you can name the chapters and the untold stories the task may touch, or say that it touches none.
2. **Work.** While working, keep the test's four questions in view; a "yes" found late costs a second pass.
3. **Update the guide in the same change.**
   - Apply the row of "What the update is" for every "yes".
   - The guide update, or the untold line, goes in the same commit as the code it follows, or the next commit on the
     same branch.
   - Done when every "yes" has its update, or the answer "nothing to do" is in your report with the reason.
4. **Check.**
   - `node .claude/skills/guide-coverage/scripts/check-guide.mjs` ends with `ok:`.
   - When a chapter, the catalogue, a title, a diagram or a picture changed: `pnpm --filter @lc/docs test`.
   - When a story id changed: build the stand and run the story check, as `apps/docs/README.md` says under
     "Writing a chapter".
5. **Leave it better.**
   - Fix one defect you saw in this skill or in a chapter you read: a stale line, a vague row, a visual that is
     missing. Do it in the same change.
   - Anything that cost a retry becomes one dated line in [lessons.md](lessons.md).

## Growing the skill

The map, the test and the report are expected to change.

- **A new stack, store or deployable** gets its row in the map before its first chapter, with `none yet` where it has
  nothing.
- **A new kind of visual** is named in the map's lead, where the kinds are listed, in the change that first uses it.
- **When the report was wrong or noisy**, fix `scripts/lib.mjs` or `scripts/check-guide.mjs` in that change, with a
  test in `scripts/lib.test.mjs` (`node --test .claude/skills/guide-coverage/scripts/lib.test.mjs`), and give the
  reason one line in [lessons.md](lessons.md).
- **When the test gave a wrong answer**, a guide update nobody needed or a miss, change the question that caused it
  and note the case in [lessons.md](lessons.md).

## Writing a chapter

`apps/docs/README.md`, "Writing a chapter", is the how-to. The chapters planned for parts 7 to 9, their subjects, their
visuals and the order to write them are in `docs/superpowers/specs/2026-12-06-guide-extension-design.md` and at the top
of [untold.md](untold.md).
