import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { Button } from './button'
import { PAGE_TITLE, PageHeading } from './page-heading'
import { Segmented } from './segmented'

const meta = {
  title: 'UI kit/PageHeading',
  component: PageHeading,
  parameters: { layout: 'fullscreen' },
  args: { title: null },
  render: (args) => (
    <div className="px-3 pt-3.5 md:px-5 md:pt-5">
      <PageHeading {...args} />
    </div>
  ),
} satisfies Meta<typeof PageHeading>

export default meta
type Story = StoryObj<typeof meta>

const heading = (canvasElement: HTMLElement) => {
  const row = canvasElement.firstElementChild?.firstElementChild
  if (!(row instanceof HTMLElement)) throw new Error('The heading is not rendered')
  return row
}

/** The plan's name, one line about it and the page's own controls, which sit at the right edge of the row. */
export const Default: Story = {
  args: {
    title: <h2 className={PAGE_TITLE}>Study plan</h2>,
    summary: '151 events in 6 calendars, until 12 Jun',
    actions: <Button>Export</Button>,
  },
  play: async ({ canvasElement }) => {
    const action = within(canvasElement).getByRole('button', { name: 'Export' })
    await expect(within(canvasElement).getByRole('heading', { level: 2, name: 'Study plan' })).toBeVisible()
    await expect(action.getBoundingClientRect().right).toBe(heading(canvasElement).getBoundingClientRect().right)
  },
}

/** A long name and summary wrap onto more rows; the row never grows wider than the screen. */
export const Narrow: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: {
    title: <h2 className={PAGE_TITLE}>A study plan with a very long name that has to wrap</h2>,
    summary: '151 events in 6 calendars, until 12 June 2027',
    actions: <Button>Export</Button>,
  },
  play: async ({ canvasElement }) => {
    const row = heading(canvasElement)
    await expect(row.clientWidth).toBeLessThan(420)
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth)
  },
}

/**
 * A page's own controls may be taller than the name, as Progress's grouping switch is; they do not push the name
 * down, so it and the page under it sit where they do on a page without controls.
 */
export const ControlsDoNotMoveTheName: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  args: {
    title: <h2 className={PAGE_TITLE}>Study plan</h2>,
    summary: '151 events in 6 calendars, until 12 Jun',
    actions: (
      <div className="text-[0.8125rem]">
        <Segmented
          label="Group"
          value="course"
          options={[
            { value: 'course', label: 'By course' },
            { value: 'label', label: 'By label' },
          ]}
          onChange={() => {}}
        />
      </div>
    ),
  },
  play: async ({ canvasElement }) => {
    const row = heading(canvasElement)
    const name = within(canvasElement).getByRole('heading', { level: 2, name: 'Study plan' })
    const group = within(canvasElement).getByRole('group', { name: 'Group' })
    await expect(group.getBoundingClientRect().height).toBeGreaterThan(name.getBoundingClientRect().height)
    await expect(row.getBoundingClientRect().height).toBe(name.getBoundingClientRect().height)
  },
}
