import { calendarColor } from '@lc/ui'

interface Props {
  color: string
  /** `color` is a calendar's stored colour: the key draws it derived for the theme, as every course mark is */
  course?: boolean | undefined
  label: string
  /** A stroke for a line series, a block for a filled one */
  shape?: 'line' | 'block'
}

/** One legend entry: the mark carries the color, the text stays in ink. */
export function LegendKey({ color, label, shape = 'block', course = false }: Props) {
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 text-[12.5px] whitespace-nowrap text-muted"
      data-tip={label}
    >
      <span
        aria-hidden
        className={`flex-none ${shape === 'line' ? 'h-0.5 w-3.5 rounded-full' : 'size-2.5 rounded-[3px]'} ${course ? 'bg-cal' : ''}`}
        style={course ? calendarColor(color) : { background: color }}
      />
      <span className="min-w-0 truncate">{label}</span>
    </span>
  )
}
