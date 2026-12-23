/** A small label beside a step: its kept name, its app, its detour, its fold */
export const TAG =
  'inline-flex max-w-full items-center gap-1 rounded-md border border-line px-1.5 text-left text-[0.75rem]/[18px] text-muted'

/** A note over the list that waits for an answer: the strip, the last tidy */
export const NOTE =
  'rounded-xl border border-today/40 bg-[color-mix(in_srgb,var(--today)_6%,var(--surface))] px-3 py-2.5 text-[0.8125rem] text-today-ink'

/** The answer of a note that changes the plan: move it to the picked point, walk a road again */
export const GO =
  'rounded-[10px] border border-today bg-surface px-3.5 py-2 font-medium whitespace-nowrap text-today-ink shadow-card hover:bg-surface-2 max-md:flex-1'
