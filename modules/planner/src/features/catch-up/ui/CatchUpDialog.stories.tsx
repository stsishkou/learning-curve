import { m } from '@lc/i18n/messages'
import { DAY, startOfDay, parseLocal, type Plan } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { CatchUpDialog } from './CatchUpDialog'

/** The fixture with the sessions of the last `days` days not done, as after time off. */
const behind = (days: number): Plan => ({
  ...fixturePlan,
  events: fixturePlan.events.map((e) => {
    const { done: _done, ...open } = e
    return e.done && parseLocal(e.start) >= startOfDay(fixtureNow) - days * DAY ? open : e
  }),
})

const meta = {
  title: 'Planner/Features/CatchUpDialog',
  component: CatchUpDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 640 } } },
  args: {
    plan: behind(3),
    open: true,
    now: fixtureNow,
    onChange: fn(async () => {}),
    onShift: fn(),
    onClose: fn(),
  },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof CatchUpDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Three days were missed: the scenarios are compared by the end of the plan, the deadline and the heaviest week. */
export const AFewDaysBehind: Story = {}

/** Two weeks behind: pushing the plan back now runs past the certificate deadline. */
export const TwoWeeksBehind: Story = { args: { plan: behind(14) } }

/** Nothing is missed: only "leave as it is" is listed and there is nothing to apply. */
export const NothingMissed: Story = { args: { plan: fixturePlan } }

function TicksBesideIt(args: ComponentProps<typeof CatchUpDialog>) {
  const [ticks, setTicks] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setTicks(ticks + 1)}>
        Tick {ticks}
      </button>
      <CatchUpDialog {...args} now={fixtureNow + ticks * 60_000} />
    </>
  )
}

/** The page around the dialog re-renders all the time, as the clock ticks: the open dialog must stay as it is. */
export const SurvivesItsParentRendering: Story = {
  render: (args) => <TicksBesideIt {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByRole('dialog')
    await userEvent.click(body.getByRole('button', { name: /^Tick/ }))
    await expect(await body.findByRole('button', { name: 'Tick 1' })).toBeVisible()
    // The dialog grows in: it is not visible until the animation is done.
    await waitFor(() => expect(body.getByRole('dialog', { name: m.catchup_title() })).toBeVisible())
  },
}
