import { Button } from './button'
import { Maximize, Maximize2, Minimize, Minimize2 } from './icons'

// The word says what the press does and changes with the state, so the state is not announced a second time as pressed.
const ON = 'data-on:border-ink data-on:bg-ink data-on:text-bg'

/** What the two buttons say, in the page's language */
export interface ScreenLabels {
  expand: string
  collapse: string
  /** What Expand hides, as its tooltip */
  expandHint: string
  fullscreen: string
  fullscreenExit: string
  fullscreenHint: string
}

interface Props {
  /** The view takes the whole window */
  expanded: boolean
  onToggleExpanded: () => void
  /** Present where the browser can fill the whole screen */
  fullscreen?: { on: boolean; toggle: () => void } | undefined
  labels: ScreenLabels
  /** Only the icons, their words in the tooltips: for a bar whose room goes to something said more often */
  iconsOnly?: boolean | undefined
  /** Sizes the two buttons to the bar they sit in */
  className?: string | undefined
}

/** Expand to the window and full screen, the same pair on every view. */
export function ScreenButtons({
  expanded,
  onToggleExpanded,
  fullscreen,
  labels,
  iconsOnly = false,
  className = '',
}: Props) {
  const named = (label: string, hint: string) =>
    iconsOnly ? { 'aria-label': label, 'data-tip': `${label}. ${hint}` } : { label, 'data-tip': hint }
  return (
    <>
      {/* In full screen the view is always laid out across it: there is nothing to expand. */}
      {!fullscreen?.on && (
        <Button
          className={`flex items-center gap-1.5 ${ON} ${className}`}
          data-on={expanded || undefined}
          icon={expanded ? <Minimize2 size={15} aria-hidden /> : <Maximize2 size={15} aria-hidden />}
          {...named(expanded ? labels.collapse : labels.expand, labels.expandHint)}
          onClick={onToggleExpanded}
        />
      )}
      {fullscreen && (
        <Button
          className={`flex items-center gap-1.5 ${ON} ${className}`}
          data-on={fullscreen.on || undefined}
          icon={fullscreen.on ? <Minimize size={15} aria-hidden /> : <Maximize size={15} aria-hidden />}
          {...named(fullscreen.on ? labels.fullscreenExit : labels.fullscreen, labels.fullscreenHint)}
          onClick={fullscreen.toggle}
        />
      )}
    </>
  )
}
