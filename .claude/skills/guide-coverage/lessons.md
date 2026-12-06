# Lessons

What cost a retry while updating the guide, writing a chapter, drawing a diagram or making a picture. One line each,
with the date.

- 2026-12-06: `pnpm run docs:test` reuses whatever already listens on ports 4310 and 4320. A server left running from
  another checkout made it test that checkout's build and fail on the contract version. Check `lsof -iTCP:4310` first.
- 2026-12-06: an element with `display: none` runs no CSS transition, so a hidden probe never reported a change of
  scheme. A check of the theme switch has to change the theme after the page loaded, not only load it in each scheme.
