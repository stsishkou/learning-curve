import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, waitFor, within } from 'storybook/test'

import { useShortcuts } from './shortcuts'

function Pressed() {
  const [last, setLast] = useState('')
  useShortcuts({
    d: () => setLast('d'),
    a: () => setLast('a'),
    q: () => setLast('q'),
    'shift+f': () => setLast('shift+f'),
    'mod+k': () => setLast('mod+k'),
  })
  return <output>{last}</output>
}

/** A shortcut names a key by its Latin letter, and works in whatever layout the keyboard is in. */
const meta = {
  title: 'UI kit/Shortcuts',
  component: Pressed,
} satisfies Meta<typeof Pressed>

export default meta
type Story = StoryObj<typeof meta>

const press = (init: KeyboardEventInit) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))

/** In ЙЦУКЕН the D key types `в`: it is still `d`, with Shift and with ⌘ or Ctrl too. */
export const CyrillicLayout: Story = {
  play: async ({ canvasElement }) => {
    const shown = within(canvasElement).getByRole('status')
    press({ key: 'в', code: 'KeyD' })
    await waitFor(() => expect(shown).toHaveTextContent('d'))
    press({ key: 'А', code: 'KeyF', shiftKey: true })
    await waitFor(() => expect(shown).toHaveTextContent('shift+f'))
    press({ key: 'л', code: 'KeyK', metaKey: true })
    await waitFor(() => expect(shown).toHaveTextContent('mod+k'))
  },
}

/** A Latin layout keeps its own letters: on AZERTY the key where QWERTY has Q types `a`, and that is `a`. */
export const LatinLayout: Story = {
  play: async ({ canvasElement }) => {
    const shown = within(canvasElement).getByRole('status')
    press({ key: 'a', code: 'KeyQ' })
    await waitFor(() => expect(shown).toHaveTextContent('a'))
  },
}
