import { paraglideVitePlugin } from '@inlang/paraglide-js'
import optimizeLocales from '@react-aria/optimize-locales-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  // HiGHS stays a package on disk, in the server build too: its loader finds highs.wasm next to itself.
  ssr: { external: ['highs'] },
  // The dev server hands out workspace files through /@fs/ to whoever reaches it, so it answers localhost only and the
  // phone reaches the built server (PH-dev-closed, docs/phone.md). Setting `deny` replaces Vite's defaults, kept here.
  // The plan data beside plan.json holds the calendar apps' refresh tokens (`local.json`); plan.json itself stays
  // readable because the server imports it as the bundled plan.
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/plan-data/data/!(plan.json)',
        '**/plan-data/data/*/**',
        '**/.claude/**',
      ],
    },
  },
  plugins: [
    // Recompiles the messages when a translation changes, so dev picks it up without a restart.
    paraglideVitePlugin({
      project: '../../packages/i18n/project.inlang',
      outdir: '../../packages/i18n/src/paraglide',
      // Real files, as the CLI writes: the plugin's default leaves stubs that only this Vite server can
      // resolve, and the component stand and the type check read the same folder without the plugin.
      outputStructure: 'message-modules',
      // The address first, then what the visitor kept, then the browser's language, then ru; the `i18n` script of
      // packages/i18n compiles the same list, so the stand and the type check read the same runtime.
      strategy: ['url', 'cookie', 'preferredLanguage', 'baseLocale'],
    }),
    tailwindcss(),
    // React Aria ships its words in 34 languages; the planner speaks three.
    optimizeLocales.vite({ locales: ['ru-RU', 'en-US', 'es-ES'] }),
    // The whole package is copied: the tracer cannot see highs.wasm behind its loader's `new URL`.
    nitro({ rollupConfig: { external: [/^@sentry\//, /^highs/] }, traceDeps: ['highs*'] }),

    tanstackStart(),
    viteReact(),
  ],
})

export default config
