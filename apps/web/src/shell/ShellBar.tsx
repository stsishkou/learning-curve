import { m } from '@lc/i18n/messages'
import type { PlannerDialog } from '@lc/planner'
import {
  AppBar,
  CalendarSync,
  CircleHelp,
  FileText,
  Keyboard,
  Maximize,
  Maximize2,
  Popover,
  ScreenButtons,
  Settings,
  Share2,
  SlidersHorizontal,
  Type,
  useFullscreen,
  useHelpMode,
  useIconsOnly,
  useLetterKeys,
} from '@lc/ui'
import { getRouteApi, Link, useMatches, useNavigate, useSearch } from '@tanstack/react-router'
import { useId, type ReactNode } from 'react'

import { DocsButton } from './DocsButton'
import { LanguageSwitcher } from './LanguageSwitcher'
import { NextUp } from './NextUp'
import { ThemeSwitcher } from './ThemeSwitcher'

const root = getRouteApi('__root__')

// The router marks the link of the page on screen with aria-current.
const TAB =
  'rounded-[10px] px-3 py-2 text-[13.5px] max-md:px-2 max-md:text-[13px] font-medium whitespace-nowrap text-muted transition-colors duration-150 hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink aria-[current=page]:shadow-[0_0_0_1px_var(--line),0_1px_2px_rgb(10_16_30/0.12)]'
const ROW =
  'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left whitespace-nowrap hover:bg-surface-2 focus-visible:bg-surface-2'

/** The component stand is a separate app: linked while developing, or wherever `VITE_STAND_URL` says it is hosted. */
const hosted: unknown = import.meta.env.VITE_STAND_URL
export const STAND_URL: string | undefined =
  typeof hosted === 'string' ? hosted : import.meta.env.DEV ? 'http://localhost:6006' : undefined

/** What Expand takes away on each page, for its tooltip. A route that is not here has no Expand. */
const EXPAND_HINT: Record<string, () => string> = {
  '/': () => m.expand_hint(),
  '/timeline': () => m.timeline_expand_hint(),
  '/focus': () => m.focus_expand_hint(),
  '/dashboard': () => m.dash_expand_hint(),
}

const PLAN_ROWS: { open: PlannerDialog; icon: ReactNode; label: () => string }[] = [
  { open: 'settings', icon: <SlidersHorizontal size={16} />, label: m.settings_plan },
  { open: 'integrations', icon: <CalendarSync size={16} />, label: m.integrations_title },
  { open: 'share', icon: <Share2 size={16} />, label: m.share_calendar },
  { open: 'planFile', icon: <FileText size={16} />, label: m.open_plan_file },
  { open: 'shortcuts', icon: <Keyboard size={16} />, label: m.shortcuts },
]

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
      className={ROW}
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
    <div className="flex items-center justify-between gap-4 px-1">
      <span className="text-muted">{label}</span>
      {children}
    </div>
  )
}

/**
 * The bar across the top of every page, the same on each: the sections of the app, what comes next, Expand and Full
 * screen for the page on screen, and the settings of this browser with the links about the app. A page laid out wide (expanded or
 * in full screen) takes the whole window: the bar steps aside, and the page shows Collapse in its own top row.
 */
export function ShellBar() {
  const docs = root.useLoaderData({ select: (data) => data.docs })
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId ?? '' })
  const expanded = useSearch({ strict: false, select: (search) => search.expanded === true })
  const navigate = useNavigate()
  const fullscreen = useFullscreen()
  const [iconsOnly, toggleIconsOnly] = useIconsOnly()
  const [help, toggleHelp] = useHelpMode()
  const [letters, setLetters] = useLetterKeys()
  if (expanded || fullscreen.on) return null
  const expandHint = EXPAND_HINT[routeId]
  return (
    <AppBar
      label={m.nav()}
      nav={
        <>
          {/* From near to far: the day, the weeks, the courses, what came of it. */}
          <Link to="/focus" className={TAB}>
            {m.nav_today()}
          </Link>
          <Link to="/" className={TAB} activeOptions={{ exact: true, includeSearch: false }}>
            {m.nav_plan()}
          </Link>
          <Link to="/timeline" className={TAB}>
            {m.nav_courses()}
          </Link>
          <Link to="/dashboard" className={TAB}>
            {m.dashboard()}
          </Link>
        </>
      }
    >
      <NextUp />
      {expandHint && (
        <ScreenButtons
          iconsOnly
          expanded={false}
          onToggleExpanded={() =>
            void navigate({ to: '.', search: (prev) => ({ ...prev, expanded: true }), resetScroll: false })
          }
          fullscreen={fullscreen.supported ? fullscreen : undefined}
          labels={{
            expand: m.expand(),
            collapse: m.collapse(),
            expandHint: expandHint(),
            fullscreen: m.fullscreen(),
            fullscreenExit: m.fullscreen_exit(),
            fullscreenHint: m.fullscreen_hint(),
          }}
          // On a phone the row is the sections' alone, the same four on every page: the two move into the settings.
          className="size-9 justify-center p-0! max-md:hidden"
        />
      )}
      <Popover label={m.app_menu()} icon={<Settings size={17} aria-hidden />}>
        <div className="grid gap-2.5 text-[13.5px]">
          <Choice label={m.language()}>
            <LanguageSwitcher />
          </Choice>
          <Choice label={m.theme()}>
            <ThemeSwitcher />
          </Choice>
          {expandHint && (
            <div className="grid gap-0.5 border-t border-line-soft pt-2 md:hidden">
              <button
                type="button"
                className={ROW}
                onClick={() =>
                  void navigate({ to: '.', search: (prev) => ({ ...prev, expanded: true }), resetScroll: false })
                }
              >
                <Maximize2 size={16} aria-hidden className="text-muted" />
                {m.expand()}
              </button>
              {fullscreen.supported && (
                <button type="button" className={ROW} onClick={fullscreen.toggle}>
                  <Maximize size={16} aria-hidden className="text-muted" />
                  {m.fullscreen()}
                </button>
              )}
            </div>
          )}
          <div className="grid gap-0.5 border-t border-line-soft pt-2">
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
          {/* The plan's own settings, from any page: each opens on the Plan page, where its dialog lives. */}
          <div className="grid gap-0.5 border-t border-line-soft pt-2">
            {PLAN_ROWS.map(({ open, icon, label }) => (
              <button
                key={open}
                type="button"
                className={ROW}
                onClick={() => void navigate({ to: '/', search: { open }, resetScroll: false })}
              >
                <span aria-hidden className="grid w-4 place-items-center text-muted">
                  {icon}
                </span>
                {label()}
              </button>
            ))}
          </div>
          {(STAND_URL ?? docs.remote) && (
            <div className="grid gap-0.5 border-t border-line-soft pt-2">
              {STAND_URL && (
                <a className={ROW} href={STAND_URL} target="_blank" rel="noreferrer">
                  {m.nav_components()} ↗
                </a>
              )}
              {docs.remote && <DocsButton config={{ ...docs, remote: docs.remote }} className={ROW} />}
            </div>
          )}
        </div>
      </Popover>
    </AppBar>
  )
}
