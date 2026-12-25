import { m } from '@lc/i18n/messages'
import {
  AppBar,
  Keyboard,
  Maximize,
  Maximize2,
  Popover,
  ScreenButtons,
  Settings,
  SlidersHorizontal,
  useFullscreen,
} from '@lc/ui'
import { getRouteApi, Link, useMatches, useNavigate, useSearch } from '@tanstack/react-router'

import { BrowserChoices, BrowserSwitches, ROW } from './BrowserSettings'
import { DocsButton } from './DocsButton'
import { NextUp } from './NextUp'

const root = getRouteApi('__root__')

// The router marks the link of the page on screen with aria-current.
const TAB =
  'hit rounded-[10px] px-3 py-2 text-[0.84375rem] max-md:px-1.5 max-md:text-[0.78125rem] font-medium whitespace-nowrap text-muted transition-colors duration-150 hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink aria-[current=page]:shadow-[0_0_0_1px_var(--line),0_1px_2px_rgb(10_16_30/0.12)]'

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

/**
 * The bar across the top of every page, the same on each: the sections of the app, what comes next, Expand and Full
 * screen for the page on screen, and the gear with this browser's switches, the way to the Settings page and the links
 * about the app. A page laid out wide (expanded or in full screen) takes the whole window: the bar steps aside, and the
 * page shows Collapse in its own top row.
 */
export function ShellBar() {
  const docs = root.useLoaderData({ select: (data) => data.docs })
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId ?? '' })
  const expanded = useSearch({ strict: false, select: (search) => search.expanded === true })
  const navigate = useNavigate()
  const fullscreen = useFullscreen()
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
        <div className="grid gap-2.5 text-[0.84375rem]">
          <BrowserChoices />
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
          <BrowserSwitches className="border-t border-line-soft pt-2" />
          <div className="grid gap-0.5 border-t border-line-soft pt-2">
            <Link to="/settings" className={ROW}>
              <SlidersHorizontal size={16} aria-hidden className="text-muted" />
              {m.settings_all()}
            </Link>
            {/* The list of the keys is a dialog of the Plan page. */}
            <button
              type="button"
              className={ROW}
              onClick={() => void navigate({ to: '/', search: { open: 'shortcuts' }, resetScroll: false })}
            >
              <Keyboard size={16} aria-hidden className="text-muted" />
              {m.shortcuts()}
            </button>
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
