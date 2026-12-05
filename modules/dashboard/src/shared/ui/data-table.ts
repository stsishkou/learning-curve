/** The fill of a row or a chip under the pointer: strong enough to follow a row across a wide table. */
export const HOVER_FILL = 'hover:bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))]'

/**
 * A data table of the dashboard. The row under the pointer is filled and marked at its left edge, so a value far to
 * the right is read against the right name; the outer cells keep a gutter for that fill.
 */
export const DATA_TABLE =
  'w-full border-collapse text-[13px] tabular-nums [&_tr>*:first-child]:pl-2.5 [&_tr>*:last-child]:pr-2.5 [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-100 [&_tbody_tr:hover]:bg-[color-mix(in_srgb,var(--focus)_10%,var(--surface))] [&_tbody_tr:hover>*:first-child]:shadow-[inset_3px_0_0_var(--focus)]'
