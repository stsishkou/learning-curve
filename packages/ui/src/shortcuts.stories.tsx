import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, waitFor, within } from 'storybook/test'

import { LETTER_KEYS_STORE, setLetterKeys, useLetterKeys, useShortcuts } from './shortcuts'

function Pressed() {
  const [last, setLast] = useState('')
  useShortcuts({
    d: () => setLast('d'),
    a: () => setLast('a'),
    q: () => setLast('q'),
    'shift+f': () => setLast('shift+f'),
    'mod+k': () => setLast('mod+k'),
    '5': () => setLast('5'),
    '?': () => setLast('?'),
    arrowleft: () => setLast('arrowleft'),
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

/** On AZERTY the 5 key types «(» without Shift: no shortcut has «(», so it is the key's own digit, 5. */
export const AzertyDigit: Story = {
  play: async ({ canvasElement }) => {
    const shown = within(canvasElement).getByRole('status')
    press({ key: '(', code: 'Digit5' })
    await waitFor(() => expect(shown).toHaveTextContent('5'))
    // A character that has a shortcut is itself, wherever the layout puts it.
    press({ key: '?', code: 'Comma', shiftKey: true })
    await waitFor(() => expect(shown).toHaveTextContent('?'))
  },
}

/**
 * With the letter keys switch off no character shortcut runs, letters, digits and symbols alike; ⌘K or Ctrl+K and
 * the arrows go on.
 */
export const LetterKeysOff: Story = {
  play: async ({ canvasElement }) => {
    const shown = within(canvasElement).getByRole('status')
    setLetterKeys(false)
    try {
      for (const init of [
        { key: 'd', code: 'KeyD' },
        { key: 'F', code: 'KeyF', shiftKey: true },
        { key: '5', code: 'Digit5' },
        { key: '?', code: 'Slash', shiftKey: true },
      ]) {
        press(init)
      }
      press({ key: 'k', code: 'KeyK', metaKey: true })
      await waitFor(() => expect(shown).toHaveTextContent('mod+k'))
      press({ key: 'ArrowLeft', code: 'ArrowLeft' })
      await waitFor(() => expect(shown).toHaveTextContent('arrowleft'))
      press({ key: 'd', code: 'KeyD' })
      await expect(shown).toHaveTextContent('arrowleft')
    } finally {
      setLetterKeys(true)
    }
    press({ key: 'd', code: 'KeyD' })
    await waitFor(() => expect(shown).toHaveTextContent('d'))
  },
}

/** The switch is kept in this browser: off is stored, on is the default and leaves nothing behind. */
export const TheSwitchIsKeptInThisBrowser: Story = {
  play: async () => {
    setLetterKeys(false)
    await expect(localStorage.getItem(LETTER_KEYS_STORE)).toBe('off')
    setLetterKeys(true)
    await expect(localStorage.getItem(LETTER_KEYS_STORE)).toBeNull()
  },
}

function SwitchShown() {
  const [letters] = useLetterKeys()
  return <p data-letters>{letters ? 'on' : 'off'}</p>
}

/** Another tab of this browser turns the switch off and on: this one follows, its switch and its keys alike. */
export const AnotherTabFollows: Story = {
  render: () => (
    <>
      <Pressed />
      <SwitchShown />
    </>
  ),
  beforeEach: () => localStorage.removeItem(LETTER_KEYS_STORE),
  play: async ({ canvasElement }) => {
    const shown = within(canvasElement).getByRole('status')
    const letters = canvasElement.querySelector('[data-letters]')
    await expect(letters).toHaveTextContent('on')
    // Another tab writes the store; this one hears of it as a storage event, never from its own writes.
    const otherTab = (value: string | null) => {
      if (value === null) localStorage.removeItem(LETTER_KEYS_STORE)
      else localStorage.setItem(LETTER_KEYS_STORE, value)
      window.dispatchEvent(
        new StorageEvent('storage', { key: LETTER_KEYS_STORE, newValue: value, storageArea: localStorage }),
      )
    }
    otherTab('off')
    await waitFor(() => expect(letters).toHaveTextContent('off'))
    press({ key: 'd', code: 'KeyD' })
    await expect(shown).toHaveTextContent('')
    otherTab(null)
    await waitFor(() => expect(letters).toHaveTextContent('on'))
    press({ key: 'd', code: 'KeyD' })
    await waitFor(() => expect(shown).toHaveTextContent('d'))
  },
}
