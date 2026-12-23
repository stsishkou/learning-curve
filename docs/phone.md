# The planner on the phone

How to open the planner that runs on this Mac from an iPhone, over HTTPS, without putting it on the internet. The
rules are in [specs/phone.md](specs/phone.md) (PH); why Tailscale Serve and not a public address is in
[phone-reach-research.md](phone-reach-research.md) §5.

The planner has no sign-in: anyone who reaches it can edit the plan. Tailscale Serve gives it an `https://` name that
only devices signed in to the owner's tailnet can open. **Never turn on Funnel** for it: Funnel puts that name on the
internet. `pnpm run phone:check` fails while it is on.

## Once

1. Install Tailscale on the Mac and the iPhone, and sign both in to the same tailnet.
2. In the Tailscale admin console, under DNS, turn on **MagicDNS** and **HTTPS Certificates**. The Mac's name and its
   certificate become `<mac>.<tailnet>.ts.net`. Certificate names are published in public Certificate Transparency
   logs, so the machine's name is public, though the machine is not reachable.
3. On the iPhone, in the Tailscale app, turn on **VPN On Demand** with a rule to connect off the home Wi-Fi, so the
   address works away from home.
4. Keep **Stay awake on power** on in the menu-bar app (MAC-awake-on-power, on unless turned off). The phone reaches
   the planner only while the Mac is awake.

## Each time the server starts

Start the planner on loopback only, so the Wi-Fi does not reach it past Tailscale (PH-loopback):

```bash
pnpm run build
HOST=127.0.0.1 pnpm start          # the built server; without HOST it listens on every interface
```

Then serve it on the tailnet, once; Serve remembers it across restarts:

```bash
tailscale serve --bg 3000          # https://<mac>.<tailnet>.ts.net → http://127.0.0.1:3000
pnpm run phone:check               # read-only: says what holds, exits 1 on a failure
```

Open the printed `https://` address in Safari on the iPhone. A phone's width opens the Plan page on **Сейчас** and
**Сегодня** (PH-home-first).

**The built server only, never `pnpm dev` behind Serve** (PH-built-only). Vite's dev server hands out raw workspace
files through `/@fs/` to whoever reaches it: the plan, the edits and `packages/plan-data/data/local.json`, which holds
the Google and Outlook refresh tokens. It answers `localhost` alone (PH-dev-closed), so a phone sent to it gets
`403 Blocked request`, and `phone:check` fails while the port it checks is the dev server.

## Install it as an app

The planner is an installable web app (PH-installable): a manifest and icons are served by the app, so a browser offers
to add it and it opens in its own window with no address bar. Only the address bar is gone: it is the same server and the
same page, and it works where the browser does.

- **iPhone (Safari):** open the `https://<mac>.<tailnet>.ts.net` address, tap Share, then **Add to Home Screen**.
- **Android (Chrome):** the menu, then **Install app** (or **Add to Home screen**).
- **Desktop Chrome or Edge:** the install icon at the end of the address bar, or the menu, then **Install**.

There is no service worker yet, so an installed copy needs the server like the tab does: nothing is cached and nothing
works offline. Offline reading and push reminders belong to a later feature: they would add one worker file served from
`apps/web/public/` and registered from the root route, and nothing here would change. Its icons are the Mac app's, drawn
from `apps/apple/Mac/Assets.xcassets/AppIcon.appiconset/icon-512@2x.png`: the rounded square cropped out for the plain
icons, and set in the middle of a full-bleed square of its own gradient for the maskable and Apple touch icons. The
desktop window (`apps/desktop`) shows the same page and ignores the manifest.

## What `phone:check` says

| Line | Meaning | Fix |
|---|---|---|
| `fail PH-reach-serve nothing listens on :3000` | the planner is not running | start it |
| `fail PH-reach-serve no Tailscale CLI answered` | Tailscale is not installed, or its CLI is not on the path or in `/Applications/Tailscale.app` | install it, sign in |
| `fail PH-reach-serve the tailnet has no HTTPS certificates` | step 2 is not done | turn them on in the admin console |
| `fail PH-reach-serve Serve sends nothing to :3000` | Serve is off, or sends to another port | `tailscale serve --bg 3000` |
| `fail PH-reach-serve … listens on [::1] only` | Serve sends to `127.0.0.1`, the server is on `[::1]` | start it with `HOST=127.0.0.1` |
| `fail PH-built-only :3000 is the Vite dev server` | `pnpm dev` runs on the port, and would hand out the workspace's files | stop it; `pnpm run build`, then `HOST=127.0.0.1 pnpm start` |
| `fail PH-no-funnel Funnel is on` | the planner is on the internet | `tailscale funnel --https=443 off`, then check again |
| `warn PH-loopback the planner listens on *:3000` | the Wi-Fi reaches the planner directly, without HTTPS | restart it with `HOST=127.0.0.1` |

`PORT=<port> pnpm run phone:check` checks another port. The check reads `tailscale status --json`,
`tailscale serve status --json` and `lsof`, and asks the port for `/@vite/client`, which only the dev server serves; it
changes nothing.

## What stays on the Mac

- **Connecting Google or Outlook.** A calendar app accepts its sign-in callback only at the address registered for it,
  and the planner asks for the address it was opened at (`apps/web/src/server/public-url.ts`). Connect at
  `http://localhost:3000` on the Mac.
- **The MCP server and the menu-bar app** talk to the server on the Mac itself, as before.

## Undo

```bash
tailscale serve --https=443 off    # the tailnet name stops answering
```

Nothing in the repository changes when Serve is on or off: the only code for the phone is the Vite host
(`apps/web/vite.config.ts`), the check (`scripts/phone-check.ts`) and the phone layout of the Plan page.
