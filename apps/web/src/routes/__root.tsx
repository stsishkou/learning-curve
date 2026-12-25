import { m } from '@lc/i18n/messages'
import { getLocale, localizeHref } from '@lc/i18n/runtime'
import { ICONS_ONLY_BOOT, PAGE_WIDTH, TEXT_SIZE_BOOT, Tooltips } from '@lc/ui'
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { type DocsConfig, getDocsConfig } from '#/server/docs'
import { getPlanRevision } from '#/server/plan'
import { announceArrival } from '#/shell/announce-arrival'
import { FollowPlan } from '#/shell/FollowPlan'
import { NextUpProvider } from '#/shell/NextUp'
import { reloadOnStaleBuild } from '#/shell/reload-on-stale-build'
import { rememberLocale } from '#/shell/remember-locale'
import { RouteError } from '#/shell/RouteError'
import { ShellBar } from '#/shell/ShellBar'
import { THEME_BOOT_SCRIPT } from '#/shell/theme'
import { TodayIcon, todayIcon } from '#/shell/TodayIcon'

import appCss from '../styles.css?url'

let docsAddress: Promise<DocsConfig> | undefined
const docsConfig = () => (docsAddress ??= getDocsConfig())

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'color-scheme', content: 'light dark' },
      { title: m.meta_title() },
      { name: 'description', content: m.meta_description() },
      // The manifest holds one colour; the bar of an installed app follows the theme through these two.
      { name: 'theme-color', content: '#edf1f6', media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: '#121722', media: '(prefers-color-scheme: dark)' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-title', content: 'Learning curve' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: todayIcon() },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
    scripts: [{ children: THEME_BOOT_SCRIPT }, { children: ICONS_ONLY_BOOT }, { children: TEXT_SIZE_BOOT }],
  }),
  // Every page reads the plan again after a change of its own; this is the one it was loaded with, to notice the others.
  // The docs address is fixed for the life of the server, so it is asked once rather than on every reload.
  loader: async () => {
    const [revision, docs] = await Promise.all([getPlanRevision(), docsConfig()])
    return { revision, docs }
  },
  shellComponent: RootDocument,
  component: Root,
  // Where the root itself fails there is no shell around the page, so it brings its own landmark.
  errorComponent: (props) => (
    <main>
      <RouteError {...props} />
    </main>
  ),
  notFoundComponent: () => (
    <div className={`${PAGE_WIDTH} px-3 pt-3.5 pb-10 md:px-5 md:pt-5 md:pb-12`}>
      <div className="px-[18px] py-10 text-center">
        <h1 className="text-[1.0625rem] font-semibold text-ink">{m.not_found()}</h1>
        <p className="mt-2">
          <a className="text-focus underline" href={localizeHref('/')}>
            {m.open_plan()}
          </a>
        </p>
      </div>
    </div>
  ),
})

function Root() {
  useEffect(() => reloadOnStaleBuild(window), [])
  useEffect(() => void announceArrival(window.sessionStorage), [])
  useEffect(() => rememberLocale(document), [])
  return (
    <NextUpProvider>
      {/* Once for every page, so moving between them never draws it again. */}
      <ShellBar />
      <main>
        <Outlet />
      </main>
      <FollowPlan revision={Route.useLoaderData({ select: (data) => data.revision })} />
    </NextUpProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The head scripts mark <html> for the icons-only mode and the text size before React takes the page over.
    <html lang={getLocale()} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TodayIcon />
        <Tooltips />
        <Scripts />
      </body>
    </html>
  )
}
