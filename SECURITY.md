# Security policy

## Reporting a vulnerability

Please report a vulnerability privately, never in a public issue or a chat room:

1. **GitHub private vulnerability reporting** on this repository: the "Security" tab, then
   "Report a vulnerability".
2. Or e-mail the site's admin address: stentertainmentadmin@gmail.com.

Say what you found, where, and how to reproduce it (a URL, a request, the steps). Do not read,
change or delete other people's data to prove a point, and do not run denial-of-service or load
tests against the live site.

You get an answer that the report arrived, and then what we found and when a fix is live. Nothing
is disclosed, by us or by you, before a fix is live on the site.

## In scope

- The website at its production address: sign-in, sessions, 2FA and recovery codes, roles and
  rights, chat and private messages, calls, accounts and their deletion.
- The embed (`/embed/*`, the postMessage API of docs/EMBED.md) and the HTTP and WebSocket API
  (`/api`, `/ws`).
- The installer and the deployment files (`deploy/`), and this repository's CI workflows.

Not in scope: the games' own sites (report to the game), third-party services (Discord,
CoinGecko, LiveKit), and findings that need a rooted device or a stolen, unlocked account.

## Known and accepted

Checked nightly (`nightly.yml`, trivy on the production image; docs/DEPLOYMENT.md, "Nightly checks").
State of 2026-12-23 (a trivy scan of the built image, unfixed packages included):

- **Image findings with no fix upstream.** Debian 12 has no fixed package yet for `zlib1g`
  (CVE-2023-45853, CRITICAL) and, all HIGH, `dpkg` (CVE-2026-91094), `gzip` (CVE-2026-41992),
  `libacl1` (CVE-2026-54369), `libc6` and `libc-bin` (CVE-2026-146838), `libsystemd0` and
  `libudev1` (CVE-2026-16742), `libtinfo6`, `ncurses-base` and `ncurses-bin` (CVE-2025-69720)
  and `perl-base` (CVE-2026-9538). No Node package of the image has a finding. Every fixed package is installed by the
  image build (`apt-get upgrade`), and npm, npx and corepack are not in the image. The next
  nightly run after an upstream fix shows it gone; the image is rebuilt on the next update.
- **`npm audit` and osv-scanner: no finding (state of 2026-12-23).** `svgo`, a development tool for the
  repository's own SVG files (`npm run marks:build`), is held on fixed ranges by `overrides`
  (docs/ARCHITECTURE.md).
- **Cross-Origin-Embedder-Policy header: not set.** Setting it would block the embedded bot
  pages, games and call media (found by the ZAP baseline, low risk).

## Supported version

Only `master`, as it is deployed on the site. There are no older supported releases: a fix goes
to `master` and is live after the next update of the server.
