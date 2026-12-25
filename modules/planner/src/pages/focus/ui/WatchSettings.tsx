import { m } from '@lc/i18n/messages'
import { clampMinutes, REST_MINUTES, WORK_MINUTES, type GlassMode } from '@lc/plan-domain/focus'
import { Hourglass, INPUT, Popover } from '@lc/ui'
import { useId, useState, type KeyboardEvent } from 'react'

import { FACES, type GlassFace, type GlassSettings } from '../model/blocks'

interface Props {
  settings: GlassSettings
  onFace: (face: GlassFace) => void
  onChoose: (mode: GlassMode) => void
  onMinutes: (part: { work?: number; rest?: number }) => void
  onToggleStill: () => void
  /** A press waits for the server: the rhythm, which is the server's, takes no change meanwhile */
  held?: boolean | undefined
}

const faceName = (face: GlassFace) =>
  ({
    glass: m.focus_glass,
    grid: m.focus_face_grid,
    strip: m.focus_face_strip,
    ring: m.focus_face_ring,
    none: m.focus_face_none,
  })[face]()

/**
 * What pictures the time and when the breaks fall, behind one button: they are set once, so they do not stand
 * under Pause and Finish. A choice is taken at once and leaves the panel open, to try the next.
 */
export function WatchSettings({ settings, onFace, onChoose, onMinutes, onToggleStill, held = false }: Props) {
  const ids = useId()
  const modes: { value: GlassMode; label: string }[] = [
    { value: 'session', label: m.focus_glass_session() },
    { value: 'short', label: m.focus_breaks_short() },
    { value: 'long', label: m.focus_breaks_long() },
    { value: 'custom', label: m.focus_glass_custom() },
  ]
  return (
    <Popover label={m.focus_settings()} icon={<Hourglass size={16} aria-hidden />}>
      <div className="grid w-[min(300px,calc(100vw-48px))] gap-3 text-left text-[0.8125rem]">
        <Choices
          label={m.focus_face()}
          value={settings.face}
          options={FACES.map((face) => ({ value: face, label: faceName(face) }))}
          onChange={onFace}
        />
        {settings.face === 'glass' && (
          <span className="flex items-center gap-1.5 text-muted" data-tip={m.focus_glass_still_hint()}>
            <input
              id={`${ids}-still`}
              type="checkbox"
              className="size-3.5 accent-ink"
              checked={settings.still}
              onChange={onToggleStill}
            />
            <label htmlFor={`${ids}-still`}>{m.focus_glass_still()}</label>
          </span>
        )}
        <Choices label={m.focus_breaks()} value={settings.mode} options={modes} disabled={held} onChange={onChoose} />
        {settings.mode === 'custom' && (
          // Stored when a field is left or Enter is pressed: a half-typed number would end the block at once.
          <CustomMinutes settings={settings} disabled={held} onMinutes={onMinutes} />
        )}
      </div>
    </Popover>
  )
}

interface ChoicesProps<T extends string> {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  disabled?: boolean
}

/** One choice out of a few with long names, two to a row: a `Segmented` of five would not fit the panel. */
function Choices<T extends string>({ label, value, options, onChange, disabled = false }: ChoicesProps<T>) {
  return (
    <div className="grid gap-1.5" role="group" aria-label={label}>
      <span className="text-[0.75rem] font-semibold tracking-wide text-muted uppercase" aria-hidden>
        {label}
      </span>
      <div className="grid grid-cols-2 gap-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="rounded-lg border border-line-soft px-2.5 py-1.5 text-left font-medium text-muted transition-colors duration-150 hover:text-ink disabled:opacity-40 aria-pressed:border-ink aria-pressed:bg-surface-2 aria-pressed:text-ink"
            aria-pressed={value === o.value}
            disabled={disabled}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** The typed minutes within their range; null when nothing readable was typed */
const minutesIn = (text: string, range: { min: number; max: number }) =>
  text.trim() && Number.isFinite(Number(text)) ? clampMinutes(Number(text), range) : null

function CustomMinutes({
  settings,
  onMinutes,
  disabled,
}: {
  settings: GlassSettings
  onMinutes: Props['onMinutes']
  disabled: boolean
}) {
  const ids = useId()
  const [work, setWork] = useState(String(settings.work))
  const [rest, setRest] = useState(String(settings.rest))
  const store = () => {
    const next = {
      work: minutesIn(work, WORK_MINUTES) ?? settings.work,
      rest: minutesIn(rest, REST_MINUTES) ?? settings.rest,
    }
    setWork(String(next.work))
    setRest(String(next.rest))
    if (next.work !== settings.work || next.rest !== settings.rest) onMinutes(next)
  }
  const enter = (e: KeyboardEvent) => {
    if (e.key === 'Enter') store()
  }
  const field = `${INPUT} w-[4.5rem] py-1 text-center text-[0.875rem] tabular-nums max-md:min-h-11`
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <span className="flex items-center gap-1.5">
        <label className="text-muted" htmlFor={`${ids}-work`}>
          {m.focus_glass_work()}
        </label>
        <input
          id={`${ids}-work`}
          className={field}
          type="number"
          inputMode="numeric"
          min={WORK_MINUTES.min}
          max={WORK_MINUTES.max}
          value={work}
          onChange={(e) => setWork(e.target.value)}
          disabled={disabled}
          onBlur={store}
          onKeyDown={enter}
        />
      </span>
      <span className="flex items-center gap-1.5">
        <label className="text-muted" htmlFor={`${ids}-rest`}>
          {m.focus_glass_rest()}
        </label>
        <input
          id={`${ids}-rest`}
          className={field}
          type="number"
          inputMode="numeric"
          min={REST_MINUTES.min}
          max={REST_MINUTES.max}
          value={rest}
          onChange={(e) => setRest(e.target.value)}
          disabled={disabled}
          onBlur={store}
          onKeyDown={enter}
        />
      </span>
    </div>
  )
}
