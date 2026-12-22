import { m } from '@lc/i18n/messages'
import { isSession, parseLocal, planWithDay, slideMoves, type Plan, type PlanChange } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { RebalanceAnswer, RebalanceReport } from '@lc/plan-domain/rebalance'
import { dateTimeField, findDateTimeField, queryDateTimeField, typeDateTime } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { daysText, type Rebalance } from '../../../shared/ui'
import { DaysOffDialog } from './DaysOffDialog'

const NOW = parseLocal('2026-11-23T09:00')
const open = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && e.start >= '2026-11-24'))
const day = open.start.slice(0, 10)
const course = itemAt(fixturePlan.calendars.filter((c) => c.id === open.calendar))

const withDays: Plan = {
  ...fixturePlan,
  meta: {
    ...fixturePlan.meta,
    days: [
      { id: 'day-old', kind: 'sick', from: '2026-11-10', to: '2026-11-12' },
      { id: 'day-trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-18', name: 'Trip' },
      { id: 'day-pay', kind: 'note', from: '2026-12-05', name: 'Payday' },
    ],
  },
}

const meta = {
  title: 'Planner/Features/DaysOffDialog',
  component: DaysOffDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 640 } } },
  args: { plan: withDays, open: true, now: NOW, onApply: fn(async () => {}), onClose: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof DaysOffDialog>

export default meta
type Story = StoryObj<typeof meta>

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)

/** From the list to the form of new days: the two are never on screen together. */
const begin = async (canvasElement: HTMLElement) =>
  userEvent.click(await bodyOf(canvasElement).findByRole('button', { name: m.days_off_new() }))

/** A host whose re-balance slides the course's sessions past the days, reporting `over` */
const sliding =
  (over: Partial<RebalanceReport> = {}): Rebalance =>
  (plan, request) => {
    const moves = slideMoves(plan, { from: request.from, calendars: [request.calendar] })
    const answer: RebalanceAnswer = {
      moves,
      report: {
        finish: '2027-01-20',
        finishBefore: '2027-01-19',
        deadline: null,
        peakWeek: 11,
        peakWeekBefore: 11,
        peakDay: 2,
        overWeeks: [],
        moved: moves.length,
        late: 0,
        lateBefore: 0,
        unplaced: 0,
        provenBest: true,
        reasons: [],
        causes: Object.fromEntries(moves.map((move) => [move.uid, 'day-off'])),
        ...over,
      },
    }
    return Promise.resolve(answer)
  }
const rebalanceChoice = (canvasElement: HTMLElement) =>
  bodyOf(canvasElement).findByRole('radio', { name: m.day_off_ask_rebalance() })

/** Days ahead are listed with their kind; the ones that passed are folded away. */
export const ListsDaysAheadAndFoldsThePast: Story = {
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    const trip = await body.findByText('Trip')
    // The dialog fades in.
    await waitFor(() => expect(trip).toBeVisible())
    await expect(body.getByText(m.days_off_earlier({ count: 1 }))).toBeVisible()
  },
}

/** What the pencils of a list are called, row by row: «Изменить: <title>» without the days */
const pencils = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((row) => within(row).getAllByRole('button')[0]?.getAttribute('aria-label')?.split(', ')[0])
const pencilOf = (title: string) => m.days_off_change({ name: title })

/**
 * The days still ahead come by the next day each covers, soonest first, so one under way and a repeat's next turn
 * lead; the ones that ended are folded away, the latest first.
 */
