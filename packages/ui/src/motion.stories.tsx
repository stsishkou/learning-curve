import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { motionDuration, motionEasing, type MotionDuration, type MotionEasing } from './motion'

const DURATIONS: MotionDuration[] = ['tap', 'layer', 'enter', 'step', 'travel', 'mark', 'glow']
const EASINGS: MotionEasing[] = ['move', 'arrive', 'leave']

/** The motion tokens as the theme sets them now, read the way an animation in code reads them. */
function MotionTokens() {
  return (
    <dl className="grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-1 text-[0.8125rem] text-ink tabular-nums">
      {DURATIONS.map((name) => [
        <dt key={`${name}-t`} className="text-muted">{`--lc-dur-${name}`}</dt>,
        <dd key={`${name}-d`}>{`${motionDuration(name)} ms`}</dd>,
      ])}
      {EASINGS.map((name) => [
        <dt key={`${name}-t`} className="text-muted">{`--lc-ease-${name}`}</dt>,
        <dd key={`${name}-d`}>{motionEasing(name)}</dd>,
      ])}
    </dl>
  )
}

const meta = {
  title: 'UI kit/Motion',
  component: MotionTokens,
} satisfies Meta<typeof MotionTokens>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Every duration and easing on screen comes from these tokens; a dialog's fade and a calendar's step read them in
 * CSS, the landing of a re-plan reads them in code. Under reduced motion travel is 0 and dialogs fade faster.
 */
export const Tokens: Story = {
  play: async ({ canvasElement }) => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    await expect(motionDuration('travel')).toBe(reduced ? 0 : 400)
    await expect(motionDuration('glow')).toBe(1200)
    await expect(motionEasing('leave')).toMatch(/^cubic-bezier/)
    const dialog = canvasElement.ownerDocument.createElement('dialog')
    dialog.className = 'lc-layer'
    canvasElement.append(dialog)
    await expect(getComputedStyle(dialog).transitionDuration.split(',')[0]?.trim()).toBe(reduced ? '0.1s' : '0.15s')
    dialog.remove()
  },
}
