import { m } from '@lc/i18n/messages'
import { CircleHelp, Keyboard, TextSizeSwitch, Type, useHelpMode, useIconsOnly, useLetterKeys } from '@lc/ui'
import { useId, type ReactNode } from 'react'

import { LanguageSwitcher } from './LanguageSwitcher'
import { ThemeSwitcher } from './ThemeSwitcher'

export const ROW =
  'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left whitespace-nowrap hover:bg-surface-2 focus-visible:bg-surface-2'

/** A switch kept in this browser, as a row of the settings: it leaves them open, as a switch leaves a menu open. */
function Switch({
  icon,
  label,
  hint,
  on,
  flip,
}: {
  icon: ReactNode
  label: string
  hint?: string
  on: boolean
  flip: () => void
}) {
  const hintId = useId()
  return (
    <button
      type="button"
      className={`${ROW} whitespace-normal!`}
      aria-pressed={on}
      aria-describedby={hint ? hintId : undefined}
      data-tip={hint}
      onClick={flip}
    >
      <span aria-hidden className={`grid w-4 place-items-center ${on ? 'text-focus' : 'text-muted'}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">{label}</span>
      <span aria-hidden className="w-4 text-focus">
        {on ? '✓' : ''}
      </span>
      {/* The tooltip shows only to a pointer; a screen reader hears the hint as the switch's description. */}
      {hint && (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      )}
    </button>
  )
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-1">
      <span className="text-muted">{label}</span>
      {children}
    </div>
  )
}

/** The language, the colour scheme and the text size. */
export function BrowserChoices() {
  return (
    <>
      <Choice label={m.language()}>
        <LanguageSwitcher />
      </Choice>
      <Choice label={m.theme()}>
        <ThemeSwitcher />
      </Choice>
      <Choice label={m.text_size()}>
        <TextSizeSwitch
          label={m.text_size()}
          names={[m.text_size_default(), m.text_size_large(), m.text_size_larger()]}
        />
      </Choice>
    </>
  )
}

/** What this browser shows and which keys it takes. */
export function BrowserSwitches({ className = '' }: { className?: string }) {
  const [iconsOnly, toggleIconsOnly] = useIconsOnly()
  const [help, toggleHelp] = useHelpMode()
  const [letters, setLetters] = useLetterKeys()
  return (
    <div className={`grid min-w-0 gap-0.5 ${className}`}>
      <Switch
        icon={<Type size={16} />}
        label={m.icons_only()}
        hint={m.icons_only_hint()}
        on={iconsOnly}
        flip={toggleIconsOnly}
      />
      <Switch
        icon={<Keyboard size={16} />}
        label={m.letter_keys()}
        hint={m.letter_keys_hint()}
        on={letters}
        flip={() => setLetters(!letters)}
      />
      <Switch icon={<CircleHelp size={16} />} label={m.help_toggle()} on={help} flip={toggleHelp} />
    </div>
  )
}