export const ListsTheDaysByDate: Story = {
  args: {
    plan: {
      ...fixturePlan,
      meta: {
        ...fixturePlan.meta,
        days: [
          { id: 'day-feast', kind: 'holiday', from: '2027-01-07', name: 'Рождество' },
          { id: 'day-old', kind: 'off', from: '2026-10-01', name: 'Old' },
          {
            id: 'day-clinic',
            kind: 'off',
            from: '2026-09-04',
            name: 'Clinic',
            repeat: { weeks: 8, until: '2027-03-01' },
          },
          { id: 'day-pay', kind: 'note', from: '2026-12-05', name: 'Payday' },
          { id: 'day-sick', kind: 'sick', from: '2026-11-10', to: '2026-11-12', name: 'Flu' },
          { id: 'day-trip', kind: 'vacation', from: '2026-11-20', to: '2026-11-25', name: 'Trip' },
          { id: 'day-recent', kind: 'off', from: '2026-11-16', name: 'Recent' },
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(await body.findByText(m.days_off_earlier({ count: 3 })))
    const [ahead, earlier] = body.getAllByRole('list')
    if (!ahead || !earlier) throw new Error('Two lists expected')
    await expect(pencils(ahead)).toEqual(['Trip', 'Payday', 'Clinic', 'Рождество'].map(pencilOf))
    await expect(pencils(earlier)).toEqual(['Recent', 'Flu', 'Old'].map(pencilOf))
  },
}

/** The hint says what the days do, that a pause of one course is set elsewhere, and where the days show. */
export const TheHintSaysWhereTheDaysShow: Story = {
  args: {
    plan: {
      ...withDays,
      calendars: withDays.calendars.map((c) => (c.system ? { ...c, name: 'Моё время' } : c)),
    },
  },
  play: async ({ canvasElement }) => {
    const hint = await bodyOf(canvasElement).findByText(m.days_off_hint({ calendar: 'Моё время' }))
    await waitFor(() => expect(hint).toBeVisible())
  },
}

/** The line under a row's title, found by the start of the name its pencil is called by */
async function lineUnder(canvasElement: HTMLElement, title: string, line: string) {
  const pencil = await bodyOf(canvasElement).findByRole('button', {
    name: new RegExp(`^${m.days_off_change({ name: `${title},` })}`),
  })
  const row = pencil.closest('li')
  if (!row) throw new Error(`No row for ${title}`)
  return within(row).getByText(line)
}

/**
 * Under its title a row says its kind, unless the title already is the kind, and what it does to study: «Можно
 * учиться» where study may happen, by the entry's own switch or its kind's in Settings, else that it keeps study off.
 */
export const EachRowSaysWhatItDoesToStudy: Story = {
  args: {
    plan: {
      ...fixturePlan,
      meta: {
        ...fixturePlan.meta,
        days: [
          { id: 'day-eve', kind: 'note', from: '2026-12-31', name: 'Канун Нового года' },
          { id: 'day-mark', kind: 'note', from: '2026-12-05' },
          { id: 'day-trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-18', name: 'Trip', study: true },
          { id: 'day-rest', kind: 'vacation', from: '2027-01-11', to: '2027-01-15', name: 'Отпуск' },
          { id: 'day-dacha', kind: 'off', from: '2026-12-22', name: 'Dacha' },
          { id: 'day-sick', kind: 'sick', from: '2026-12-23' },
          { id: 'day-feast', kind: 'holiday', from: '2027-01-07' },
        ],
        away: { holiday: { dayOff: true, study: true } },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const study = m.away_study()
    const none = m.days_off_no_study()
    const eve = await lineUnder(canvasElement, 'Канун Нового года', `${m.day_kind_note()} · ${study}`)
    // The dialog fades in.
    await waitFor(() => expect(eve).toBeVisible())
    await expect(await lineUnder(canvasElement, m.day_kind_note(), study)).toBeVisible()
    await expect(await lineUnder(canvasElement, 'Trip', `${m.day_kind_vacation()} · ${study}`)).toBeVisible()
    await expect(await lineUnder(canvasElement, 'Отпуск', none)).toBeVisible()
    await expect(await lineUnder(canvasElement, 'Dacha', `${m.day_kind_off()} · ${none}`)).toBeVisible()
    await expect(await lineUnder(canvasElement, m.day_kind_sick(), none)).toBeVisible()
    await expect(await lineUnder(canvasElement, m.day_kind_holiday(), study)).toBeVisible()
  },
}

/** A plan nobody set a day in still lists its own holidays, and one of them can be taken away. */
export const ThePlansOwnHolidaysCanBeRemoved: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    const [remove] = await body.findAllByRole('button', {
      name: new RegExp(`^${m.days_off_remove({ name: m.day_kind_holiday() })}`),
    })
    if (!remove) throw new Error('No holiday to remove')
    await userEvent.click(remove)
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'day.remove', id: `holiday-${itemAt(fixturePlan.meta.holidays)}` },
    ])
  },
}

