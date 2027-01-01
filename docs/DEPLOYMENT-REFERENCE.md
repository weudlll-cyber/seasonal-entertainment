# Deployment reference

For whoever maintains the installer or sets a server up by hand: how the installer is tested, the
nightly checks, the manual steps the installer automates, and the files it uses. Owners installing
the site read [DEPLOYMENT.md](DEPLOYMENT.md).

## Testing the installer

`bash deploy/test/run.sh [caddy|nginx|jammy]` runs the installer end to end on a PC with Docker:
a systemd Ubuntu container is the server, Pebble stands in for Let's Encrypt, a small DNS points
the test names at it. Each scenario installs from the working tree, checks the site, installs
again (the secrets must stay the same), `--status`, `--uninstall` (data and secrets stay) and
installs once more. It is not part of `npm run verify` or CI: it takes tens of minutes and needs
privileged containers. Everything it creates carries the label `seasonal.test` and is removed at
the end (`KEEP=1` keeps it). Not testable there: UDP media from outside.

- `caddy`: an empty 24.04 server, calls with recording, backups, `--update` from a bare origin.
- `nginx`: a 24.04 server whose nginx already serves another site; that site must keep
  answering unchanged, also for requests by IP address and without SNI. ufw is active; the
  installer may add only its own rules. The event bot's admin page is checked with a stub bot
  (`checks-bot-admin.sh`: token, `X-Acting-User`, roles, forged headers, CSRF, no token in any log).
- `jammy`: a 22.04 server, the site alone, ufw with the app profile `Nginx Full`; a too short or
  unconfirmed admin password is explained and asked again.

