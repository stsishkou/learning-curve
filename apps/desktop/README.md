# The planner's desktop window

A Tauri app that shows the planner in its own window. It holds no server, no copy of the plan and no planning rule: the
window loads the planner from an address that is fixed when the app is built. Its rules are
`docs/specs/planner-window.md`.

## Build and run

Needs Rust (`rustup`, stable) and Xcode's command-line tools. Start the planner first (`pnpm run dev`).

```sh
pnpm exec nx run @lc/desktop:test    # the crate's tests
pnpm exec nx run @lc/desktop:dev     # the window, over http://localhost:3000
```

These targets are not part of `pnpm run build`, `pnpm run test` or CI.