/** A vacation holds for every calendar: there is no course to pick, a pause is the course's own (Calendars). */
export const AVacationHoldsForEveryCalendar: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await userEvent.click(await body.findByRole('radio', { name: m.day_kind_vacation() }))
    await typeDateTime(dateTimeField(document.body, m.days_off_from()), '2026-12-14')
    await typeDateTime(dateTimeField(document.body, m.days_off_to()), '2026-12-16')
    await userEvent.type(body.getByLabelText(m.days_off_name()), 'Trip')
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'day.save',
        entry: { kind: 'vacation', from: '2026-12-14', to: '2026-12-16', name: 'Trip' },
      }),
    ])
  },
}

/** Before anything is stored, the form says how many open sessions sit on the chosen days. A label never asks. */
export const SaysHowManySessionsAreOnTheDays: Story = {
  args: { plan: fixturePlan },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await expect(await body.findByRole('status')).toHaveTextContent(/\d/)
    await userEvent.click(body.getByRole('radio', { name: m.day_kind_note() }))
    await expect(body.queryByRole('status')).toBeNull()
  },
}

/**
 * A day off over open sessions asks what to do with them. Where the host cannot re-balance, sliding is chosen: the
 * entry and the slide go together.
 */
export const SlidesTheSessionsPastTheDay: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await expect(await body.findByRole('radio', { name: new RegExp(m.days_off_slide()) })).toBeChecked()
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'day.save', entry: { kind: 'off', from: day }, slide: true },
    ])
  },
}

const deadlineDay = itemAt(
  fixturePlan.events.filter((e) => e.kind === 'milestone' && e.calendar === open.calendar),
).start.slice(0, 10)
const lastBefore = itemAt(
  fixturePlan.events
    .filter((e) => e.calendar === open.calendar && isSession(e) && !e.done && e.start.slice(0, 10) <= deadlineDay)
    .toSorted((a, b) => b.start.localeCompare(a.start)),
).start.slice(0, 10)

/**
 * Where the host can re-balance, re-balancing the courses from that day comes first and is chosen, with what it costs
 * before anything is stored; Add sends the days and the moves as one change.
 */
const applied = fn((_changes: PlanChange[]) => Promise.resolve())
export const ReBalancesFromThatDayFirst: Story = {
  args: { plan: fixturePlan, rebalance: fn(sliding()), onApply: applied },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await expect(await rebalanceChoice(canvasElement)).toBeChecked()
    await userEvent.click(await body.findByText(m.day_off_ask_what_moves()))
    await expect(args.rebalance).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ calendar: open.calendar, from: day }),
    )
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await waitFor(() => expect(applied).toHaveBeenCalled())
    const [save] = applied.mock.lastCall?.[0] ?? []
    await expect(save).toMatchObject({ type: 'day.save', entry: { kind: 'off', from: day } })
    await expect(save?.type === 'day.save' ? save.moves?.map((move) => move.uid) : []).toContain(open.uid)
  },
}

/**
 * A screen reader hears the count once, as the name of the choices, and each choice's short hint: never the list of
 * moves opened under it.
 */
export const TheAskIsReadOnce: Story = {
  args: { plan: fixturePlan, rebalance: fn(sliding()) },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    const status = await body.findByRole('status')
    const count = status.textContent
    await expect(body.getAllByText(count)).toHaveLength(1)
    // The dialog fades in from the first frame after it opens: typing can be over before that frame comes.
    await waitFor(() => expect(body.getByRole('group', { name: count })).toBeVisible())
    await userEvent.click(await body.findByText(m.day_off_ask_what_moves()))
    const choice = await rebalanceChoice(canvasElement)
    const described = (choice.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => canvasElement.ownerDocument.getElementById(id)?.textContent ?? '')
      .join(' ')
    await expect(described).toContain(m.day_off_ask_moves({ count: 1 }).split(' ')[0] ?? '')
    await expect(described).not.toContain(m.day_off_ask_what_moves())
  },
}