CI's "deployment files" job (`.github/workflows/ci.yml`, on every pull request) builds the image
(no push) and starts it in production mode against `/api/health`, validates both compose projects
and all Caddyfiles (also with the installer's sites folder), runs the PC side's tests
(PowerShell for Windows, POSIX sh for Linux and macOS), runs the quick scripts
`deploy/test/*.test.sh` (bot admin token, price bot admin, Discord settings, update copy, backup
listing, recovery key) and runs shellcheck over the installer, its tests and the PC side's shell
script. `sudo bash deploy/test/server-hardening.test.sh` needs root.

## Nightly checks

The five workflows below are scheduled on `master`, by hand too (`gh workflow run <file>`), never
on a push or pull request, never touching the server. (`codeql.yml` also runs weekly, Mondays 04:41
UTC, but on pushes and pull requests as well; docs/HOW-TO-CHECK.md, "CI and the nightly runs",
lists all six.) The kit-template workflows name the kit version `master` uses in their
"Source" line (Renovate's group "seasonal-kit" moves them with the package).

| Workflow            | UTC   | What                                                                                                                           |
| ------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------ |
| `nightly.yml`       | 02:23 | Type check, coverage, the production image scanned by trivy (HIGH, CRITICAL) and ZAP; report only                              |
| `browser.yml`       | 03:11 | The whole browser suite in Chromium, Firefox, WebKit and an iPhone in WebKit; red when a test fails                            |
| `quality-stock.yml` | 03:37 | The stock of the five code-quality gates (`sk-gate stock`: knip, jscpd, dependency-cruiser, sonarjs, stylelint), report only   |
| `static.yml`        | 04:41 | zizmor, actionlint, Semgrep, gitleaks, osv-scanner, report only                                                                |
| `pictures.yml`      | 05:13 | The pictures of master against the last green night, four windows, two text sizes; red for a screen not taken or a NEW finding |

Trivy and ZAP run from images pinned by digest. Before the owner updates the server, start
`nightly.yml` once by hand and read the summary: a HIGH or CRITICAL finding that a dependency
update or a header fixes gets a branch of its own; any other is a question for the owner.

## Reference: the manual steps

What the installer does, by hand, for a server where it cannot run or for understanding it.
Placeholders: `<SITE_DOMAIN>`, `<CALLS_DOMAIN>`, `<ACME_EMAIL>`.

### The server

```sh
apt update && apt full-upgrade -y
apt install -y unattended-upgrades ufw git
dpkg-reconfigure -plow unattended-upgrades   # security updates install themselves
```

Optional SSH hardening: create a user with your key and sudo, test the login in a **second
terminal**, then add `/etc/ssh/sshd_config.d/10-hardening.conf` with `PasswordAuthentication no`,
`KbdInteractiveAuthentication no` and `PermitRootLogin no`, and `systemctl reload ssh`.

Firewall (on a server that had none yet):

```sh
ufw default deny incoming && ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp       # HTTP, HTTPS, HTTP/3
ufw allow 7881/tcp && ufw allow 50000:50499/udp                  # call media
ufw allow 3478/udp && ufw allow 5349/tcp                         # TURN
ufw enable
```

Docker writes its own iptables rules, and **a published container port bypasses ufw**. Only
Caddy publishes ports (80, 443), and in nginx mode the site publishes on `127.0.0.1` only. Never
publish the site on all addresses.

Docker from Docker's repository (Docker's install guide for Ubuntu):

```sh
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list
apt update && apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

### Configuration

Two files in `deploy/site/`, neither committed:

```sh
cd /opt/seasonal-entertainment/deploy/site
cp .env.example .env              # compose: SITE_DOMAIN, CALLS_DOMAIN, ACME_EMAIL, COMMIT_SHA, ...
cp ../../.env.example site.env    # the app: every key the server reads
chmod 600 .env site.env
```

In **`site.env`**:

| Key                     | Value                                                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`        | `openssl rand -hex 32` (production refuses less than 32 characters)                                                                                                           |
| `BOOTSTRAP_TOKEN`       | `openssl rand -hex 32`, only until the first admin exists                                                                                                                     |
| `SECRET_ENCRYPTION_KEY` | `openssl rand -base64 32`: encrypts 2FA secrets; **keep a copy off the server**, apart from the backups (losing it locks 2FA: docs/AUTH.md)                                   |
| `RECOVERY_CODE_KEY`     | `openssl rand -base64 32`, never the key above: keys the 2FA recovery codes; **keep a copy off the server** too (losing it voids the codes issued since 2026-11-22)           |
| `CALLS_URL`             | `wss://<CALLS_DOMAIN>`                                                                                                                                                        |
| `CALLS_API_KEY`         | a key name, e.g. `seasonal`                                                                                                                                                   |
| `CALLS_API_SECRET`      | `openssl rand -hex 32` (the same pair goes into `deploy/calls/.env` as `LIVEKIT_KEYS="<key>: <secret>"`)                                                                      |
| `COINGECKO_API_KEY`     | a free CoinGecko Demo key: ETH, POL and BTC prices on `/info/prices`; empty: "not connected" (docs/BOTS.md)                                                                   |
| `BACKUP_RECIPIENT`      | the `age1…` public key ([BACKUPS.md](BACKUPS.md))                                                                                                                             |
| `VAPID_PUBLIC_KEY`      | with `VAPID_PRIVATE_KEY`: the web push key pair, base64url (P-256); `npx web-push generate-vapid-keys` makes one; empty: no push ([DEPLOYMENT.md](DEPLOYMENT.md), "Web push") |
| everything else         | empty: the defaults fit (docs/ARCHITECTURE.md, "Runtime configuration"); chat limits and link previews are admin settings (docs/SETTINGS.md)                                  |

Set by `docker-compose.yml`, never in `site.env` (it would be overruled): `NODE_ENV=production`,
`HOST`, `PORT`, `TRUST_PROXY=1` (exactly one proxy in front), `PUBLIC_ORIGIN=https://<SITE_DOMAIN>`,
`DATABASE_PATH`, `MEDIA_DIR`, `BACKUP_DIR`.

Production **refuses to start** with development defaults (`server/src/productionConfig.js`,
`server/src/secretKey.js`, `server/src/calls/config.js`):

- a missing or short `SESSION_SECRET`;
- a missing `SECRET_ENCRYPTION_KEY` or `RECOVERY_CODE_KEY`, or a development one;
- an `http://` origin;
- `COOKIE_SECURE=false` or `CSRF_STRICT=false`;
- a short `BOOTSTRAP_TOKEN`;
- LiveKit's `devkey`/`secret` pair, or a `CALLS_API_SECRET` under 32 characters;
- `ws://` for calls.

**The bots' files** (docs/BOTS.md) are mounted read-only. Put the mounts in
`deploy/site/docker-compose.override.yml` (never committed), for example:

```yaml
services:
  site:
    volumes:
      - /path/to/price-bot/snapshots.db:/bots/snapshots.db:ro
      - /path/to/price-bot/mining_rates.json:/bots/mining_rates.json:ro
      - /path/to/event-bot/events.db:/bots/events.db:ro
```

Then set `PRICE_BOT_DB=/bots/snapshots.db`, `PRICE_BOT_MINING_RATES=/bots/mining_rates.json` and
`EVENT_BOT_DB=/bots/events.db` in `site.env`. Points to know:

- The files must exist before `docker compose up`: Docker turns a missing bind source into an
  empty directory.
- They must be readable for uid 1000.
- A mount follows the file: if a bot replaces its file, restart the site.

### Start (Caddy mode)

```sh
cd /opt/seasonal-entertainment/deploy/site
install -d -o 1000 -g 1000 /var/backups/seasonal   # the image's "node" user is uid 1000
sed -i "s/^COMMIT_SHA=.*/COMMIT_SHA=$(git rev-parse HEAD)/" .env
docker compose up -d --build
curl -s https://<SITE_DOMAIN>/api/health    # {"ok":true,...,"commit":"…"}
```

The first start adds the info pages, events, games entry, chat rooms and stickers.

### nginx mode by hand

1. In `deploy/site/`, give the site `ports: ['127.0.0.1:3800:3800']` and Caddy
   `profiles: [caddy]` in a `docker-compose.override.yml`.
2. Add a port-80 server block for `<SITE_DOMAIN>` that serves `/.well-known/acme-challenge/` from
   a webroot (e.g. `/var/www/seasonal-acme`). Then `nginx -t` and `systemctl reload nginx`.
3. Get the certificate:
   `certbot certonly --webroot -w /var/www/seasonal-acme --cert-name seasonal-site -d <SITE_DOMAIN>`.
4. Add the 443 block. It proxies to `http://127.0.0.1:3800` with `X-Forwarded-For $remote_addr`
   and `X-Forwarded-Proto https`, a WebSocket upgrade for `/ws/chat`, and
   `client_max_body_size 30m`. Then `nginx -t` and a reload.
5. For calls, do the same for `<CALLS_DOMAIN>` towards `http://127.0.0.1:7880` (WebSocket
   upgrade for everything).
6. Copy its `fullchain.pem` and `privkey.pem` to `/etc/seasonal/calls-cert/` from a certbot deploy
   hook, so renewals reach LiveKit.

`deploy/install/lib/nginx.sh` writes exactly these files; read it for the full text.

### The call service

On the same server, after the site's proxy has the calls certificate:

```sh
cd /opt/seasonal-entertainment/deploy/calls
cp .env.example .env && chmod 600 .env
#   LIVEKIT_KEYS="<CALLS_API_KEY>: <CALLS_API_SECRET>"   (as in site.env)
#   CALLS_DOMAIN=<CALLS_DOMAIN>
#   CALLS_CERT_DIR=/etc/seasonal/calls-cert
../site/calls-cert.sh seasonal-site-caddy-1 <CALLS_DOMAIN> /etc/seasonal/calls-cert "$PWD" || true
docker compose up -d
```

In Caddy mode, install the daily hand-over: copy `../site/systemd/seasonal-calls-cert.*` to
`/etc/systemd/system/`, replace `CALLS_DOMAIN_HERE`, and enable the timer. On its **own server**
instead: copy `deploy/calls/` there, set `ACME_EMAIL`, start it with
`docker compose --profile proxy up -d` (its own Caddy), and remove `calls.caddy` from the site's
server (docs/CALLS.md, "Moving the call service").

### Call load test

To see what the call service carries on this server, run `sudo ./deploy/calls/loadtest.sh` in
the checkout (about 10 minutes; docs/CALLS.md, "Load test"). It stops by itself when the server
gets too busy, and leaves nothing behind.

### Call recording

The installer sets this up with `RECORDING=yes`. By hand (docs/CALLS.md, "Recording"):
`deploy/calls/docker-compose.recording.yml` adds LiveKit's egress (records in its own Chrome;
limited to 3 CPUs and 3 GB, and a recording is counted at 2.0 CPUs, its `cpu_cost`) and Redis
(127.0.0.1 only, with a password: `REDIS_PASSWORD` in `deploy/calls/.env`, made by the installer, read by Redis, LiveKit and egress). Egress takes a recording only when that cost fits its free CPUs; with its
default cost (4) and the earlier 2-CPU limit it declined every one, and the start timed out
(fixed 2026-11-06). Memory: a recording on the VPS peaked at 1.79 GB (2026-11-06), too close to
the earlier 2 GB. Chrome's font cache is the volume `egress-cache`, filled once by the one-shot
service of the same name before egress starts, so the first recording after an update does not
wait for Chrome to build it (docs/CALLS.md, "Recording"; fixed 2026-11-09). In `deploy/calls/.env` set `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` (the same
pair), `REDIS_PASSWORD` (any long random value, `openssl rand -hex 32`) and `RECORDINGS_DIR=<site-data mountpoint>/media/recordings`
(`docker volume inspect seasonal-site_site-data --format '{{ .Mountpoint }}'`). That folder must
be owner uid 1000 (the site, which reads and deletes recordings), group 0 with write (the egress
image's user, uid 1001, group 0, writes them) and setgid: `chown 1000:0` and `chmod 2775` on the
folder itself (the installer does this on every run, `prepare_recordings_dir` in
`deploy/install/lib/services.sh`; before 2026-11-06 it was 755 1000:1000, and every recording
failed at its end with "permission denied"). In `site.env` set
`CALLS_RECORDINGS_DIR=/data/media/recordings` and `CALLS_EGRESS_OUTPUT_DIR=/recordings`. Start
with both compose files. Size: at most about **480 MB per recorded hour** (a moving test camera
measured about 270 MB); plan the disk and the backups by the hours recorded.

### The first admin

With `BOOTSTRAP_TOKEN` set in `site.env` and the site restarted:

```sh
cd /opt/seasonal-entertainment/deploy/site
read -rs PW && printf '%s\n' "$PW" | docker compose exec -T site \
  node scripts/bootstrap-admin.mjs <admin name> <admin email>; unset PW
```

The script derives the salt and auth key inside the container, as a browser does. The password
itself goes nowhere. Then log in, set up 2FA, remove `BOOTSTRAP_TOKEN` and run
`docker compose up -d`.

### Backups by hand

```sh
cp /opt/seasonal-entertainment/deploy/site/systemd/seasonal-backup.* /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now seasonal-backup.timer
systemctl start seasonal-backup.service && ls /var/backups/seasonal
```

## Files

| File                                                                       | What                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `deploy/install.sh`                                                        | the one-command installer (entry: options, the install flow)                                                                                                                                                                                                                                                                   |
| `deploy/install/lib/`                                                      | its parts: prompts, long steps and state, detection, packages, configuration, nginx and its answer for unknown names, the event bot's and the price bot's admin pages (`bot-admin.sh`, `price-bot-admin.sh`, the shared `bot-embed.sh`), firewall, services, automatic security updates, snapshot/status/uninstall, `--update` |
| `deploy/install/answers.example`                                           | the answers file for unattended runs                                                                                                                                                                                                                                                                                           |
| `deploy/install/certbot-hook.sh`, `deploy/install/caddy/www.caddy`         | nginx mode: hands renewed certificates on; Caddy mode: the www redirect                                                                                                                                                                                                                                                        |
| `deploy/test/`                                                             | the installer's end-to-end tests (`run.sh`, `checks.sh`, `checks-bot-admin.sh`, `stub-bot.py`; systemd Ubuntu containers, Pebble, test DNS)                                                                                                                                                                                    |
| `deploy/site/Dockerfile`                                                   | the image: multi-stage, production build, non-root `node` user, base image pinned by digest, `apt-get upgrade` and no npm, npx or corepack in the runtime stage                                                                                                                                                                |
| `deploy/site/docker-compose.yml`                                           | site + Caddy; volumes for the database and media, backups on the host                                                                                                                                                                                                                                                          |
| `deploy/site/Caddyfile`, `caddy/calls.caddy`                               | HTTPS for both domains; wss to LiveKit                                                                                                                                                                                                                                                                                         |
| `deploy/site/.env.example`                                                 | compose settings (domains, ACME email and CA, commit, sites folder)                                                                                                                                                                                                                                                            |
| `deploy/site/calls-cert.sh`                                                | Caddy mode: Caddy's calls certificate → LiveKit's TURN                                                                                                                                                                                                                                                                         |
| `deploy/site/systemd/`                                                     | the backup and certificate timers                                                                                                                                                                                                                                                                                              |
| `deploy/calls/`                                                            | the call service (docs/CALLS.md); `Caddyfile` for its own server                                                                                                                                                                                                                                                               |
| `deploy/calls/docker-compose.recording.yml`                                | optional: call recording (egress and Redis)                                                                                                                                                                                                                                                                                    |
| `scripts/backup.mjs`, `scripts/restore.mjs`, `scripts/bootstrap-admin.mjs` | operations, inside the site container                                                                                                                                                                                                                                                                                          |
| `deploy/pc/`                                                               | the PC side of the backups: Windows `Get-SeasonalBackups.ps1` (the daily task), `SeasonalBackups.psm1`, `SeasonalBackups.Tests.ps1`; Linux and macOS `get-seasonal-backups.sh` (cron or launchd), `get-seasonal-backups.test.sh`                                                                                               |
| `.dockerignore`                                                            | keeps data, secrets and build output out of the image                                                                                                                                                                                                                                                                          |
