import { m } from '@lc/i18n/messages'
import { windowsOn, WORK_DAYS, type StudyWindow } from '@lc/plan-domain'
import { dateTimeField, typeDateTime } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, within } from 'storybook/test'

import { StudyTimeEditor, studyTimeText, weekdayName } from './StudyTimeEditor'

/** The editor holding its own value, with the line the Reschedule dialog shows above it */
function Held(args: ComponentProps<typeof StudyTimeEditor>) {
  const [value, setValue] = useState<StudyWindow[]>(args.value)
  return (
    <div className="grid gap-3">
      <output>{studyTimeText(value)}</output>
      <StudyTimeEditor
        {...args}
        value={value}
        onChange={(next) => {
          setValue(next)
          args.onChange(next)
        }}
      />
    </div>
  )
}

const meta = {
  title: 'Planner/Shared/StudyTimeEditor',
  component: StudyTimeEditor,
  args: {
    value: windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' }),
    fallback: { from: '11:00', to: '14:00' },
    onChange: fn(),
  },
  render: (args) => <Held {...args} />,
  decorators: [
    (Story) => (
      <div className="w-[34rem] max-w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StudyTimeEditor>

export default meta
type Story = StoryObj<typeof meta>

/** One window a weekday, the weekend off. */
export const OneWindowADay: Story = {}

/** A morning, a lunch break and an evening on each weekday: study fitted around work. */
export const AroundWork: Story = {
  args: {
    value: WORK_DAYS.flatMap((day) => [
      { day, from: '07:00', to: '08:00' },
      { day, from: '12:30', to: '13:30' },
      { day, from: '20:00', to: '22:00' },
    ]),
  },
}

/** `Add` gives Monday an hour after its last window; removing it brings Monday back to one window. */
export const AddAndRemoveAWindow: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const monday = weekdayName(1)
    await userEvent.click(canvas.getByRole('button', { name: m.study_time_add_named({ day: monday }) }))
    await expect(args.onChange).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        { day: 1, from: '11:00', to: '14:00' },
        { day: 1, from: '15:00', to: '16:00' },
      ]),
    )
    await expect(canvas.getByRole('status')).toHaveTextContent(`${monday} 11:00–14:00 + 15:00–16:00`)
    await userEvent.click(
      canvas.getByRole('button', { name: m.study_time_remove({ day: monday, from: '15:00', to: '16:00' }) }),
    )
    await expect(canvas.getByRole('status')).toHaveTextContent(`${weekdayName(1)}–${weekdayName(5)} 11:00–14:00`)
    await expect(canvas.queryByRole('button', { name: /15:00–16:00/ })).toBeNull()
  },
}

/** Monday's hours typed as 22:00 to 01:00 run past midnight and say so; midnight itself is typed as 00:00. */
export const ANightWindowEndsTheNextDay: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const monday = weekdayName(1)
    const until = dateTimeField(canvasElement, m.study_time_to({ day: monday }))
    await typeDateTime(dateTimeField(canvasElement, m.study_time_from({ day: monday })), '22:00')
    await typeDateTime(until, '01:00')
    await expect(args.onChange).toHaveBeenLastCalledWith(
      expect.arrayContaining([{ day: 1, from: '22:00', to: '01:00' }]),
    )
    // React Aria puts the time chosen ahead of the field's own description.
    await expect(within(until).getByRole('group')).toHaveAccessibleDescription(
      new RegExp(`${m.study_time_next_day()}$`),
    )
    await expect(canvas.getByRole('status')).toHaveTextContent(`${monday} 22:00–01:00`)
    await typeDateTime(until, '00:00')
    await expect(args.onChange).toHaveBeenLastCalledWith(
      expect.arrayContaining([{ day: 1, from: '22:00', to: '24:00' }]),
    )
    await expect(until).toHaveAttribute('data-value', '00:00')
    await expect(canvas.queryByText(m.study_time_next_day())).toBeNull()
  },
}
