import { DAY } from '@lc/plan-domain'
import { fixtureBase } from '@lc/plan-domain/fixtures'
import { describe, expect, test } from 'vitest'

import {
  parseBusyAddress,
  parseBusyWindow,
  parseCalendarChoices,
  parseCalendarClient,
  parseConnection,
  parseChanges,
  parseChangesOver,
  parseCursor,
  parseFileRef,
  parseFileRename,
  parseFileSave,
  parseProposalIds,
  parseProvider,
  parseRebalanceInput,
} from './parse'

describe('parseChanges', () => {
  test.each([[[]], ['plan.rename'], [null], [{ type: 'plan.rename', title: 'X' }]])(
    'refuses %j: Changes are required',
    (input) => expect(() => parseChanges(input)).toThrow('Changes are required'),
  )

  test('reads each change, and refuses one that is not a change with its own message', () => {
    expect(parseChanges([{ type: 'plan.rename', title: ' X ' }])).toEqual([{ type: 'plan.rename', title: 'X' }])
    expect(() => parseChanges([{ type: 'plan.rename' }])).toThrow('title is required')
  })
})

describe('parseChangesOver', () => {
  test('reads the changes and the revision they were worked out over', () => {
    expect(parseChangesOver({ changes: [{ type: 'plan.rename', title: 'X' }], over: 'r1' })).toEqual({
      changes: [{ type: 'plan.rename', title: 'X' }],
      over: 'r1',
    })
  })

  test.each([[{ changes: [{ type: 'plan.rename', title: 'X' }] }], [{ changes: [], over: 'r1' }], [null]])(
    'refuses %j',
    (input) => expect(() => parseChangesOver(input)).toThrow(/required/),
  )
})

describe('parseCursor', () => {
  test.each([[-1], [1.5], ['2'], [null]])('refuses %j: A step is required', (input) =>
    expect(() => parseCursor(input)).toThrow('A step is required'),
  )

  test('reads a step', () => {
    expect(parseCursor(0)).toBe(0)
    expect(parseCursor(3)).toBe(3)
  })
})

describe('parseBusyWindow', () => {
  test.each([[null], [3], [{ from: 0 }], [{ to: 1 }]])('refuses %j: A window is required', (input) =>
    expect(() => parseBusyWindow(input)).toThrow('A window is required'),
  )

  test.each([[{ from: 5, to: 5 }], [{ from: 0, to: 62 * DAY + 1 }], [{ from: '0', to: 1 }], [{ from: 2, to: 1 }]])(
    'refuses %j: A window of at most two months is required',
    (input) => expect(() => parseBusyWindow(input)).toThrow('A window of at most two months is required'),
  )

  test('reads a window of up to 62 days', () => {
    expect(parseBusyWindow({ from: 0, to: 62 * DAY })).toEqual({ from: 0, to: 62 * DAY })
  })
})

describe('parseBusyAddress', () => {
  test.each([['http://cal.example/a.ics'], ['not an address'], [42], [undefined]])(
    'refuses %j: An https or webcal address of an iCal file is required',
    (input) => expect(() => parseBusyAddress(input)).toThrow('An https or webcal address of an iCal file is required'),
  )

  test('reads an address as it is fetched, and null as forgetting it', () => {
    expect(parseBusyAddress(' webcal://cal.example/a.ics ')).toBe('https://cal.example/a.ics')
    expect(parseBusyAddress('https://cal.example/a.ics')).toBe('https://cal.example/a.ics')
    expect(parseBusyAddress(null)).toBeNull()
  })
})

describe('the library parsers', () => {
  test('a file is named by its id, with a version or the latest', () => {
    expect(() => parseFileRef('plan-a')).toThrow('An object is required')
    expect(() => parseFileRef({ version: 'v-1' })).toThrow('id is required')
    expect(() => parseFileRef({ id: '  ' })).toThrow('id is required')
    expect(parseFileRef({ id: ' plan-a ', version: 'v-1' })).toEqual({ id: 'plan-a', version: 'v-1' })
    expect(parseFileRef({ id: 'plan-a', version: '' })).toEqual({ id: 'plan-a', version: undefined })
  })

  test('a save needs a plan and a name; the id and the note are optional', () => {
    expect(() => parseFileSave(null)).toThrow('An object is required')
    expect(() => parseFileSave({ name: 'A', plan: { meta: {} } })).toThrow('A plan is required')
    expect(() => parseFileSave({ name: ' ', plan: fixtureBase })).toThrow('name is required')
    expect(parseFileSave({ name: ' A ', plan: fixtureBase })).toEqual({
      id: undefined,
      name: 'A',
      plan: fixtureBase,
      note: undefined,
    })
    expect(parseFileSave({ id: 'plan-a', name: 'A', plan: fixtureBase, note: 'n' })).toEqual({
      id: 'plan-a',
      name: 'A',
      plan: fixtureBase,
      note: 'n',
    })
  })

  test('a rename needs the id and the new name', () => {
    expect(() => parseFileRename([])).toThrow('id is required')
    expect(() => parseFileRename({ id: 'plan-a' })).toThrow('name is required')
    expect(parseFileRename({ id: 'plan-a', name: ' B ' })).toEqual({ id: 'plan-a', name: 'B' })
  })
})

