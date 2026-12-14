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
  // The phone reaches the dev server through Tailscale Serve, which keeps the `*.ts.net` name in the Host header that
  // Vite otherwise refuses (PH-dev-host, docs/phone.md). Only a device in the tailnet reaches that name.
  server: { allowedHosts: ['.ts.net'] },
  plugins: [
    // Recompiles the messages when a translation changes, so dev picks it up without a restart.
    paraglideVitePlugin({
      project: '../../packages/i18n/project.inlang',
      outdir: '../../packages/i18n/src/paraglide',
      // Real files, as the CLI writes: the plugin's default leaves stubs that only this Vite server can
      // resolve, and the component stand and the type check read the same folder without the plugin.
      outputStructure: 'message-modules',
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
