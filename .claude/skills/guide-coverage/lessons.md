# Lessons

What cost a retry while updating the guide, writing a chapter, drawing a diagram or making a picture. One line each,
with the date.

- **6 Dec:** a chapter of parts 1 to 6 was edited to match a changed forecast, with an apostrophe that broke its string. Those chapters describe the pinned commit: leave them, and write the change as one line in `untold.md`.
- 2026-12-06: `pnpm run docs:test` reuses whatever already listens on ports 4310 and 4320. A server left running from
  another checkout made it test that checkout's build and fail on the contract version. Check `lsof -iTCP:4310` first.
- 2026-12-06: an element with `display: none` runs no CSS transition, so a hidden probe never reported a change of
  scheme. A check of the theme switch has to change the theme after the page loaded, not only load it in each scheme.
- 2026-12-07: the story check is not part of `pnpm --filter @lc/docs test`, so a renamed story (`rebalance-by-pace` to
  `rebalance-by-rhythm`) stayed broken in chapter 21 until a new chapter with stories made someone run it. Run
  `check-stories.ts` after any change under `modules/*/**/*.stories.tsx`.
- 2026-12-07: a drafted chapter needed commits the plan had not listed (the file store of the stopwatch, the status item
  that replaced `MenuBarExtra`). Read `git log` between a chapter's first and last commit before fixing its list.