describe('parseRebalanceInput', () => {
  test.each([[null], [{}], [{ plan: { meta: {} } }]])('refuses %j: A plan is required', (input) =>
    expect(() => parseRebalanceInput(input)).toThrow('A plan is required'),
  )

  test('checks the request against the plan', () => {
    expect(() => parseRebalanceInput({ plan: fixtureBase, request: { calendar: 'nope' } })).toThrow(
      'Unknown calendar "nope"',
    )
    expect(() => parseRebalanceInput({ plan: fixtureBase })).toThrow('The request must be an object')
    const { plan, request } = parseRebalanceInput({
      plan: fixtureBase,
      request: { calendar: 'certs', from: '2026-12-07', target: { mode: 'rhythm', perDay: 1 } },
    })
    expect(plan).toEqual(fixtureBase)
    expect(request).toMatchObject({ calendar: 'certs', from: '2026-12-07', overBudget: false })
  })

  test('keeps the further courses of a request, each checked against the plan', () => {
    const asked = { calendar: 'certs', from: '2026-12-07', target: { mode: 'rhythm', perDay: 1 } }
    const also = [{ calendar: 'hfllm', target: { mode: 'rhythm', perDay: 2 } }]
    expect(parseRebalanceInput({ plan: fixtureBase, request: { ...asked, also } }).request.also).toEqual(also)
    expect(() =>
      parseRebalanceInput({ plan: fixtureBase, request: { ...asked, also: [{ ...also[0], calendar: 'nope' }] } }),
    ).toThrow('Unknown calendar "nope"')
  })
})

describe('the calendar app parsers', () => {
  test.each([['icloud'], [null], [1]])('refuses %j: Unknown calendar app', (input) =>
    expect(() => parseProvider(input)).toThrow('Unknown calendar app'),
  )

  test('reads a calendar app by its name', () => {
    expect(parseProvider('google')).toBe('google')
    expect(parseProvider('outlook')).toBe('outlook')
  })

  test.each([['feed'], ['outlook-'], ['icloud-abcdef'], [null]])('refuses %j: Unknown calendar connection', (input) =>
    expect(() => parseConnection(input)).toThrow('Unknown calendar connection'),
  )

  test('reads a connection by its id', () => {
    expect(parseConnection('outlook')).toBe('outlook')
    expect(parseConnection('google-0a1b2c3d')).toBe('google-0a1b2c3d')
  })

  test.each([
    [null],
    [{ connection: 'google' }],
    [{ connection: 'google', ids: [] }],
    [{ connection: 'google', ids: 'a' }],
    [{ connection: 'google', ids: ['a', 1] }],
  ])('refuses %j: Proposal ids are required', (input) =>
    expect(() => parseProposalIds(input)).toThrow('Proposal ids are required'),
  )

  test('reads the connection and the held edits to decide on', () => {
    expect(() => parseProposalIds({ connection: 'icloud', ids: ['a'] })).toThrow('Unknown calendar connection')
    expect(parseProposalIds({ connection: 'outlook-0a1b2c3d', ids: ['a', 'b'] })).toEqual({
      connection: 'outlook-0a1b2c3d',
      ids: ['a', 'b'],
    })
  })

  test.each([
    [null],
    [{ connection: 'google', calendars: {} }],
    [{ connection: 'google', calendars: null, sendNew: true }],
    [{ connection: 'google', calendars: { a: 'both' }, sendNew: true }],
  ])('refuses %j: Calendar choices are required', (input) =>
    expect(() => parseCalendarChoices(input)).toThrow('Calendar choices are required'),
  )

  test('reads what a connection receives, two hundred calendars at most', () => {
    const calendars = { a: 'two-way', b: 'one-way', c: 'off' }
    expect(parseCalendarChoices({ connection: 'outlook', calendars, sendNew: false, shown: ['AAMk='] })).toEqual({
      connection: 'outlook',
      calendars,
      sendNew: false,
      shown: ['AAMk='],
    })
    const many = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`c${i}`, 'off']))
    expect(() => parseCalendarChoices({ connection: 'outlook', calendars: many, sendNew: true, shown: [] })).toThrow(
      'Too many calendars chosen',
    )
    expect(() => parseCalendarChoices({ connection: 'feed', calendars, sendNew: true, shown: [] })).toThrow(
      'Unknown calendar connection',
    )
  })

  test.each([[undefined], [null], [[3]], [['']], [Array.from({ length: 201 }, (_, i) => `c${i}`)]])(
    'refuses the shown calendars %j',
    (shown) =>
      expect(() => parseCalendarChoices({ connection: 'google', calendars: {}, sendNew: true, shown })).toThrow(
        'The shown calendars are required',
      ),
  )

  test.each([
    [null],
    [{ provider: 'google', id: 'a' }],
    [{ provider: 'google', id: ' ', secret: 's' }],
    [{ provider: 'google', id: 'a', secret: 3 }],
  ])('refuses %j: A client id and secret are required', (input) =>
    expect(() => parseCalendarClient(input)).toThrow('A client id and secret are required'),
  )

  test('reads a client of at most 300 characters each, as given: it is trimmed where it is kept', () => {
    const long = 'x'.repeat(301)
    expect(() => parseCalendarClient({ provider: 'google', id: long, secret: 's' })).toThrow(
      'The client id or secret is too long',
    )
    expect(() => parseCalendarClient({ provider: 'google', id: 'a', secret: long })).toThrow(
      'The client id or secret is too long',
    )
    expect(() => parseCalendarClient({ provider: 'icloud', id: 'a', secret: 's' })).toThrow('Unknown calendar app')
    expect(parseCalendarClient({ provider: 'google', id: ' a ', secret: 's ' })).toEqual({
      provider: 'google',
      id: ' a ',
      secret: 's ',
    })
  })
})
