import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { DateField, TimeField } from './date-time'
import { FIELD } from './field'
import { Modal } from './modal'
import { dateTimeField, typeDateTime } from './testing'

const meta = { title: 'UI kit/Date and time' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const WORDS = {
  ru: { open: 'Открыть календарь', time: 'Выбрать время', previous: 'Предыдущий месяц', next: 'Следующий месяц' },
  en: { open: 'Open the calendar', time: 'Choose a time', previous: 'Previous month', next: 'Next month' },
  es: { open: 'Abrir el calendario', time: 'Elegir la hora', previous: 'Mes anterior', next: 'Mes siguiente' },
}
type Lang = keyof typeof WORDS

function Fields({ lang, min }: { lang: Lang; min?: string }) {
  const words = WORDS[lang]
  const [date, setDate] = useState('2026-12-09')
  const [time, setTime] = useState('19:30')
  return (
    <section className="grid content-start gap-3" aria-label={lang}>
      <DateField
        className={FIELD}
        label={`Date ${lang}`}
        locale={lang}
        value={date}
        onChange={setDate}
        min={min}
        names={words}
      />
      <TimeField
        className={FIELD}
        label={`Time ${lang}`}
        locale={lang}
        value={time}
        onChange={setTime}
        open={words.time}
      />
      <output data-testid={`state-${lang}`} className="text-[12px] text-muted">
        {date} {time}
      </output>
    </section>
  )
}

/** The same fields in the planner's three languages: the parts' order follows the language, the clock runs to 24. */
export const Languages: Story = {
  render: () => (
    <div className="grid max-w-[720px] grid-cols-3 gap-6">
      <Fields lang="ru" />
      <Fields lang="en" />
      <Fields lang="es" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(canvasElement.querySelector('[data-type="dayPeriod"]')).toBeNull()
    const order = (lang: Lang) =>
      [...dateTimeField(canvasElement, `Date ${lang}`).querySelectorAll('[role="spinbutton"]')].map((part) =>
        part.getAttribute('data-type'),
      )
    await expect(order('ru')).toEqual(['day', 'month', 'year'])
    await expect(order('en')).toEqual(['month', 'day', 'year'])
    for (const [lang, monday] of [
      ['ru', /пн/i],
      ['en', /mon/i],
      ['es', /lun/i],
    ] as const) {
      await userEvent.click(within(dateTimeField(canvasElement, `Date ${lang}`)).getByRole('button'))
      const grid = await within(document.body).findByRole('grid')
      await expect(grid.querySelector('th')?.textContent).toMatch(monday)
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(within(document.body).queryByRole('grid')).toBeNull())
    }
    await expect(page.getByTestId('state-ru')).toHaveTextContent('2026-12-09 19:30')
  },
}

/** A date and a time typed part by part, and a day picked in the month: strings come out. */
export const TypedAndPicked: Story = {
  render: () => <Fields lang="ru" />,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const date = dateTimeField(canvasElement, 'Date ru')
    await typeDateTime(date, '2027-01-04')
    await typeDateTime(dateTimeField(canvasElement, 'Time ru'), '07:05')
    await expect(page.getByTestId('state-ru')).toHaveTextContent('2027-01-04 07:05')
    await userEvent.click(within(date).getByRole('button'))
    const grid = await within(document.body).findByRole('grid')
    await expect(within(document.body).getByRole('heading', { level: 2 })).toHaveTextContent(/^январь 2027/)
    await userEvent.click(within(grid).getByText('15'))
    await waitFor(() => expect(page.getByTestId('state-ru')).toHaveTextContent('2027-01-15 07:05'))
  },
}

/** The clock's list offers every quarter hour, with the chosen time in view, and a time off the step joins it. */
export const TimeList: Story = {
  render: () => <Fields lang="ru" />,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const time = dateTimeField(canvasElement, 'Time ru')
    await userEvent.click(within(time).getByRole('button', { name: WORDS.ru.time }))
    const chosen = await within(document.body).findByRole('option', { name: '19:30' })
    await expect(chosen).toHaveAttribute('aria-selected', 'true')
    await expect(within(document.body).getAllByRole('option')).toHaveLength(96)
    await userEvent.click(within(document.body).getByRole('option', { name: '20:45' }))
    await waitFor(() => expect(page.getByTestId('state-ru')).toHaveTextContent('20:45'))
    await typeDateTime(time, '20:50')
    await userEvent.click(within(time).getByRole('button', { name: WORDS.ru.time }))
    await expect(await within(document.body).findByRole('option', { name: '20:50' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  },
}

/** A day before the first allowed one cannot be picked. */
export const FirstAllowedDay: Story = {
  render: () => <Fields lang="ru" min="2026-12-07" />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(dateTimeField(canvasElement, 'Date ru')).getByRole('button'))
    const grid = await within(document.body).findByRole('grid')
    await expect(within(grid).getByText('6').closest('[role="button"]')).toHaveAttribute('aria-disabled', 'true')
    await expect(within(grid).getByText('7').closest('[role="button"]')).not.toHaveAttribute('aria-disabled')
  },
}

/** Inside the kit's modal <dialog>: the month and the list open whole, on top of it. */
export const InsideTheModal: Story = {
  parameters: { dialog: true },
  render: () => (
    <Modal open onClose={() => undefined} title="Новое событие" closeLabel="Закрыть">
      <Fields lang="ru" />
    </Modal>
  ),
  play: async () => {
    const body = within(document.body)
    await userEvent.click(within(dateTimeField(document.body, 'Date ru')).getByRole('button'))
    const grid = await body.findByRole('grid')
    const cell = within(grid).getByText('20')
    const box = cell.getBoundingClientRect()
    await expect(grid.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))).toBe(
      true,
    )
    await userEvent.click(cell)
    await waitFor(() => expect(body.getByTestId('state-ru')).toHaveTextContent('2026-12-20'))
    await userEvent.click(body.getByRole('button', { name: WORDS.ru.time }))
    const option = await body.findByRole('option', { name: '19:30' })
    const at = option.getBoundingClientRect()
    await expect(option.contains(document.elementFromPoint(at.left + 4, at.top + at.height / 2))).toBe(true)
  },
}
