import { calendarColor } from '@lc/ui'

interface Props {
  color: string
  /** `color` is a calendar's stored colour: the key draws it derived for the theme, as every course mark is */
  course?: boolean | undefined
  label: string
  /** A stroke for a line series, a block for a filled one; an outlined bar, solid or dashed, for a mark drawn so */
  shape?: 'line' | 'block' | 'outline' | 'dashed' | 'dotted'
}

const SWATCH = {
  line: 'h-0.5 w-3.5 rounded-full',
  block: 'size-2.5 rounded-[3px]',
  outline: 'h-1.5 w-3.5 rounded-full border-[1.5px]',
  dashed: 'h-1.5 w-3.5 rounded-full border-[1.5px] border-dashed',
  dotted: 'h-1.5 w-3.5 rounded-full border-[1.5px] border-dotted',
} as const

/** One legend entry: the mark carries the color, the text stays in ink. */
export function LegendKey({ color, label, shape = 'block', course = false }: Props) {
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 text-[0.78125rem] whitespace-nowrap text-muted"
      data-tip={label}
    >
      <span
        aria-hidden
        className={`flex-none ${SWATCH[shape]} ${course ? 'bg-cal' : ''}`}
        style={
          course
            ? calendarColor(color)
            : shape === 'outline' || shape === 'dashed' || shape === 'dotted'
              ? { borderColor: color }
              : { background: color }
        }
      />
      <span className="min-w-0 truncate">{label}</span>
    </span>
  )
}
