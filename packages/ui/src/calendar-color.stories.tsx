import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { calendarColor } from './calendar-color'
import { Dot } from './dot'
import { ProgressRing } from './progress-ring'
import {
  changedInThisTheme,
  CHECKED_COLOURS,
  contrast,
  deriveMark,
  painted,
  paintedRgb,
  paintingStored,
  schemeInUse,
  type Rgb,
} from './testing'

const COLORS = ['#2F5BEA', '#C98A0B', '#14897A', '#7A5AC8', '#7D8796', '#C2456E']

const meta = {
  title: 'UI kit/calendarColor',
  parameters: {
    docs: {
      description: {
        component:
          '`calendarColor(color)` returns the inline style that sets `--c-pick`, the stored colour. The stylesheet derives `--c` from it for the theme in use: no lighter than OKLCH lightness 0.60 in light, and a colour darker than 0.62 mirrored above it in dark, so every mark keeps 3:1 on the surface. Everything inside the element reads `--c`: the `bg-cal`, `border-cal`, `text-cal` and `stroke-cal` utilities, `Dot` and `ProgressRing`.',
      },
    },
  },
} satisfies Meta

export default meta

export const Palette: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {COLORS.map((color) => (
        <div
          key={color}
          style={calendarColor(color)}
          className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2 shadow-card"
        >
          <Dot className="size-2.5" />
          <span className="border-l-[3px] border-cal pl-2 text-[0.8125rem] tabular-nums">{color}</span>
          <ProgressRing value={0.6} size={28} stroke={4} label="60%" />
        </div>
      ))}
    </div>
  ),
}

const close = (a: Rgb, b: Rgb) => a.every((channel, i) => Math.abs(channel - (b[i] ?? 0)) <= 3 / 255)

function Marks() {
  return (
    <ul
      className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2 rounded-[10px] bg-surface p-3"
      data-surface
    >
      {CHECKED_COLOURS.map((color) => (
        <li key={color} style={calendarColor(color)} className="flex items-center gap-2 text-[0.8125rem] tabular-nums">
          <i aria-hidden className="h-6 w-1.5 rounded-sm bg-cal" data-mark={color} />
          {color}
        </li>
      ))}
    </ul>
  )
}

const marksOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-mark]')]
const surfaceOf = (root: HTMLElement) => {
  const surface = root.querySelector<HTMLElement>('[data-surface]')
  if (!surface) throw new Error('no surface')
  return paintedRgb(getComputedStyle(surface).backgroundColor)
}

/**
 * Every mark of the owner's calendars and of the default palette keeps 3:1 against the surface, in the theme the
 * story runs in (the stand runs every story in light and in dark). The colour is read back as the browser paints it.
 */
export const EveryMarkKeepsThreeToOne: StoryObj = {
  render: () => <Marks />,
  play: async ({ canvasElement }) => {
    const surface = surfaceOf(canvasElement)
    for (const mark of marksOf(canvasElement)) {
      const drawn = paintedRgb(getComputedStyle(mark).backgroundColor)
      await expect(contrast(drawn, surface), `${mark.dataset.mark} on the surface`).toBeGreaterThanOrEqual(3)
    }
  },
}

/**
 * The stored colour stays on the element as picked, and the mark is drawn in the colour the derivation names: in
 * light a dark colour as stored and a light one at lightness 0.60; in dark a light colour as stored and a dark one
 * mirrored above 0.62 (Gemini's deep red turns a light salmon).
 */
export const TheDerivedColourPerTheme: StoryObj = {
  render: () => <Marks />,
  play: async ({ canvasElement }) => {
    const theme = schemeInUse()
    for (const mark of marksOf(canvasElement)) {
      const stored = mark.dataset.mark ?? ''
      await expect(mark.parentElement?.style.getPropertyValue('--c-pick')).toBe(stored)
      const drawn = paintedRgb(getComputedStyle(mark).backgroundColor)
      const { mapped, clipped } = painted(deriveMark(stored, theme))
      await expect(close(drawn, mapped) || close(drawn, clipped), `${stored} in ${theme}`).toBe(true)
    }
  },
}

/**
 * The check the pages use for LOOK-no-raw-colour finds a stored colour painted as it is, and passes the same colour
 * drawn through `calendarColor`.
 */
export const AStoredColourPaintedAsItIsIsFound: StoryObj = {
  render: () => {
    const color = changedInThisTheme()
    return (
      <p className="flex gap-2">
        <i className="block size-4 rounded-full" style={{ background: color }} data-raw />
        <i className="block size-4 rounded-full bg-cal" style={calendarColor(color)} />
      </p>
    )
  },
  play: async ({ canvasElement }) => {
    const found = paintingStored(canvasElement, changedInThisTheme())
    await expect(found).toHaveLength(1)
    await expect(canvasElement.querySelector('[data-raw]')).not.toBeNull()
  },
}
