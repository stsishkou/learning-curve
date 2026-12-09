import { parseDate, parseTime } from '@internationalized/date'
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { UNSAFE_PortalProvider } from 'react-aria'
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  DialogTrigger,
  Group,
  Heading,
  I18nProvider,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  TimeField as AriaTimeField,
} from 'react-aria-components'

// The box looks like the kit's INPUT; its parts are typed one by one, and a button at its end opens a picker.
const BOX =
  'flex w-full min-w-0 items-center gap-1 rounded-lg border border-line bg-surface-2 py-[5px] pr-1 pl-2.5 text-[15px] text-ink focus-within:outline-2 focus-within:outline-focus data-[invalid]:border-today data-[disabled]:opacity-60'
const SEGMENT =
  'rounded px-0.5 tabular-nums outline-none data-[placeholder]:text-muted data-[focused]:bg-ink data-[focused]:text-surface data-[type=literal]:px-0'
const OPEN =
  'ml-auto grid size-7 flex-none place-items-center rounded-md text-muted hover:bg-surface hover:text-ink data-[focus-visible]:outline-2 data-[focus-visible]:outline-focus data-[disabled]:pointer-events-none'
const STEP =
  'grid size-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink data-[focus-visible]:outline-2 data-[focus-visible]:outline-focus data-[disabled]:opacity-40'
const PANEL =
  'rounded-xl border border-line bg-surface p-3 text-ink shadow-[0_16px_40px_rgb(10_16_30/0.25)] outline-none'
const CELL =
  'grid size-9 cursor-default place-items-center rounded-lg text-[14px] tabular-nums outline-none hover:bg-surface-2 data-[outside-month]:hidden data-[selected]:bg-ink data-[selected]:text-surface data-[focus-visible]:outline-2 data-[focus-visible]:outline-focus data-[disabled]:text-muted data-[disabled]:hover:bg-transparent data-[unavailable]:line-through'
const SLOT =
  'cursor-default rounded-md px-2 py-1 text-[14px] tabular-nums outline-none data-[focused]:bg-surface-2 data-[selected]:bg-ink data-[selected]:text-surface'

/** The words of a date field's picker, in the page's language */
export interface DateNames {
  /** The button that opens the month */
  open: string
  previous: string
  next: string
}

interface FieldProps {
  /** The page's language, such as `ru`: the order of the parts, month and day names. Weeks start on Monday, hours run to 24 */
  locale: string
  /** Shown above the box; without it, name the field with `aria-label` or `aria-labelledby` */
  label?: ReactNode
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  'aria-describedby'?: string | undefined
  required?: boolean | undefined
  disabled?: boolean | undefined
  /** On the field, label and box together: `FIELD` lays them out as the kit's other fields */
  className?: string | undefined
  /** Added to the box, such as a taller one for a finger */
  boxClassName?: string | undefined
}

export interface DateFieldProps extends FieldProps {
  /** `YYYY-MM-DD`, or '' for none */
  value: string
  /** Called with `YYYY-MM-DD` once a whole date is typed or picked, and with '' when it is cleared */
  onChange: (value: string) => void
  /** The first and last days that may be chosen, `YYYY-MM-DD` */
  min?: string | undefined
  max?: string | undefined
  names: DateNames
}

export interface TimeFieldProps extends FieldProps {
  /** `HH:MM` on a 24-hour clock, or '' for none */
  value: string
  onChange: (value: string) => void
  /** Minutes between the times the list offers; any minute can still be typed */
  step?: number | undefined
  /** The name of the button that opens the list */
  open: string
}

const dateOf = (value: string) => (value ? parseDate(value) : null)
const timeOf = (value: string) => (value ? parseTime(value) : null)
const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/**
 * A modal `<dialog>` keeps everything outside it inert, so a picker opened from a field inside one is drawn inside it;
 * the kit's `Modal` scrolls its body, not itself, so the picker is not cut off.
 */
function Layer({ field, children }: { field: RefObject<HTMLElement | null>; children: ReactNode }) {
  return (
    <UNSAFE_PortalProvider getContainer={() => field.current?.closest('dialog') ?? document.body}>
      {children}
    </UNSAFE_PortalProvider>
  )
}

const names = (props: FieldProps) => ({
  ...(props['aria-label'] === undefined ? {} : { 'aria-label': props['aria-label'] }),
  ...(props['aria-labelledby'] === undefined ? {} : { 'aria-labelledby': props['aria-labelledby'] }),
  ...(props['aria-describedby'] === undefined ? {} : { 'aria-describedby': props['aria-describedby'] }),
})

/**
 * A date the person types part by part in the page's language, or picks in a month from the button at its end.
 * Strings in, strings out: `YYYY-MM-DD`, never a `Date`. `data-value` on the field holds the value, for tests.
 */
