import { m } from '@lc/i18n/messages'

const DOT = 'size-2 rounded-full'
const SWATCH = 'h-2.5 w-4 rounded-sm'

interface Props {
  changed: boolean
  paused: boolean
  /** The weekly load is drawn */
  load: boolean
  /** Days away are drawn across the lanes */
  away?: boolean | undefined
}

/** What every mark on the lanes means; the pause, the load and the two marks of a change only while there is one. */
export function TimelineLegend({ changed, paused, load, away = false }: Props) {
  const items: { label: string; mark: string; red?: 'late' | 'missed' }[] = [
    { label: m.timeline_legend_done(), mark: `${DOT} bg-muted` },
    { label: m.timeline_legend_ahead(), mark: `${DOT} bg-[color-mix(in_srgb,var(--muted)_45%,var(--surface))]` },
    { label: m.timeline_legend_skipped(), mark: `${DOT} bg-surface ring-[1.5px] ring-muted` },
    { label: m.timeline_legend_missed(), mark: `${DOT} bg-surface ring-[1.5px] ring-today`, red: 'missed' },
    { label: m.timeline_legend_deadline(), mark: 'size-2.5 rotate-45 rounded-[2px] bg-ink' },
    {
      label: m.timeline_legend_spare(),
      mark: `${SWATCH} bg-[repeating-linear-gradient(135deg,transparent_0_4px,var(--line)_4px_6px)]`,
    },
    {
      label: m.timeline_legend_late(),
      mark: `${SWATCH} bg-[color-mix(in_srgb,var(--today)_40%,transparent)]`,
      red: 'late',
    },
    ...(paused ? [{ label: m.timeline_legend_pause(), mark: 'h-0 w-4 border-t-2 border-dotted border-muted' }] : []),
    ...(load ? [{ label: m.timeline_legend_over(), mark: `${SWATCH} bg-today`, red: 'late' as const }] : []),
    ...(away
      ? [{ label: m.timeline_away(), mark: `${SWATCH} bg-[color-mix(in_srgb,var(--away)_35%,transparent)]` }]
      : []),
    ...(changed
      ? [
          { label: m.timeline_legend_before(), mark: 'h-0 w-4 border-t-2 border-dashed border-muted' },
          {
            label: m.timeline_legend_moved(),
            mark: `${DOT} bg-muted outline-[1.5px] outline-offset-1 outline-focus outline-solid`,
          },
        ]
      : []),
  ]
  return (
    <ul
      aria-label={m.timeline_legend()}
      className="flex flex-wrap gap-x-4 gap-y-1.5 px-3.5 py-3 text-[0.75rem] text-muted md:px-5"
    >
      {items.map(({ label, mark, red }) => (
        <li key={label} className="flex items-center gap-1.5" data-red={red}>
          <span aria-hidden className="grid w-4 place-items-center">
            <i className={mark} />
          </span>
          {label}
        </li>
      ))}
    </ul>
  )
}