/** While the re-balance is worked out the form says which course it is on, and Add waits for it. */
export const WaitsWhileTheReBalanceIsWorkedOut: Story = {
  args: { plan: fixturePlan, rebalance: fn(async () => new Promise<RebalanceAnswer>(() => {})) },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await body.findByText(m.day_off_ask_working({ name: course.name, index: 1, count: 1 }))
    await expect(body.getByRole('button', { name: m.add() })).toBeDisabled()
  },
}

/** A re-balance with no room for every session cannot be chosen: it says so, and sliding is chosen instead. */
export const NoRoomSlidesInstead: Story = {
  args: { plan: fixturePlan, rebalance: fn(sliding({ unplaced: 2 })) },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await body.findByText(m.day_off_ask_no_room({ count: 2 }))
    await expect(await rebalanceChoice(canvasElement)).toBeDisabled()
    await expect(body.getByRole('radio', { name: new RegExp(m.days_off_slide()) })).toBeChecked()
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'day.save', entry: { kind: 'off', from: day }, slide: true },
    ])
  },
}

/** A re-balance the host could not work out says why, and sliding is chosen instead. */
export const AFailedReBalanceSlidesInstead: Story = {
  args: { plan: fixturePlan, rebalance: fn(async () => Promise.reject(new Error('solver is busy'))) },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await body.findByText(m.day_off_ask_failed({ reason: 'solver is busy' }))
    await expect(body.getByRole('radio', { name: new RegExp(m.days_off_slide()) })).toBeChecked()
  },
}

/** A slide that would carry a course past its deadline says so beside it. */
export const WarnsWhenTheSlideIsLate: Story = {
  args: { plan: fixturePlan, rebalance: fn(sliding()) },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), lastBefore)
    await waitFor(() => expect(canvasElement.ownerDocument.querySelector('[data-late]')).not.toBeNull())
    await waitFor(() => expect(body.getByText(m.days_off_slide_late({ name: course.name }))).toBeVisible())
  },
}

/** Changing only the name of days already kept off asks nothing: their sessions were asked about when they were set. */
export const ANameOnlyChangeAsksNothing: Story = {
  args: { plan: planWithDay(fixturePlan, { id: 'day-x', kind: 'off', from: day }), rebalance: fn(sliding()) },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(
      await body.findByRole('button', { name: new RegExp(`^${m.days_off_change({ name: m.day_kind_off() })}`) }),
    )
    await userEvent.type(body.getByLabelText(m.days_off_name()), 'Dacha')
    await expect(body.queryByRole('status')).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'day.save', entry: { id: 'day-x', kind: 'off', from: day, name: 'Dacha' } },
    ])
    await expect(args.rebalance).not.toHaveBeenCalled()
  },
}

/**
 * The days a week's budget leaves out are part of what a re-balance is worked out on: turning «Считается выходным»
 * off asks again.
 */
const counted = fn(sliding())
export const ADayOffSwitchAsksAgain: Story = {
  args: { plan: fixturePlan, rebalance: counted },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await waitFor(() => expect(counted).toHaveBeenCalled())
    const asked = counted.mock.calls.length
    await userEvent.click(body.getByRole('checkbox', { name: m.away_day_off() }))
    await waitFor(() => expect(counted.mock.calls.length).toBeGreaterThan(asked))
  },
}

const laterDay = itemAt(
  fixturePlan.events.filter(
    (e) => isSession(e) && !e.done && e.calendar === open.calendar && e.start.slice(0, 10) > day,
  ),
).start.slice(0, 10)

/** Leaving the sessions is chosen for the days it was chosen on: other days ask afresh, re-balancing first. */
export const OtherDaysAskAfresh: Story = {
  args: { plan: fixturePlan, rebalance: fn(sliding()) },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await userEvent.click(await body.findByRole('radio', { name: new RegExp(m.days_off_leave()) }))
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), laterDay)
    await waitFor(async () => expect(await rebalanceChoice(canvasElement)).toBeChecked())
  },
}

/** Leaving them is one press away, and then only the entry is stored. */
export const LeavesTheSessionsWhenAsked: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await userEvent.click(await body.findByRole('radio', { name: new RegExp(m.days_off_leave()) }))
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'day.save', entry: { kind: 'off', from: day } }])
  },
}

