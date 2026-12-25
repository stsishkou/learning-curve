import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { calendarColor } from './calendar-color'
import {
  CHECKED_COLOURS,
  contrast,
  deltaEOK,
  hexRgb,
  MARK_LIGHTNESS,
  NOW_HUE_BAND,
  offNowHue,
  oklchOf,
  painted as paint,
  paintedRgb,
  schemeInUse,
} from './testing'

/**
 * The grounds red text sits on: the surfaces, the red tint of a warning, and the focus tint of a picked row or a
 * draft. Busier focus tints (the year's busy days) carry no red text: today is ink there.
 */
const GROUNDS = [
  'var(--bg)',
  'var(--surface)',
  'var(--surface-2)',
  'color-mix(in srgb, var(--today) 14%, var(--surface))',
  'color-mix(in srgb, var(--focus) 16%, var(--surface))',
]

/**
 * Red and a course colour stay at least this far apart in OKLab, so a missed mark is never read as a course's and the
 * now line never as a lane. 0.08 is four steps of the least difference a person sees side by side.
 */
const CLEAR_OF_COURSES = 0.08

function Red() {
  return (
    <div className="grid gap-2 text-[0.8125rem]">
      {GROUNDS.map((ground) => (
        <p key={ground} className="rounded-md px-2 py-1 font-semibold text-today-ink" style={{ background: ground }}>
          <span data-ground>{ground}</span>
        </p>
      ))}
      <ul className="flex flex-wrap gap-1">
        {CHECKED_COLOURS.map((color) => (
          // A missed block's word sits on its course's fill.
          <li
            key={color}
            className="rounded-md bg-[color-mix(in_srgb,var(--c)_16%,var(--surface))] px-2 py-1 font-semibold text-today-ink"
            style={calendarColor(color)}
          >
            <span data-ground>{color}</span>
            <i aria-hidden className="ml-1 inline-block size-2 rounded-full bg-cal" data-course={color} />
          </li>
        ))}
      </ul>
      <p className="w-fit rounded-full bg-today px-2 py-1 font-semibold text-surface" data-fill>
        surface on red
      </p>
      <p className="flex gap-2">
        {['var(--bg)', 'var(--surface)', 'var(--surface-2)'].map((ground) => (
          <i key={ground} className="block size-6 p-1.5" style={{ background: ground }} data-mark-ground>
            <b className="block size-3 rounded-full bg-today" />
          </i>
        ))}
      </p>
    </div>
  )
}

const meta = {
  title: 'UI kit/Red',
  component: Red,
  parameters: {
    docs: {
      description: {
        component:
          "Red says act: now, late and missed. `--today-ink` is its text, at 4.5:1 or more on every ground it sits on, a course's fill among them; `--today` is its fill and mark, carrying text in the surface colour at 4.5:1 and keeping 3:1 on every surface. Both stay ΔEOK 0.08 or more from every course colour as drawn, and the palette of a new calendar has no red.",
      },
    },
  },
} satisfies Meta<typeof Red>

export default meta
type Story = StoryObj<typeof meta>

const painted = (el: Element, property: 'color' | 'backgroundColor') => paintedRgb(getComputedStyle(el)[property])

/** Red text reads at 4.5:1 on each ground, and a red mark keeps 3:1 on each surface, in the theme the run uses. */
export const RedKeepsItsContrast: Story = {
  play: async ({ canvasElement }) => {
    for (const label of canvasElement.querySelectorAll('[data-ground]')) {
      const row = label.parentElement
      if (!row) continue
      await expect(
        contrast(painted(row, 'color'), painted(row, 'backgroundColor')),
        label.textContent,
      ).toBeGreaterThanOrEqual(4.5)
    }
    const fill = canvasElement.querySelector('[data-fill]')
    if (fill) {
      await expect(contrast(painted(fill, 'color'), painted(fill, 'backgroundColor'))).toBeGreaterThanOrEqual(4.5)
    }
    for (const ground of canvasElement.querySelectorAll('[data-mark-ground]')) {
      const mark = ground.firstElementChild
      if (!mark) continue
      await expect(
        contrast(painted(mark, 'backgroundColor'), painted(ground, 'backgroundColor')),
      ).toBeGreaterThanOrEqual(3)
    }
  },
}

/**
 * Both reds stay ΔEOK 0.08 or more from every checked course colour as it is drawn in the theme the run uses, so the
 * now line, a late mark and a missed one are not read as a course.
 */
export const RedKeepsClearOfEveryCourse: Story = {
  play: async ({ canvasElement }) => {
    const fill = canvasElement.querySelector('[data-fill]')
    const word = canvasElement.querySelector('[data-ground]')?.parentElement
    if (!fill || !word) throw new Error('no red to compare')
    const reds = { '--today': painted(fill, 'backgroundColor'), '--today-ink': painted(word, 'color') }
    for (const mark of canvasElement.querySelectorAll<HTMLElement>('[data-course]')) {
      const course = painted(mark, 'backgroundColor')
      for (const [name, red] of Object.entries(reds)) {
        await expect(deltaEOK(course, red), `${mark.dataset.course} and ${name}`).toBeGreaterThanOrEqual(
          CLEAR_OF_COURSES,
        )
      }
    }
  },
}

/** The owner's darkest course: the dark mirror alone turns it into a salmon beside the salmon now line. */
const DEEP_RED = '#740f06'

/**
 * In dark no course mark is drawn within the band around the now line's hue unless it reads grey: the mirror's
 * salmon for #740f06 is turned to the band's edge, further from the now line than the mirror alone puts it. The band
 * is centred on the dark `--today` as painted. In light the band is not applied: lightness keeps the reds apart.
 */
export const NoCourseTakesTheNowLinesHue: Story = {
  play: async ({ canvasElement }) => {
    const fill = canvasElement.querySelector('[data-fill]')
    if (!fill) throw new Error('no now line red')
    const now = painted(fill, 'backgroundColor')
    const marks = [...canvasElement.querySelectorAll<HTMLElement>('[data-course]')]
    const deep = marks.find((mark) => mark.dataset.course === DEEP_RED)
    if (!deep) throw new Error(`no ${DEEP_RED} mark`)
    const [, , deepHue] = oklchOf(painted(deep, 'backgroundColor'))
    const [l, c, h] = oklchOf(hexRgb(DEEP_RED))
    if (schemeInUse() === 'light') {
      await expect(Math.abs(offNowHue(deepHue) - offNowHue(h)), 'the stored hue in light').toBeLessThan(1)
      return
    }
    const [, , nowHue] = oklchOf(now)
    await expect(Math.abs(offNowHue(nowHue)), 'the band is centred on the dark --today').toBeLessThan(1)
    for (const mark of marks) {
      const [, chroma, hue] = oklchOf(painted(mark, 'backgroundColor'))
      if (chroma <= NOW_HUE_BAND.greyChroma) continue
      await expect(Math.abs(offNowHue(hue)), `${mark.dataset.course} off the now hue`).toBeGreaterThanOrEqual(
        NOW_HUE_BAND.half - 1,
      )
    }
    const mirrorOnly = paint([MARK_LIGHTNESS.dark(l), c, h]).mapped
    await expect(deltaEOK(painted(deep, 'backgroundColor'), now)).toBeGreaterThan(deltaEOK(mirrorOnly, now) + 0.02)
    const cssHue = Number(getComputedStyle(document.documentElement).getPropertyValue('--now-hue'))
    await expect(Math.abs(cssHue - NOW_HUE_BAND.hue), '--now-hue').toBeLessThan(0.05)
  },
}