export function DateField(props: DateFieldProps) {
  const { locale, label, value, onChange, min, max, required, disabled, className, boxClassName } = props
  const field = useRef<HTMLDivElement>(null)
  const minValue = min ? dateOf(min) : null
  const maxValue = max ? dateOf(max) : null
  return (
    <I18nProvider locale={locale}>
      <Layer field={field}>
        <div ref={field} className={className} data-value={value}>
          <DatePicker
            {...names(props)}
            className="contents"
            value={dateOf(value)}
            onChange={(next) => onChange(next ? next.toString() : '')}
            firstDayOfWeek="mon"
            isRequired={required === true}
            isDisabled={disabled === true}
            {...(minValue ? { minValue } : {})}
            {...(maxValue ? { maxValue } : {})}
          >
            {label === undefined ? null : <Label>{label}</Label>}
            <Group className={`${BOX} ${boxClassName ?? ''}`}>
              <DateInput className="flex min-w-0">
                {(segment) => <DateSegment segment={segment} className={SEGMENT} />}
              </DateInput>
              <Button aria-label={props.names.open} className={OPEN}>
                <CalendarDays size={16} aria-hidden="true" />
              </Button>
            </Group>
            <Popover placement="bottom end" className={PANEL}>
              <Dialog className="outline-none">
                <Month names={props.names} />
              </Dialog>
            </Popover>
          </DatePicker>
        </div>
      </Layer>
    </I18nProvider>
  )
}

function Month({ names: words }: { names: DateNames }) {
  return (
    <Calendar firstDayOfWeek="mon">
      <header className="mb-2 flex items-center gap-1">
        <Button slot="previous" aria-label={words.previous} className={STEP}>
          <ChevronLeft size={16} aria-hidden="true" />
        </Button>
        {/* "декабрь 2026 г.": only the month's first letter is a capital. */}
        <Heading className="flex-1 text-center text-[14px] font-semibold first-letter:uppercase" />
        <Button slot="next" aria-label={words.next} className={STEP}>
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </header>
      <CalendarGrid
        weekdayStyle="short"
        className="[&_th]:pb-1 [&_th]:text-[12px] [&_th]:font-normal [&_th]:text-muted"
      >
        {(date) => <CalendarCell date={date} className={CELL} />}
      </CalendarGrid>
    </Calendar>
  )
}

/**
 * A time on a 24-hour clock, typed part by part, or picked from the day's times at `step` minutes behind the button at
 * its end. React Aria's time field has no step and no list: the list is the kit's own, and a minute off the step stays
 * as typed and joins the list. `data-value` on the field holds the value, for tests.
 */
export function TimeField(props: TimeFieldProps) {
  const { locale, label, value, onChange, step = 15, required, disabled, className, boxClassName, open } = props
  const field = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  const times = Array.from({ length: Math.ceil(1440 / step) }, (_, i) => hhmm(i * step))
  const slots = value && !times.includes(value) ? [...times, value].toSorted() : times
  return (
    <I18nProvider locale={locale}>
      <Layer field={field}>
        <div ref={field} className={className} data-value={value}>
          <AriaTimeField
            {...names(props)}
            className="contents"
            value={timeOf(value)}
            onChange={(next) => onChange(next ? next.toString().slice(0, 5) : '')}
            hourCycle={24}
            shouldForceLeadingZeros
            isRequired={required === true}
            isDisabled={disabled === true}
          >
            {label === undefined ? null : <Label>{label}</Label>}
            <div className={`${BOX} ${boxClassName ?? ''}`} data-disabled={disabled ? '' : undefined}>
              <DateInput className="flex min-w-0">
                {(segment) => <DateSegment segment={segment} className={SEGMENT} />}
              </DateInput>
              <DialogTrigger isOpen={shown} onOpenChange={setShown}>
                <Button aria-label={open} className={OPEN} isDisabled={disabled === true}>
                  <Clock size={16} aria-hidden="true" />
                </Button>
                <Popover placement="bottom end" className={`${PANEL} w-28 p-1`}>
                  <Dialog aria-label={open} className="outline-none">
                    <ListBox
                      aria-label={open}
                      // oxlint-disable-next-line jsx-a11y/no-autofocus -- the list was opened to pick from: the chosen time takes the focus and comes into view
                      autoFocus
                      selectionMode="single"
                      selectedKeys={value ? [value] : []}
                      onSelectionChange={(keys) => {
                        if (keys === 'all') return
                        const [picked] = [...keys]
                        if (typeof picked === 'string') onChange(picked)
                        setShown(false)
                      }}
                      // React Aria sets the popover's own max-height inline, so the list holds the height.
                      className="max-h-64 overflow-y-auto outline-none"
                    >
                      {slots.map((slot) => (
                        <ListBoxItem key={slot} id={slot} className={SLOT}>
                          {slot}
                        </ListBoxItem>
                      ))}
                    </ListBox>
                  </Dialog>
                </Popover>
              </DialogTrigger>
            </div>
          </AriaTimeField>
        </div>
      </Layer>
    </I18nProvider>
  )
}