/** A row opens its entry in the form, and Save stores it under the same id. */
export const ChangesAnEntryInPlace: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(
      await body.findByRole('button', { name: new RegExp(`^${m.days_off_change({ name: 'Trip' })}`) }),
    )
    await userEvent.click(body.getByRole('radio', { name: m.day_kind_sick() }))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'day.save',
        entry: { id: 'day-trip', kind: 'sick', from: '2026-12-14', to: '2026-12-18', name: 'Trip' },
      }),
    ])
  },
}

/**
 * Opened for a day, the dialog is about the one entry that covers it; pressing a row opens that entry the same way.
 * The list is not on screen with the form, «Все дни» goes back to it, and the form's Remove takes the entry away.
 */
export const OpensTheEntryOfItsDay: Story = {
  args: { day: '2026-12-15' },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    const heading = await body.findByRole('heading', { name: new RegExp(`^${m.days_off_changing({ name: 'Trip' })}`) })
    await waitFor(() => expect(heading).toBeVisible())
    await expect(body.getByRole('radio', { name: m.day_kind_vacation() })).toBeChecked()
    await expect(body.queryByText('Payday')).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.days_off_back() }))
    await expect(body.queryByRole('radio', { name: m.day_kind_vacation() })).toBeNull()
    await userEvent.click(body.getByRole('button', { name: new RegExp(`^${m.days_off_change({ name: 'Payday' })}`) }))
    await expect(await body.findByRole('radio', { name: m.day_kind_note() })).toBeChecked()
    await userEvent.click(body.getByRole('button', { name: new RegExp(`^${m.days_off_remove({ name: 'Payday' })}`) }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'day.remove', id: 'day-pay' }])
  },
}

/**
 * A change that lets study back onto a day says so before it is stored, and once stored the list says which days
 * opened, that no session moved, and offers the re-balance from that day.
 */
export const OpeningADayOffersTheReBalance: Story = {
  args: {
    plan: planWithDay(fixturePlan, { id: 'day-x', kind: 'off', from: day }),
    opened: { days: daysText([day]), count: 1, onRebalance: fn() },
  },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    const offer = await body.findByText(m.opened_offer({ days: daysText([day]), count: 1 }))
    await waitFor(() => expect(offer).toBeVisible())
    await userEvent.click(body.getByRole('button', { name: m.opened_offer_rebalance() }))
    await expect(args.opened?.onRebalance).toHaveBeenCalled()
    await userEvent.click(
      body.getByRole('button', { name: new RegExp(`^${m.days_off_change({ name: m.day_kind_off() })}`) }),
    )
    await expect(body.queryByText(m.days_off_opens({ days: daysText([day]) }))).toBeNull()
    await userEvent.click(await body.findByRole('checkbox', { name: m.away_study() }))
    await expect(await body.findByText(m.days_off_opens({ days: daysText([day]) }))).toBeVisible()
  },
}

/** Without the right to change the plan the list is read only. */
export const ReadOnly: Story = {
  render: (args) => <DaysOffDialog {...args} onApply={undefined} />,
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await body.findByText('Trip')
    await expect(body.queryByRole('button', { name: m.add() })).toBeNull()
    await expect(body.queryByRole('button', { name: m.days_off_new() })).toBeNull()
  },
}

/** Asked for from the form of an event, the dialog opens as that kind of time away on those days. */
export const OpensAsTheTimeAwayAskedFor: Story = {
  args: { day: '2026-12-14', preset: { kind: 'sick', to: '2026-12-16' } },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await waitFor(() => expect(dateTimeField(document.body, m.days_off_from())).toBeVisible())
    await expect(body.getByRole('radio', { name: m.day_kind_sick() })).toBeChecked()
    await expect(dateTimeField(document.body, m.days_off_from())).toHaveAttribute('data-value', '2026-12-14')
    await expect(dateTimeField(document.body, m.days_off_to())).toHaveAttribute('data-value', '2026-12-16')
  },
}

