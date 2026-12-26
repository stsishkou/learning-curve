# Cheapest hosting research: putting the planner on the web for one person

Prices and limits read 2026-12-21 from the providers' own pricing and documentation pages (sources at the end).
Nothing was deployed and no account was opened. Cells marked **unverified** could not be confirmed on a first-party
page; figures marked **computed** are arithmetic from a cited unit price (a month is 730 hours unless the provider's
own page uses 720). Prices are before VAT unless a row says otherwise.

This is a second pass over [deployment-research.md](deployment-research.md) (read 2026-11-23/24) for one question:
what is the cheapest way for the owner alone to open the planner from anywhere. Serverless hosts and Cloud Run stay
ruled out for the reasons given there. What the earlier note got wrong or what has changed is listed in
[section 7](#7-what-contradicts-deployment-researchmd).

What the planner needs, in short: one long-lived Node process (about 150 MB idle), a writable disk well under 1 GB,
exactly one instance, a server-sent-events stream with a 25 s heartbeat that the front must not buffer, HTTPS with
`X-Forwarded-Proto`, and **a gate in front**, because the planner has no sign-in of its own.

## 1. Short answer

| Situation | Pick | Monthly | Yearly | Why, and the catch |
|---|---|---|---|---|
| (a) $0, the Mac is the server | **Tailscale Serve**, as today ([phone.md](phone.md)) | $0 | $0 | Free Personal plan, HTTPS on the `ts.net` name, the tailnet is the gate. Nothing public: the `.ics` feeds cannot be read by a calendar service outside the tailnet. If a public address is wanted: **Cloudflare Tunnel + Access**, $0 plus a domain on Cloudflare (about $4–12 a year at a registrar's list price). |
| (b) $0 or near it, without the Mac | **Fly.io Free plan**: one 512 MB machine + a 1 GB volume | $0 with a card on file (**computed** usage $3.84–$4.41, inside the $5 the plan covers) | $0 | Always on, a real volume, a region in Europe. One cent over $5 and the whole month is billed. No gate built in. Runner-up: **Northflank Sandbox** ($0, card, always on, volumes; "not for production"). Without a card: **Railway Free** ($0, sleeps when idle). |
| (c) Cheapest paid, least risk and upkeep | **Fly.io pay-as-you-go** (the Developer plan), same machine and volume | $3.84 (Ashburn) to $4.41 (Frankfurt), **computed** | $46–$53 | The same setup as (b), so falling out of the Free plan changes nothing but the bill. No OS to patch. Cheaper but with upkeep and a contract: a netcup VPS pico at €2.21 a month including 19% VAT on 12 months, or OVHcloud VPS-1 from €3.81. |

Two things decide more than the price does:

1. **The gate.** Cloudflare Access protects only the hostname that goes through Cloudflare. A host's own address
   (`<app>.fly.dev`, `*.up.railway.app`, a VM's IP) stays open unless it is closed too. The two gates that cost nothing
   and leave no open door are a tunnel from inside the host (`cloudflared`, no public port) and Tailscale on the host
   (no public port, no domain). Neither is in the image today: on a VM they run next to the container, on a
   container host they need a sidecar or an image change.
2. **A domain.** Cloudflare Tunnel, Cloudflare Access and Caddy's certificate each need a domain name. Tailscale does
   not. So the only paths that are exactly $0 are the tailnet ones, or a host's own subdomain with a gate inside the
   container.

## 2. The Mac as the server

The Mac is on and awake on power already (`docs/phone.md`). Cost of the machine and its electricity is not counted.

| Option | Monthly / yearly | Needs | HTTPS | Who can open it | Exempt `/api/ics/*`, `/api/focus*` | SSE and timeouts | Catch |
|---|---|---|---|---|---|---|---|
| **Tailscale Serve** [1–3] | $0 / $0. Personal plan: "Free forever", up to 6 users, unlimited user devices. Card: not asked for on the pricing page (**unverified**). | Tailscale on each device; MagicDNS and HTTPS certificates on | Let's Encrypt certificate for `<mac>.<tailnet>.ts.net`, ended on the Mac | Devices in the tailnet, and people a device is shared with. Serve adds `Tailscale-User-Login`. | No path can be made public with Serve alone. The Mac app talks to the server on the Mac itself. | Nothing about streaming or timeouts on the Serve page; whether Serve sends `X-Forwarded-Proto`: **unverified** (the page lists only the identity headers). | The phone needs the VPN on. Calendar services cannot subscribe to the feeds. |
| **Tailscale Funnel** [4] | $0 / $0. "Available for all plans". | The `funnel` node attribute, MagicDNS, HTTPS certificates | Same `ts.net` name; TLS ends on the Mac, the relays do not decrypt | **Anyone.** The page describes no sign-in for visitors. | A port is either Serve or Funnel, not both, so a second port (443, 8443 or 10000 only) could publish a single path such as the feeds while 443 stays on Serve. Path mapping was not read on a first-party page: **unverified**. | "Non-configurable bandwidth limits", no figure given. Streaming and idle timeouts: **unverified**. Still "in beta". | The whole planner on Funnel is open to the internet with edit rights. `pnpm run phone:check` fails while Funnel is on (PH-no-funnel), so even a feeds-only Funnel needs that rule changed first. |
| **Cloudflare Tunnel + Access** [5–12] | $0 plus the domain. Tunnel: "Available on all plans". Zero Trust Free: "$0 forever", "50 user limit", Access and tunnels included. Payment method for the Free plan: **unverified**. | `cloudflared` on the Mac and **a domain on Cloudflare** ("required to publish applications") | Cloudflare's certificate on the owner's domain | Whoever the Access policy allows (one e-mail address) | **Yes.** "To make a specific path public on an existing self-hosted application, add a public path override." A non-browser client sends `CF-Access-Client-Id` and `CF-Access-Client-Secret`, or one configured header carrying both as JSON. The Mac app's plain `Bearer` header does not match that format; whether Access can accept it: **unverified**. | Proxy read timeout 125 s, idle 900 s, neither configurable below Enterprise; the 25 s heartbeat is inside both (**computed**). No first-party page read says SSE through a named tunnel is or is not buffered: **unverified**. `X-Forwarded-Proto`: not read, **unverified**. | The domain: see below. An expired Access session blocks the page until the owner signs in again. |
| **Cloudflare Quick Tunnel** [13] | $0 / $0. No account, no domain. | `cloudflared` | Random `trycloudflare.com` name, new on every start | Anyone with the address, or an e-mail one-time PIN with `--allowed-mail` | No | **"Quick Tunnels do not support Server-Sent Events (SSE)."** 200 in-flight requests, "no uptime guarantee", "for testing and development". | Not usable: the focus stream would not work. |

**The domain for Cloudflare.** Any registrar works if the domain is then added to Cloudflare ("you must add a website
to Cloudflare" [6]). Cloudflare Registrar sells "at cost … No markup" [14, 15], but none of its pages that could be
read states a price for a TLD (`domains.cloudflare.com` answered 403): **unverified**. As a first-party reference
from another registrar, Porkbun's list [16] shows `.com` at $11.81 a year to register and to renew, and its cheapest
renewals at $4.07 (`.de`) and $4.63 (`.top`, first year $1.63). So the yearly cost of this option is roughly $4–12,
$0.35–$1.00 a month (**computed**). Registration rules of each TLD were not read.

## 3. Always-free virtual machines

A VM runs `compose.yaml` as it is. The image build needs about 2 GB; the small free shapes have 1 GB, so the image
is built elsewhere and pulled.

| Option | Monthly / yearly | Card | What you get | Disk | Always on | Country and payment terms | Catch |
|---|---|---|---|---|---|---|---|
| **Oracle Cloud Always Free** [17, 18] | $0 / $0 | Yes. "Credit cards and debit cards that function like credit cards"; **no** "debit cards with a PIN or virtual, single-use, or prepaid cards". A temporary authorization hold. | Two `VM.Standard.E2.1.Micro` (1/8 OCPU, 1 GB, one public IPv4, up to 50 Mbps), and on Ampere A1 "the first 1,500 OCPU hours and 9,000 GB hours per month … For Always Free tenancies, this is equivalent to 2 OCPUs and 12 GB of memory". 10 TB outbound a month. | 200 GB of block volume in total, boot volumes included (a boot volume is about 50 GB) | Yes, but: "Idle Always Free compute instances may be reclaimed" when, over 7 days, CPU at the 95th percentile is under 20%, network use is under 20% and, on A1 only, memory use is under 20%. This planner is idle by all three. | "Available in all regions where commercial Oracle Cloud Infrastructure service is available"; trials "not available to individual customer accounts in Brazil". One account per person. | "Out of host capacity" in the home region, where the free shapes must be created. "Accounts left idle for 30 days or more may be deemed abandoned." Whether a Pay As You Go upgrade stops idle reclamation is not stated on the page: **unverified**. |
| **Google Cloud e2-micro** [19, 20] | **$3.65 / $43.80, computed**, for the external IPv4 (below); $0 without one | Yes: "a credit card or other payment method"; a $0–$1 hold | One non-preemptible `e2-micro` in `us-west1`, `us-central1` or `us-east1` only | "30 GB-months standard persistent disk" | Yes | No country list on the page; "depending on your country, you might also need to verify your bank account" | The free-tier page says nothing about the external address. The network price page charges "$0.005 / 1 hour" for an address in use on a standard VM and limits the free tier to "one hour per month per account". Whether the free `e2-micro`'s address is exempt: **unverified**. Egress: 1 GB a month free on Premium Tier, 200 GiB on Standard Tier. US regions only. |
| **AWS, account created now** [21–24] | Not a lasting free VM | Yes | $100 in credits, up to $100 more for activities. The Free plan "ends after six months or when your credits are fully used - whichever occurs first"; then the account is suspended and, after 90 days, erased unless upgraded. | — | — | Not read: **unverified** | A public IPv4 is $0.005 an hour, in use or idle ($3.65 a month, **computed**). Whether the older 12-month EC2 offer applies to any new account is not stated on the pages read: **unverified**. Paid from the start: Lightsail, section 5. |
| **Azure free account** [25, 26] | Free for 12 months only | Yes: "a non-prepaid credit or debit card", a $1 hold | $200 credit for 30 days; 750 hours a month each of B1s, B2pts v2 and B2ats v2 for 12 months. Always free: Container Apps (180,000 vCPU-s, 360,000 GiB-s, 2M requests), App Service (1 hour a day). | Managed disk and public IP for the free VM: not listed on the page, **unverified** | For 12 months | "Commercially available in 140 countries and regions … If your country is not listed, the offer is not available" | No always-free VM. The Container Apps grant does not cover one replica that never stops (the earlier note's ≈ $5.7 a month). |

Gate on a VM, each $0: Tailscale on the VM (no public port, no domain, the `ts.net` certificate); `cloudflared` plus
Access (a domain on Cloudflare); or the `proxy` service already in `compose.yaml` (Caddy with a password, tested by
`pnpm run docker:smoke --proxy`; it needs a domain for the certificate, and its `Caddyfile` shows how to leave
`/api/ics/*` open).

## 4. Container hosts billed by use

| Option | Monthly / yearly for this app | Free, and the card | RAM / CPU / disk | Volume across deploys | Always on or sleeps | HTTPS | Gate | Catch |
|---|---|---|---|---|---|---|---|---|
| **Fly.io, Free plan** [27–31] | **$0**. Usage **computed**: shared-cpu-1x 512 MB $3.69 + 1 GB volume $0.15 = **$3.84** in Ashburn; ×1.038 = $3.98 in Amsterdam; ×1.154 = $4.41 in Frankfurt (regional factors from the pricing page; a 31-day month adds about 3%). With 256 MB: $2.34 in Ashburn. | "$1 of credit with no credit card" (one time, expires after 7 days, machines stopped after 5 minutes of runtime), "and $5 of usage every month once you add a card". No prepaid card as the saved method; a pre-authorization hold. | Up to 3 machines (no performance machines), volumes up to 5 GB each | Yes; one volume per machine, not replicated. First 10 GB of snapshots free. | Always on with `auto_stop_machines = "off"`. Autostop would bill only the root file system ($0.15/GB) while stopped and start in "about 2 seconds or more"; the in-process timer would not run. Whether an open SSE stream counts as traffic for autostop: **unverified**. | Free on `<app>.fly.dev`; shared IPv4 and IPv6 free; first 10 certificates free | None built in. No dedicated IPv4 on the Free plan (not needed). | **"When you use up the $5, your organization moves to Developer automatically … the whole month's usage is billed at standard rates from the first cent."** Frankfurt at $4.41 leaves $0.59 for egress and snapshots. Personal organization only; "each card can be on only one organization's Free plan". |
| **Fly.io, Developer (pay as you go)** [27, 29] | **$3.84–$4.41 / $46–$53, computed** as above | No monthly fee. The under-$5 bill waiver is "for existing organizations. New organizations don't get the waiver." | As configured | Yes | As above | As above | None built in | "All organizations … require a credit card on file." |
| **Northflank Sandbox** [32–34] | **$0**. Usage **computed** at $0.01667 per vCPU-hour and $0.00833 per GB-hour over 720 h: `nf-compute-20` (0.2 vCPU, 512 MiB) $5.40, `nf-compute-10` (0.1 vCPU, 256 MiB) $2.70, plus $0.12 for a 1 GiB disk; inside "up to $20/mo of resources". | Free; "a valid payment method is required to help prevent abuse" | 2 services, 2 jobs, 1 database | "Volumes and persistence" are listed as included on Sandbox | "Always on, no sleeping" | Platform subdomain: **unverified**; custom domains on Sandbox: **unverified** | Port-level password or IP rules exist in the product but their page could not be read (404): **unverified** | The docs say of the free plan: "it should not be used for production applications". What happens above $20: only "No unexpected charges" is stated. |
| **Railway Free** [35–38] | **$0**. "$5 of resource usage each month", resets, does not roll over. Awake all month at 0.2 GB of RAM: $2.00 (**computed** at $10 per GB-month), plus CPU at $20 per vCPU-month and volume at $0.15 per GB-month. | "No credit card." New accounts first get a 30-day trial with a one-time $5. | 1 project, 3 services, each up to 1 vCPU and 0.5 GB; "1 volume (0.5 GB)" | Yes; "a small amount of downtime when re-deploying a service that has a volume attached" | **Sleeps** "after 5 to 10 minutes without outbound traffic", wakes on the next request; the first request "may return a 502". What the service sends in reply to a request counts as outbound, so an open focus stream (a heartbeat every 25 s) keeps it awake, and with no client connected it sleeps and the 10-minute calendar timer stops (**computed** from the stated rule). | `*.up.railway.app` | None. **No custom domain for container services on Free**, so Cloudflare Access cannot sit in front. | "When the $5 runs out, your services stop until the next billing cycle." No region choice, no cron. Volume data is deleted "30 days after expiry" of a Free or Trial plan. |
| **Railway Hobby** [35, 36] | **$5 / $60**, "includes $5 of usage" | Card required for a new subscription | Up to 48 GB / 48 vCPU per service; volume 5 GB | Yes | Always on | Custom domains | None built in | You pay the $5 even when usage is lower. |
| **Render** [39, 40] | **$7.25 / $87**: the 512 MB instance at $7 + 1 GB disk at $0.25 | Free instances exist but "don't support … persistent disks" and lose local files on every restart; they spin down after 15 minutes without inbound traffic and take "about one minute" to start | 512 MB, "less than 1 CPU" | Yes, paid only | Always on when paid | Yes | None built in | Dearest of the managed hosts here. |
| **Koyeb** [41–43] | Not viable | A free instance is documented (512 MB, 0.1 vCPU, Frankfurt or Washington, one per organization, scales to zero after an hour) but "can't be used with Volumes" | Volumes need a standard instance (from $2.68) | Volumes are in public preview, "currently only suitable for testing" | — | — | — | The pricing page's lowest plan is Pro at $29; whether a paid instance can run without it: **unverified**. |
| **Zeabur** [44, 45] | Free $0, Dev $5 | "No credit card required" on Free; idle services sleep | Limits, volumes on Free, unit prices: not in the page text (a picture): **unverified** | **unverified** | Sleeps on Free | **unverified** | **unverified** | Too little stated to rank. |
| **Sevalla** [46, 47] | $5.30 / $63.60 (**computed**: H1 pod $5 + 1 GB disk at $0.30) | $20 credit for one month; card required | H1: 0.3 CPU, 0.3 GB, "no custom domain support" | Whether H1 can attach a disk: **unverified** | Always on | Yes | None built in | 0.3 GB is tight for a 150 MB process with the solver. |

How the gate gets onto a container host, since none of them has one built in:

- With the owner's domain on Cloudflare: run `cloudflared` beside the planner and give the service no public port
  (on Fly, no `[http_service]`). Access then is the only way in, the feeds get a public path override, and the cost
  is the domain alone. This needs a second process in the machine or a sidecar; it is not in the image.
- Without a domain: Tailscale inside the container, or a password proxy in front of the planner inside the same
  service. Both are image changes.
- A custom domain proxied through Cloudflare, with the host's own address left public, is **not** a gate.

## 5. Cheap VPS

All are a whole VM: the owner runs the OS, updates, backups and deploys (section 4 of
[deployment.md](deployment.md)).

| Option | List price a month / a year | RAM / CPU / disk | IPv4 | Contract | Catch |
|---|---|---|---|---|---|
| **netcup VPS pico G11.5s** [48] | "from €2.21" including 19% VAT / €26.52 (**computed**) | 1 vCore, 1 GB, 30 GB | Offered as "IPv4 and IPv6", "IPv6 only" or vLAN only; which the price includes: **unverified** | 12 months minimum, billed monthly | 1 GB: build the image elsewhere. Nuremberg only. The VAT rate follows the buyer's country. |
| **netcup VPS nano G11.5s** [48] | "from €3.69" including 19% VAT / €44.28 (**computed**) | 2 vCores, 2 GB, 60 GB | As above | 6 months minimum | Enough memory to build on the server. |
| **OVHcloud VPS-1** [49] | "From €3.81 ex. VAT/month" / €45.72 (**computed**); "From $4.54" on the US site | 2 vCores, 4 GB, 40 GB NVMe | "Dedicated IPv4 … Included" | The term behind the "from" price is not on the page: **unverified** | Weekly backup included. |
| **Hetzner CX23** [50–52] | €5.99 excl. VAT / €71.88 (**computed**) | 2 vCPU, 4 GB, 40 GB | "Price incl. IPv4". A Primary IPv4 is "€0.50/month (excl. VAT)", IPv6 is free, so IPv6-only is about €5.49 (**computed**; the reduced price is not printed) | Hourly, capped monthly, no term | Both plan pages still mark every plan "currently unavailable" or "not available", as they did in November. |
| **Hetzner CPX02** [51] | €5.49 excl. VAT in Helsinki, €6.49 in Falkenstein and Nuremberg | 1 vCPU, 1 GB, 20 GB | Included | Hourly | Marked "New"; less machine than CX23 for nearly the same money. |
| **Scaleway STARDUST1-S** [53–55] | Instance "~€0.43 / month"; with a 10 GB block volume and an IPv4 **≈ €5.03**, IPv6-only **≈ €1.38** (**computed**: IPv4 €0.005 an hour, block storage €0.00013 per GB-hour) | 1 vCPU, 1 GB | Not included: "attached public IPv4 addresses are excluded"; IPv6 included | Hourly | Whether the type can be ordered today and whether it needs block storage: **unverified**. IPv6-only means every pull and every outbound call must work over IPv6; not checked for the image registry. |
| **AWS Lightsail** [56] | $5 / $60 with IPv4; $3.50 / $42 IPv6-only | 0.5 GB, 2 vCPU, 20 GB, 1 TB transfer | In the $5 bundle | Monthly | 0.5 GB of memory. |
| **IONOS VPS S+** (US site) [57] | $6 / $72 | 1 vCore, 2 GB, 60 GB NVMe | One included | "Cancel anytime", "no setup fees" | No cheaper plan is on the page. |
| **Contabo Cloud VPS 4** [58] | €6.40 / €76.80; €5.76 on 24 months | 4 vCPU, 8 GB, 100 GB | Included | Whether the monthly term carries a setup fee: **unverified** ("Setup Fees apply to selected plans") | Far more machine than needed. |

HTTPS on a VPS: Caddy from `compose.yaml` (needs a domain), or Tailscale Serve on the VM (no domain, tailnet only),
or `cloudflared` (a domain on Cloudflare, no open port).

## 6. Ranked by true monthly cost

| # | Option | Monthly | Card | Domain needed | Depends on the Mac | Gate at $0 | Main risk |
|---|---|---|---|---|---|---|---|
| 1 | Tailscale Serve on the Mac | $0 | No (**unverified**) | No | Yes | The tailnet | Mac asleep or offline; feeds not public |
| 2 | Cloudflare Tunnel + Access on the Mac | $0 + domain ($0.35–$1.00) | **unverified** | Yes | Yes | Access | SSE through the tunnel not confirmed on a first-party page |
| 3 | Fly.io Free plan | $0 | Yes | For a gate, or an image change | No | Not built in | Over $5 the whole month is billed |
| 4 | Northflank Sandbox | $0 | Yes | **unverified** | No | **unverified** | "Not for production"; less documented |
| 5 | Railway Free | $0 | No | Not available | No | None | Sleeps; open address; stops when $5 is used |
| 6 | Oracle Always Free VM | $0 | Yes, not prepaid or virtual | No with Tailscale | No | Tailscale, tunnel or Caddy | Idle reclamation, capacity, account closure |
| 7 | Scaleway Stardust, IPv6-only | ≈ €1.38 | Yes | No with Tailscale | No | as 6 | Availability and IPv6-only pulls unverified |
| 8 | netcup VPS pico | €2.21 incl. VAT | Payment method | as 6 | No | as 6 | 12-month contract; you run the OS |
| 9 | Google Cloud e2-micro | $3.65 for the IPv4, or $0 if it is exempt (**unverified**) | Yes | as 6 | No | as 6 | US regions only |
| 10 | OVHcloud VPS-1 | from €3.81 | Payment method | as 6 | No | as 6 | Term of the "from" price unverified |
| 11 | Fly.io pay-as-you-go | $3.84–$4.41 | Yes | as 3 | No | as 3 | One machine: a short gap on each deploy |
| 12 | Railway Hobby | $5 | Yes | Optional | No | Not built in | — |
| 13 | Hetzner CX23 | €5.99 | Payment method | as 6 | No | as 6 | Shown as unavailable |
| 14 | Render | $7.25 | Yes | Optional | No | Not built in | Price |

**Country and payment restrictions.** No provider's page that was read publishes a list of countries it refuses.
What is stated: Oracle (no prepaid or virtual cards; trials not for individuals in Brazil), Azure (140 countries, a
non-prepaid card), Fly.io (no prepaid card as the saved method; credit can be bought instead), Google (a bank account
check in some countries). The terms of Cloudflare, Tailscale, Render and Hetzner each exclude sanctioned parties or
embargoed countries in general words; Render names Cuba, Iran, North Korea, Syria and three regions of Ukraine [59].
For any other country, whether sign-up and card payment work is **unverified** and worth checking before choosing.

## 7. What contradicts `deployment-research.md`

1. **Fly.io's "$5 usage every month with a card" is confirmed**, on Fly's own pricing page and on a page of its own
   ("Free Plan"). It is a plan now, with terms the earlier note does not have: the $1 without a card lasts 7 days and
   stops machines after 5 minutes; going over $5 bills the whole month from the first cent; volumes are capped at
   5 GB and dedicated IPv4 is not available; the older waiver of bills under $5 is closed to new organizations.
2. **Fly.io's $3.84 is the Ashburn price.** Frankfurt, the region `deployment.md` uses, is $4.41 (**computed** from
   the page's regional factor 1.154). Still inside $5, with less room.
3. **Railway's free tier is not "$1/mo credit".** The Free plan now includes "$5 of resource usage each month" with no
   card, one 0.5 GB volume and services that sleep. The 0.5 GB RAM, the 0.5 GB volume and the 5–10 minute sleep in
   the earlier note still hold.
4. **Koyeb's free instance is documented** (the earlier note had it as unverified), and it cannot use volumes, which
   are still in preview. The conclusion "not viable" stands.
5. **Hetzner CX23 at €5.99 is confirmed**, IPv4 included, and both plan pages still show every plan as unavailable.
   New since then: CPX02 at €5.49 with 1 GB.
6. **Render is confirmed** at $7 + $0.25 per GB; the instance is no longer called "Starter" on the pricing page.
7. **"On the others use an access gateway"** (`deployment.md`, section 5) is incomplete rather than wrong: Access in
   front of a custom domain leaves the host's own address open, and Railway Free has no custom domain at all.
8. **Not in the earlier note:** Northflank's free Sandbox, Oracle's Always Free VMs, the netcup, OVHcloud and
   Scaleway prices, and the charge for a public IPv4 on Google Cloud and AWS.

## Sources

All read 2026-12-21.

1. Tailscale pricing — https://tailscale.com/pricing
2. Tailscale Serve — https://tailscale.com/kb/1312/serve
3. Tailscale terms — https://tailscale.com/terms
4. Tailscale Funnel — https://tailscale.com/kb/1223/funnel
5. Cloudflare Tunnel, get started — https://developers.cloudflare.com/tunnel/get-started/
6. Cloudflare Tunnel, create a remotely managed tunnel — https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/
7. Cloudflare Tunnel overview ("Available on all plans") — https://developers.cloudflare.com/tunnel/
8. Cloudflare Zero Trust plans — https://www.cloudflare.com/plans/zero-trust-services/
9. Cloudflare Access policies — https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
10. Cloudflare Access application paths — https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/
11. Cloudflare Access service tokens — https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/
12. Cloudflare connection limits — https://developers.cloudflare.com/fundamentals/reference/connection-limits/
13. Cloudflare Quick Tunnels — https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
14. Cloudflare Registrar docs — https://developers.cloudflare.com/registrar/
15. Cloudflare Registrar product page — https://www.cloudflare.com/products/registrar/
16. Porkbun domain prices — https://porkbun.com/products/domains
17. Oracle Always Free resources — https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
18. Oracle Cloud Free Tier FAQ — https://www.oracle.com/cloud/free/faq/
19. Google Cloud free features — https://docs.cloud.google.com/free/docs/free-cloud-features
20. Google Cloud network pricing — https://cloud.google.com/vpc/network-pricing
21. AWS Free Tier — https://aws.amazon.com/free/
22. AWS Free Tier, billing guide — https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html
23. AWS Free Tier FAQs — https://aws.amazon.com/free/free-tier-faqs/
24. Amazon VPC pricing (public IPv4) — https://aws.amazon.com/vpc/pricing/
25. Azure free account — https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account
26. Avoid charges with an Azure free account — https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/avoid-charges-free-account
27. Fly.io resource pricing — https://docs.fly.io/about/pricing
28. Fly.io Free plan — https://docs.fly.io/about/free-plan
29. Fly.io waiver for bills under $5 — https://docs.fly.io/about/free-waiver
30. Fly.io billing — https://docs.fly.io/about/billing
31. Fly.io autostop and autostart — https://docs.fly.io/launch/autostop-autostart/, https://docs.fly.io/reference/fly-proxy-autostop-autostart/
32. Northflank pricing — https://northflank.com/pricing
33. Northflank, pricing on Northflank — https://northflank.com/docs/v1/application/billing/pricing-on-northflank
34. Northflank resource plans — https://northflank.com/docs/v1/application/billing/resource-plans-and-quotas
35. Railway pricing — https://railway.com/pricing
36. Railway Free plan and plans — https://docs.railway.com/reference/pricing/free-trial, https://docs.railway.com/reference/pricing/plans
37. Railway serverless (app sleeping) — https://docs.railway.com/reference/app-sleeping
38. Railway volumes — https://docs.railway.com/reference/volumes
39. Render pricing — https://render.com/pricing
40. Render free instances — https://render.com/docs/free
41. Koyeb pricing — https://www.koyeb.com/pricing
42. Koyeb instances — https://www.koyeb.com/docs/reference/instances
43. Koyeb volumes — https://www.koyeb.com/docs/reference/volumes
44. Zeabur pricing — https://zeabur.com/pricing
45. Zeabur Free plan — https://zeabur.com/docs/en-US/pricing/free-plan
46. Sevalla pricing — https://sevalla.com/pricing/
47. Sevalla application hosting pricing — https://sevalla.com/application-hosting/pricing/
48. netcup VPS Lite — https://www.netcup.com/en/server/vps-lite
49. OVHcloud VPS — https://www.ovhcloud.com/en-ie/vps/, https://www.ovhcloud.com/en/vps/
50. Hetzner cost-optimized cloud — https://www.hetzner.com/cloud/cost-optimized/
51. Hetzner regular-performance cloud — https://www.hetzner.com/cloud/regular-performance/
52. Hetzner Primary IPs — https://docs.hetzner.com/cloud/servers/primary-ips/overview/
53. Scaleway instance pricing — https://www.scaleway.com/en/pricing/virtual-instances/
54. Scaleway storage pricing — https://www.scaleway.com/en/pricing/storage/
55. Scaleway network pricing — https://www.scaleway.com/en/pricing/network/
56. Amazon Lightsail pricing — https://aws.amazon.com/lightsail/pricing/
57. IONOS VPS — https://www.ionos.com/servers/vps
58. Contabo VPS — https://contabo.com/en/vps/
59. Terms read for country clauses — https://www.cloudflare.com/terms/, https://render.com/terms, https://www.hetzner.com/legal/terms-and-conditions, https://fly.io/legal/terms-of-service/, https://railway.com/legal/terms

Could not be read: `https://www.oracle.com/cloud/free/` and `https://domains.cloudflare.com/` (403), Northflank's
page on port security and Hetzner's price-adjustment page (404).
