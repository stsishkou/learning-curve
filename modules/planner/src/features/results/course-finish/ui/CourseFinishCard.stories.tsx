import { fmtFactor, fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { CourseFinish } from '@lc/plan-domain/insights'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { CourseFinishCard } from './CourseFinishCard'

const finish: CourseFinish = {
  calendar: 'certs',
  key: 'certs:last',
  first: parseLocal('2026-11-23T00:00'),
  last: parseLocal('2026-12-18T00:00'),
  sessions: 37,
  skipped: 0,
  hours: 37,
  logged: 40.2,
  target: { kind: 'planned', day: '2026-12-21' },
  toTarget: 3,
}

/** The colour `value` resolves to in this document, to compare with what an element draws */
function resolved(value: string): string {
  const probe = document.createElement('i')
  probe.style.color = value
  document.body.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

/** Whether the burst's animation is declared, and each time only where motion is welcome (REW-finish-burst) */
function burstAnimations(): boolean[] {
  const found: boolean[] = []
  const walk = (rules: CSSRuleList, burst: boolean, welcome: boolean) => {
    for (const rule of rules) {
      const inBurst = burst || (rule instanceof CSSStyleRule && rule.selectorText.includes('lc-burst'))
      const inWelcome =
        welcome ||
        (rule instanceof CSSMediaRule && rule.conditionText.includes('prefers-reduced-motion: no-preference'))
      if (inBurst && 'style' in rule && rule.style instanceof CSSStyleDeclaration) {
        if (rule.style.getPropertyValue('animation-name')) found.push(inWelcome)
      }
      if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) walk(rule.cssRules, inBurst, inWelcome)
    }
  }
  for (const sheet of document.styleSheets) {
    try {
      walk(sheet.cssRules, false, false)
    } catch {
      // a sheet from another origin (the fonts) cannot be read, and holds no rule of ours
    }
  }
  return found
}

/** Hours as Testing Library reads the page, where a no-break space is a space */
const hoursRead = (hours: number) => fmtHours(hours).replaceAll('\u00a0', ' ')

const meta = {
  title: 'Planner/Features/CourseFinishCard',
  component: CourseFinishCard,
  args: { plan: fixturePlan, finish, burst: false, onClose: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof CourseFinishCard>

export default meta
type Story = StoryObj<typeof meta>

/**
 * A course finished ahead of its planned day: its name, its days and weeks, its sessions and hours, the time logged
 * and the days to spare (REW-finish-card). Closing it is the only control.
 */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const card = canvas.getByRole('region', { name: m.finish_title() })
    await expect(card).toHaveTextContent('Gemini Certs')
    await expect(card).toHaveTextContent(m.finish_logged({ time: hoursRead(40.2), factor: fmtFactor(40.2 / 37) }))
    await expect(card).toHaveTextContent(
      m.finish_planned_early({ days: m.finish_days({ count: 3 }), date: fmtShort(parseLocal('2026-12-21T00:00')) }),
    )
    await expect(canvasElement.querySelector('[data-burst]')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: m.finish_close() }))
    await expect(args.onClose).toHaveBeenCalledOnce()
  },
}

/** Two days past a deadline: the card says so in ink, like a finish on time, never in red (REW-no-shame). */
export const AfterTheDeadline: Story = {
  args: { finish: { ...finish, target: { kind: 'deadline', day: '2026-12-16' }, toTarget: -2 } },
  play: async ({ canvasElement }) => {
    const line = canvasElement.querySelector<HTMLElement>('[data-finish="target"]')
    if (!line) throw new Error('no target line')
    await expect(line).toHaveTextContent(
      m.finish_deadline_late({ days: m.finish_days({ count: 2 }), date: fmtShort(parseLocal('2026-12-16T00:00')) }),
    )
    const reds = new Set([resolved('var(--today)'), resolved('var(--today-ink)')])
    await expect(reds.has(getComputedStyle(line).color)).toBe(false)
  },
}

/**
 * Finished on 24 Dec for a deadline on 25 Dec: the day before it, not on it (REW-finish-target). A day either side
 * reads as a word, more as the count of days.
 */
export const TheDayBeforeTheDeadline: Story = {
  args: {
    finish: {
      ...finish,
      last: parseLocal('2026-12-24T00:00'),
      target: { kind: 'deadline', day: '2026-12-25' },
      toTarget: 1,
    },
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-finish="target"]')).toHaveTextContent(
      m.finish_deadline_day_before({ date: fmtShort(parseLocal('2026-12-25T00:00')) }),
    )
  },
}

/** No target and no time logged: those lines are left out; skipped sessions are counted apart. */
export const WithoutTarget: Story = {
  args: { finish: { ...finish, target: null, toTarget: null, logged: null, skipped: 2 } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-finish="target"]')).toBeNull()
    const sessions = `${m.close_sessions({ count: 37 })}, ${m.finish_skipped({ count: 2 })}`
    await expect(canvasElement.querySelector('[data-finish="hours"]')?.textContent).toBe(
      m.finish_hours({ sessions, hours: fmtHours(37) }),
    )
  },
}

/** Finished by a tick a moment ago: twelve sparks in the course colour leave the check once (REW-finish-burst). */
export const Burst: Story = {
  args: { burst: true },
  play: async ({ canvasElement }) => {
    const sparks = [...canvasElement.querySelectorAll<HTMLElement>('[data-burst] > i')]
    await expect(sparks).toHaveLength(12)
    const welcome = matchMedia('(prefers-reduced-motion: no-preference)').matches
    await expect(sparks.map((spark) => getComputedStyle(spark).animationName)).toEqual(
      sparks.map(() => (welcome ? 'lc-spark' : 'none')),
    )
  },
}

/**
 * Where reduced motion is asked, the card simply appears: the burst's only animation is declared for
 * `prefers-reduced-motion: no-preference`, and a spark at rest is not drawn (REW-finish-burst).
 */
export const ReducedMotion: Story = {
  args: { burst: true },
  play: async ({ canvasElement }) => {
    const found = burstAnimations()
    await expect(found.length).toBeGreaterThan(0)
    await expect(found.every(Boolean)).toBe(true)
    const spark = canvasElement.querySelector<HTMLElement>('[data-burst] > i')
    if (!spark) throw new Error('no spark')
    spark.style.animation = 'none'
    await expect(getComputedStyle(spark).opacity).toBe('0')
  },
}

/** On the phone's home the text and the close button take a thumb's size. */
export const Home: Story = {
  args: { home: true },
  globals: { viewport: { value: 'phone375', isRotated: false } },
  play: async ({ canvasElement }) => {
    const close = within(canvasElement).getByRole('button', { name: m.finish_close() })
    const box = close.getBoundingClientRect()
    await expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375)
  },
}

/** In help mode the finish card explains itself beside its title. */
export const ExplainsItselfInHelpMode: Story = {
  parameters: { help: true },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole('region', { name: m.finish_title() })
    await expect(within(card).getByRole('button', { name: m.help_finish_title() })).toBeVisible()
  },
}
