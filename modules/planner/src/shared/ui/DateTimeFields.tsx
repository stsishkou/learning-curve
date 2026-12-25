import { m } from '@lc/i18n/messages'
import { getLocale } from '@lc/i18n/runtime'
import {
  DateField as KitDateField,
  MonthPicker as KitMonthPicker,
  TimeField as KitTimeField,
  type DateFieldProps,
  type DateNames,
  type MonthPickerProps,
  type TimeFieldProps,
} from '@lc/ui'

const names = (): DateNames => ({
  open: m.date_open_calendar(),
  previous: m.date_previous_month(),
  next: m.date_next_month(),
})

/** The kit's date field in the planner's language: `YYYY-MM-DD` in and out. */
export function DateField(props: Omit<DateFieldProps, 'locale' | 'names'>) {
  return <KitDateField {...props} locale={getLocale()} names={names()} />
}

/** The kit's time field in the planner's language: `HH:MM` in and out, on a 24-hour clock. */
export function TimeField(props: Omit<TimeFieldProps, 'locale' | 'open'>) {
  return <KitTimeField {...props} locale={getLocale()} open={m.time_open_list()} />
}

/** A button that opens a month in the planner's language to pick a day from. */
export function MonthPicker(props: Omit<MonthPickerProps, 'locale' | 'names'>) {
  return <KitMonthPicker {...props} locale={getLocale()} names={names()} />
}
