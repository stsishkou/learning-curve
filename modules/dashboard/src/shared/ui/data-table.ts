/** The fill of a row or a chip under the pointer: strong enough to follow a row across a wide table. */
export const HOVER_FILL = 'hover:bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))]'

/**
 * A data table of the dashboard. The row under the pointer is filled and marked at its left edge, so a value far to
 * the right is read against the right name; the outer cells keep a gutter for that fill.
 */
export const DATA_TABLE =
  'w-full border-collapse text-[0.8125rem] tabular-nums [&_tr>*:first-child]:pl-2.5 [&_tr>*:last-child]:pr-2.5 [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-100 [&_tbody_tr:hover]:bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))] [&_tbody_tr:hover>*:first-child]:shadow-[inset_3px_0_0_var(--focus)]'

/** The line that opens a table under a chart: it reads as something to press. */
export const DISCLOSURE =
  'hit cursor-pointer rounded-md py-[3px] font-semibold transition-colors duration-100 hover:text-focus'

/** The band of a chart under the pointer */
export const BAND_FILL = 'color-mix(in srgb, var(--focus) 10%, var(--surface))'

/** The cards a headline number leads to: a tile scrolls to the card that explains it. */
export const CARD_ID = {
  streak: 'dash-streak',
  weeks: 'dash-weeks',
  hours: 'dash-hours',
  forecast: 'dash-forecast',
  courses: 'dash-courses',
} as const

/** The height of a drawing in a card opened large: over half the window, so its table shows under it */
export const PLOT_LARGE = 'h-[max(240px,55dvh)]'