/** Every second Friday off: the days come back every few weeks until a last day, as one entry. */
export const DaysThatComeBack: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), '2027-03-05')
    await expect(queryDateTimeField(document.body, m.days_off_repeat_until())).toBeNull()
    await userEvent.selectOptions(body.getByLabelText(m.days_off_repeat()), '2')
    await typeDateTime(dateTimeField(document.body, m.days_off_repeat_until()), '2027-04-30')
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'day.save',
        entry: { kind: 'off', from: '2027-03-05', repeat: { weeks: 2, until: '2027-04-30' } },
      }),
    ])
  },
}

/** A repeat whose last day is not after its first is refused with the reason, and nothing is sent. */
export const ARepeatNeedsItsLastDay: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), '2027-03-05')
    await userEvent.selectOptions(body.getByLabelText(m.days_off_repeat()), '1')
    await typeDateTime(dateTimeField(document.body, m.days_off_repeat_until()), '2027-03-05')
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(await body.findByRole('alert')).toHaveTextContent(m.days_off_error_repeat())
    await expect(args.onApply).not.toHaveBeenCalled()
  },
}

/**
 * On a phone the dialog never scrolls sideways, however long a day's name: the form's fields take one column, and
 * the footer's filled action is at the right, «Отметить дни» beside Close on the list and Add beside Cancel in the
 * form, while the import is a link at the head of the list.
 */
export const FitsAPhoneWithAddInTheFooter: Story = {
  args: {
    onImport: fn(),
    plan: {
      ...withDays,
      meta: {
        ...withDays.meta,
        days: [
          ...(withDays.meta.days ?? []),
          { id: 'day-long', kind: 'holiday', from: '2026-12-25', name: 'Рождество (католическое), день второй' },
        ],
      },
    },
  },
  parameters: {
    viewport: { options: { phone: { name: 'Phone', styles: { width: '375px', height: '812px' }, type: 'mobile' } } },
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  play: async ({ args, canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const body = bodyOf(canvasElement)
    await expect(window.innerWidth).toBeLessThan(400)
    const foot = doc.querySelector<HTMLElement>('[data-modal-foot]')
    if (!foot) throw new Error('The dialog has no footer')
    const start = await body.findByRole('button', { name: m.days_off_new() })
    await waitFor(() => expect(start).toBeVisible())
    await expect(foot.lastElementChild).toBe(start)
    await expect(within(foot).getByRole('button', { name: m.close() })).toBeVisible()
    const importLink = body.getByRole('button', { name: m.away_import() })
    await expect(foot.contains(importLink)).toBe(false)
    await userEvent.click(importLink)
    await expect(args.onImport).toHaveBeenCalled()
    await userEvent.click(start)
    const add = await body.findByRole('button', { name: m.add() })
    const dialog = doc.querySelector('dialog')
    const scroller = doc.querySelector<HTMLElement>('[data-modal-scroll]')
    await expect(dialog?.scrollWidth ?? Infinity).toBeLessThanOrEqual(dialog?.clientWidth ?? 0)
    await expect(scroller?.scrollWidth ?? Infinity).toBeLessThanOrEqual(scroller?.clientWidth ?? 0)
    await expect(scroller?.scrollLeft).toBe(0)
    const boxOf = (name: string) =>
      body.getAllByRole('group', { name: (text) => text.startsWith(name) })[0]?.getBoundingClientRect()
    await expect(boxOf(m.days_off_to())?.top ?? 0).toBeGreaterThanOrEqual(boxOf(m.days_off_from())?.bottom ?? 1)
    await expect(foot.lastElementChild).toBe(add)
    await expect(within(foot).getByRole('button', { name: m.cancel() })).toBeVisible()
  },
}

/** An entry may say otherwise than its kind: a vacation where study may happen keeps that switch as its own. */
export const AnEntryKeepsItsOwnSwitches: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await begin(canvasElement)
    await userEvent.click(await body.findByRole('radio', { name: m.day_kind_vacation() }))
    await typeDateTime(dateTimeField(document.body, m.days_off_from()), '2026-12-14')
    await expect(body.getByRole('checkbox', { name: m.away_day_off() })).toBeChecked()
    await userEvent.click(body.getByRole('checkbox', { name: m.away_study() }))
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'day.save', entry: { kind: 'vacation', from: '2026-12-14', study: true } }),
    ])
  },
}
