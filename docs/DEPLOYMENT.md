# Deployment

How the site goes onto a server: **one command** on an Ubuntu 22.04 or 24.04 server
(`deploy/install.sh`, SE-INSTALL-1). The installer puts the site in Docker with automatic HTTPS,
adds the call service (optionally with recording) and the encrypted nightly backups, and creates
the first admin. It works on an empty server (the site brings its own Caddy) and beside an nginx
that already serves other sites. **First real deployment: 2026-11-01** (commit `d1f8837`, nginx
mode beside an existing nginx site, with calls, recording and backups).

This file is for the owner installing and running the site. The rest, by who needs it:

| For                                                                    | Read                                               |
| ---------------------------------------------------------------------- | -------------------------------------------------- |
| Backups, getting them to your PC, restore                              | [BACKUPS.md](BACKUPS.md)                           |
| The bots' admin pages inside the site                                  | [BOT-ADMIN-SETUP.md](BOT-ADMIN-SETUP.md)           |
| Testing the installer, the nightly checks, the manual steps, the files | [DEPLOYMENT-REFERENCE.md](DEPLOYMENT-REFERENCE.md) |

Examples use `example.org` for the site and `calls.example.org` for the call service; put your
own names in their place.

## Requirements

- A server with **Ubuntu 22.04 or 24.04**, root access (`sudo`), about 2 CPU cores and 4 GB RAM
  for the site alone. Calls need more: one core per busy call room, plus one core while a
  recording runs (docs/CALLS.md, docs/SCALING.md).
- A domain with DNS **A records** pointing at the server: the site's name (`example.org`), the
  `www.` name if www should redirect, and the calls name (`calls.example.org`) if you want calls.
  Add **AAAA** records too, but only if the server has IPv6. The records must resolve **before**
  the installer runs, because the certificates are fetched during the run.
- Open ports: **80/tcp and 443/tcp** (certificates and the site; also 443/udp for HTTP/3 in
  Caddy mode). With calls also **7881/tcp, 3478/udp, 5349/tcp and 50000–50499/udp**. Port 7880
  (LiveKit's signalling) stays closed: it is reached only through the proxy. LiveKit
  listens there on 127.0.0.1; in Caddy mode also on the Docker bridge's address
  (`LIVEKIT_BIND_EXTRA` in `deploy/calls/.env`, set by the installer), because the site's Caddy
  container reaches it there; never on every address.
- Ports 80 and 443 either free, or held by nginx (see "The two modes").
- Outgoing internet: Docker's and Ubuntu's package repositories, mirror.gcr.io (Google's mirror of Docker Hub), the npm registry
  (the image is built on the server) and Let's Encrypt.

## The one command

On the server, get the code and run the installer as root, in one line:

```sh
git clone https://github.com/weudlll-cyber/seasonal-entertainment.git /opt/seasonal-entertainment && sudo /opt/seasonal-entertainment/deploy/install.sh
```

It needs git, which Ubuntu servers usually have; if not, `sudo apt-get install -y git` first.
Writing to `/opt` needs root: run it as root, or as `sudo git clone …` for the first half.
**The checkout must be root's** (since 2026-11-04): root runs its files, so the installer stops
at once, before anything changes, when the checkout or any folder above it is not owned by root
or is writable by its group or by others, and names that folder. A checkout cloned as another
user: `sudo chown -R root:root <checkout> && sudo chmod -R go-w <checkout>`, then run again. The
repository is public, so the clone needs no GitHub login on the server. Any folder works; the
installer remembers where it ran. After the questions, a run on a fresh server took about 6
minutes (first deployment), most of it installing Docker and building the image. It writes one
plain line per step (`[install] …`) and says before the long ones (installing Docker, building
the image, starting the call service) roughly how long they take. While a step runs longer than
15 seconds, a line `still working (m:ss): <step>` follows every 20 seconds, so a pause is never
silent; the output of apt and Docker is kept aside and shown (its last 25 lines) only when the
step fails. On any failure it stops, says what failed, and prints the command that undoes the
run (see "Rollback").

### What it asks

| Question                         | Answers-file key                                                                 | Notes                                                                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| The site's domain                | `SITE_DOMAIN`                                                                    | e.g. `example.org`                                                                                                                    |
| Should www redirect to it?       | `WWW_REDIRECT`                                                                   | `yes`/`no`; `www.example.org` then needs its own A record                                                                             |
| The call service's domain        | `CALLS_DOMAIN`                                                                   | e.g. `calls.example.org`; empty: no calls (explained below)                                                                           |
| Record calls?                    | `RECORDING`                                                                      | `yes`/`no`; only with calls (explained below; docs/CALLS.md, "Recording")                                                             |
| Email for Let's Encrypt          | `ACME_EMAIL`                                                                     | certificate notices                                                                                                                   |
| The bots' files                  | `PRICE_BOT_DB`, `PRICE_BOT_MINING_RATES`, `EVENT_BOT_DB`                         | paths on this server; empty: that data source stays off (docs/BOTS.md)                                                                |
| The age public key for backups   | `BACKUP_RECIPIENT`                                                               | `age1…`; empty: add later with `--backups` (see [BACKUPS.md](BACKUPS.md))                                                             |
| CoinGecko Demo API key           | —                                                                                | hidden, on a terminal, once; empty: no prices; later with `--coingecko`                                                               |
| Discord login                    | `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `DISCORD_CLIENT_SECRET_FILE`            | once; the secret from a file or typed hidden; empty: none; later with `--discord` ("Discord login")                                   |
| The event bot's admin page       | `BOT_ADMIN_URL`, `BOT_ADMIN_TOKEN_FILE`, `BOT_ADMIN_TOKEN_KEY`                   | nginx mode only; empty: none, not asked again; later with `--bot-admin` ([BOT-ADMIN-SETUP.md](BOT-ADMIN-SETUP.md))                    |
| The price bot's admin page       | `PRICE_BOT_ADMIN_URL`, `PRICE_BOT_ADMIN_TOKEN_FILE`, `PRICE_BOT_ADMIN_TOKEN_KEY` | nginx mode only; admins only; empty: none, not asked again; later with `--price-bot-admin` ([BOT-ADMIN-SETUP.md](BOT-ADMIN-SETUP.md)) |
| Embedded games                   | `BINGO`, `MINI_GAMES`, `RACE`, `CASES` (yes/no)                                  | default no; each asked once; later with `--bingo`, `--mini-games`, `--race`, `--cases` ("Embedded games")                             |
| The first admin's name and email | `ADMIN_NAME`, `ADMIN_EMAIL`                                                      | asked at the end                                                                                                                      |
| The first admin's password       | —                                                                                | **always** typed on the terminal, shown as `*`; never from a file or flag                                                             |

Before the calls question, the installer explains on the terminal what calls are (voice and
video rooms on the site: a stage with up to 10 speakers and up to 200 listeners), what they need
(a second domain whose A record points at the server, the extra ports, about one CPU core per
busy call), and that an empty answer is the safe choice when unsure. Before "Record calls?" it
says the same for recording (organisers and admins record, everyone is told and must agree, up
to about 480 MB per recorded hour on the server and in the backups, about two more CPU cores (up
to three) while it runs; "no" when unsure). A question answered by the answers file or an earlier run is not asked,
and its explanation is not shown.

The password is typed with one `*` per character (backspace and Ctrl-U work). The
installer holds no copy of the site's rules: `scripts/bootstrap-admin.mjs` checks the name, the
address and the password with the site's own (`shared/accountRules.js`: a password of at least 10
characters and at most 72 bytes) and ends with exit code 2 and that rule's message, which the
installer shows before it asks again; so is a confirmation that differs, and the run goes on. The
password is never printed, logged or stored: it goes to `scripts/bootstrap-admin.mjs` on stdin.

For an unattended run, copy `deploy/install/answers.example` somewhere **outside** the checkout,
fill it in, and run `sudo ./deploy/install.sh --answers /root/answers.txt` (add `--yes` so it
never asks; the admin password is still typed when it gets there). The answers file holds no
secrets. Answers given once are remembered in `/etc/seasonal/install.conf` (root only, no
secrets), so a later run asks nothing it already knows.

The CoinGecko key is a secret: it is typed on the terminal (shown as `*`) and stored only in
`deploy/site/site.env`. It is asked once. An empty answer (Enter) is remembered as
`COINGECKO=none` in `install.conf` (the answer, never a key), so re-runs and `--update` do not
ask again. A run with `--yes` or without a terminal never asks and remembers nothing.

#### Changing an answer later

Run the installer again with an answers file that holds only the keys to change; the others come
from `/etc/seasonal/install.conf`. For example, to add calls later:

```sh
printf 'CALLS_DOMAIN=calls.example.org\nRECORDING=no\n' > /root/calls.txt
sudo ./deploy/install.sh --answers /root/calls.txt
```

An empty value in the file does not remove a remembered answer.

To set the CoinGecko key later (or change it), run `sudo ./deploy/install.sh --coingecko`: a
re-run that asks for the key again on the terminal. Enter there removes a stored key. It also
goes with `--update` (`--update --coingecko`), not with `--yes`.

To embed the event bot's admin page later, or change or remove it, run
`sudo ./deploy/install.sh --bot-admin`, or give its keys in an answers file ("The event bot's
admin page"). The price bot's page (admins only) is the same with `--price-bot-admin` ("The
price bot's admin page").

### What it does

1. Checks the system (Ubuntu 22.04/24.04) and what listens on ports 80 and 443, then decides the
   mode (next section).
2. Writes a **snapshot** of everything it may touch to `/var/backups/seasonal-install/<time>/`:
   a copy of `/etc/nginx`, the ufw rules, its own state, and the commit. It prints the rollback
   command.
3. Installs what is missing: curl, openssl, git, Docker Engine with the Compose plugin (from
   Docker's repository), and certbot in nginx mode. It never upgrades or removes other packages.
   apt runs with `NEEDRESTART_MODE=l`: Ubuntu's needrestart still scans the processes after an
   install (shown as "still working"), but only lists what would need a restart and never asks
   or restarts another service (another site's nginx, ssh) during the run; `sudo needrestart`
   shows the list later.
4. Makes every secret on the server: the session secret, the key that encrypts 2FA secrets
   (`SECRET_ENCRYPTION_KEY`), the key of the 2FA recovery codes (`RECOVERY_CODE_KEY`, decided
   2026-11-22), the bootstrap token, and the call service's key pair. Secrets are never printed.
   They are written to `deploy/site/site.env`, `deploy/site/.env` and `deploy/calls/.env` (mode
   600, never committed). A secret that already exists is kept; one that is missing is made on
   a re-run or `--update` too (so the first `--update` after 2026-11-22 adds
   `RECOVERY_CODE_KEY` to a running site). Each of the two 2FA keys also gets a root-only copy,
   `/etc/seasonal/secret-encryption-key` and `/etc/seasonal/recovery-code-key`. When either key
   is made, the end of that run says once "KEEP SAFE" and how to copy both off the server (see
   "What you still do yourself"); later runs do not repeat it (`--help` always says it). Tests:
   `bash deploy/test/recovery-key.test.sh` (CI too).
5. Firewall: if **ufw is active**, it adds only the rules the chosen features need **and no
   existing rule allows yet**, and lists them in `/etc/seasonal/ufw-added`. An existing rule
   counts when it lets the port in from anywhere: also a combined rule (`80,443/tcp`), a range
   (`50000:60000/udp`), a port without protocol (`7881`) or an app profile (`Nginx Full`). A
   rule limited to one source address, one interface or a rate (`limit`) does not count. IPv4
   and IPv6 are checked separately (ufw keeps them in `user.rules` and `user6.rules`): when only
   one of them is missing, only that one is added (e.g. `ufw allow to ::/0 port 5349 proto tcp`).
   A rule ufw already had is never counted as the installer's, and `--uninstall` removes exactly
   the ones listed. If ufw is inactive, it enables nothing and
   prints the ports that must be open. It never changes SSH, users or rules it did not add.
6. Builds the site image with the commit, starts the site, and waits for
   `https://<site>/api/health` over HTTPS.
7. Starts the call service (and the recording add-on) and checks it answers on
   `https://<calls domain>`.
8. Creates the **first admin** with the password typed on the terminal. It then removes
   `BOOTSTRAP_TOKEN` and restarts the site. Log in at `https://<site>/login`; admins set up 2FA
   first.
9. With an age public key: sets up the nightly backup, runs one at once, and checks that it is an
   encrypted `.tar.age`. Every run does so (one backup per run); its line says "the first one"
   only when there was no backup yet, "a new one now" otherwise. The re-run of `--update` takes
   none: the update took its own before the new code ("Updating").

### The two modes

| On ports 80/443 | Mode      | What the installer does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| nothing         | **Caddy** | The site's own Caddy (`deploy/site/docker-compose.yml`) gets and renews the certificates and forwards both names. The calls certificate goes to LiveKit's TURN through `seasonal-calls-cert.timer`.                                                                                                                                                                                                                                                                                                                                                                                                             |
| nginx           | **nginx** | Adds **only its own** files (`zz-seasonal-site.conf`, `zz-seasonal-calls.conf` in `sites-available`, linked into `sites-enabled`, or in `conf.d`). It never edits existing files, and it stops if another server block already claims one of its names. Certificates come from certbot by webroot (`seasonal-site`, `seasonal-calls`); an existing certbot setup and its renewal timer are reused. A deploy hook (`/etc/letsencrypt/renewal-hooks/deploy/seasonal.sh`) hands the renewed calls certificate to LiveKit and reloads nginx. The site listens on `127.0.0.1:3800` only, and Caddy is never started. |
| anything else   | —         | Stops with a message and changes nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

In nginx mode every change runs `nginx -t` before `systemctl reload nginx` (never a restart), and
a file that fails the test is put back as it was. Only the first run starts with port 80 alone
(certbot proves the names there); once the certificates exist, a re-run writes the full files at
once, so the site never loses HTTPS during an update.

The other sites keep answering for their own names, with their own certificates.

#### Unknown names stay with the other sites

Requests on 443 for **no known name** (by IP address, or without SNI) get the same answer after a
run as before it (`deploy/install/lib/nginx-default.sh`). nginx gives them to the
`default_server` of the address or, if no server is marked so, to the first server it loaded that
listens there; it reads a folder in name order. For IPv4 and IPv6 separately:

- **Another site has a `default_server` for 443**: it stays the answer; the installer's files
  never carry `default_server` then.
- **Other sites listen on 443, none marked `default_server`**: the installer's files are named
  `zz-seasonal-*.conf`, so they load after the other sites' files. Before every reload it reads
  the load order from `nginx -T`; if one of its servers would still come first on port 80 or 443
  (a file that sorts after `zz-`, or a server in `nginx.conf` itself), it puts its files back and
  stops: mark the server that should answer with `listen 443 ssl default_server;` in your own
  file and run it again.
- **No other site listens on 443** (nginx only on port 80, or only on IPv4 while the installer
  also listens on IPv6): before the run nothing answered TLS there. A server of the installer's,
  marked `default_server` with `ssl_reject_handshake on`, keeps it that way: such a request gets
  no certificate and no page. This needs nginx 1.19.4 or newer (Ubuntu 24.04 has 1.24). Ubuntu
  22.04's nginx 1.18 cannot reject a handshake: there the site's own server becomes the answer
  for unknown names, the installer says so in a warning, and the check below allows exactly that
  change (a self-signed catch-all instead would only trade one wrong certificate for
  another).

After every reload the installer compares the certificate nginx shows without SNI
(`openssl s_client -connect 127.0.0.1:443 -noservername`, and `[::1]:443` with IPv6) with the
one before the run. If it changed, the previous files come back, nginx reloads, and the run stops
with both fingerprints.

#### Unknown names: a catch-all

The installer closes the door on port 80 too (decided 2026-11-02 as an option for the owner's
server, made part of the installer 2026-12-27): a request for a name no site serves, by IP address,
without a name or with a stranger's, gets **no answer at all** instead of the distribution's
welcome page. It writes `zz-seasonal-catch-all.conf`: one server marked `default_server` on
port 80 (IPv4, and IPv6 when the server speaks it) with `return 444`, which closes the
connection. On 443 the reject server of the list above does the same where no other site
listens; where another site does, its answer stays (the installer never takes it over).

The welcome page is switched off with it: the installer removes the link
`/etc/nginx/sites-enabled/default` (only that link, and only while it points to
`sites-available/default`; the file stays), since two default servers for port 80 are an nginx
error. Like every change to nginx it is checked with `nginx -t` first, reloaded (never
restarted), and put back if a check fails. If another site is already the `default_server` of
port 80 (for example a catch-all of your own), the installer adds nothing and says so.
`--uninstall` removes the installer's file and leaves the welcome page off; to bring it back:
`ln -s /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default` and reload nginx.
The installer tests' nginx scenario checks that port 80 is closed after the install and after
`--update`, and that 443 keeps the other site's answer.

### Discord login

Members log in with Discord and show their steps from the Seasonal Tokens Discord server
(docs/AUTH.md, "Discord"). It is optional: without it, the site has no Discord button and
everything else works.

**At Discord** (the Developer Portal, the application's OAuth2 page):

- **Redirects**: exactly `https://<your domain>/api/auth/discord/callback`. Discord compares it
  character for character. Type it, don't paste it: on 2026-11-02 the entries carried three
  invisible leading spaces, and every login failed with "Invalid OAuth2 redirect_uri" until they
  were typed again. To check, choose that redirect in the portal's URL generator: the URL it
  builds must contain `redirect_uri=https%3A...` with no `+` before it.
- **Public client**: off (the server keeps the secret).
- No bot is needed, and none should be added to the Seasonal Tokens server: the site reads a
  member's roles with their own consent (scope `guilds.members.read`).
- Worth setting: the links to the terms and the privacy page (shown on Discord's consent page).

**On the server**: the installer asks once, on a terminal, after the CoinGecko key:

- the application's **client id** (Enter: no Discord login; remembered as `DISCORD=none` and not
  asked again);
- the **Seasonal Tokens server's id** (default `902220302199689266`);
- the **client secret**: the path of a file holding it, or typed hidden (`*`). It is stored only
  in `deploy/site/site.env` (mode 600) and never shown or logged. A file is the safer way (no
  terminal history); delete that file afterwards. A secret (like the CoinGecko key) with a `$`, a
  quote, a backquote, a backslash, a line break or ` #` in it is refused before anything is
  changed, because the env file would read it differently from what was typed; the refusal does
  not show it.

The answers file takes `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID` and `DISCORD_CLIENT_SECRET_FILE`
(the secret itself never goes into it). To add, change or remove it later, run
`sudo ./deploy/install.sh --discord`; Enter at the client id there removes the settings. It also
goes with `--update` (`--update --discord`), not with `--yes`. The site then reads
`DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID` and `DISCORD_CLIENT_SECRET`; the redirect it sends to
Discord is `PUBLIC_ORIGIN` + `/api/auth/discord/callback` (docs/ARCHITECTURE.md, "Runtime
configuration").

The steps ship with their role ids and icons (`server/src/discord/seed/`, inserted on the first
start into a database that never had steps); Admin → Discord steps changes them.

### Embedded games

Game developers: [GAME-INTEGRATION.md](GAME-INTEGRATION.md) brings together the website
contracts, game-side requirements and acceptance checklist.

Four games can run inside this site, each its own project with its own installer (decided
2026-11-04; the race 2026-11-11, Cases 2026-11-21): Seasonal Bingo Royale at
`https://<site domain>/games/bingo`, Seasonal Mini Games at `https://<site domain>/games/mini-games`,
Seasonal Race at `https://<site domain>/games/race` and Seasonal Cases at
`https://<site domain>/games/cases`. Adding a further game: docs/ADDING-A-GAME.md. Players sign in there with this site's login
(docs/AUTH.md, "Embedded games"), and each game shows this site's chat in its own room
(docs/EMBED.md). This installer only prepares the site (`deploy/install/lib/games.sh`); each
game's installer writes its own route file and never edits this site's files.

- **The questions**, one per game, default no, each asked once on a terminal and remembered in
  `install.conf`:

  | Question                                                     | Answer key   | Asks again     |
  | ------------------------------------------------------------ | ------------ | -------------- |
  | "Will Seasonal Bingo Royale be embedded at /games/bingo?"    | `BINGO`      | `--bingo`      |
  | "Will Seasonal Mini Games be embedded at /games/mini-games?" | `MINI_GAMES` | `--mini-games` |
  | "Will Seasonal Race be embedded at /games/race?"             | `RACE`       | `--race`       |
  | "Will Seasonal Cases be embedded at /games/cases?"           | `CASES`      | `--cases`      |

  `sudo ./deploy/install.sh --bingo`, `--mini-games`, `--race` or `--cases` asks that one again,
  also with `--update` (not with `--yes`); `BINGO=yes|no`, `MINI_GAMES=yes|no`, `RACE=yes|no`
  and `CASES=yes|no` in an answers file. An unattended run never asks and keeps what was remembered (no when nothing was).

- **The order**: a game's own installer stops before it changes anything when this site was not
  prepared for that game. So first this installer with the game's flag (for example `--bingo`),
  answered yes, then the game's installer (seen on 2026-12-01 with Bingo).

- **An install from before Mini Games** (`BINGO` remembered, no `MINI_GAMES`): `--update` on a
  terminal asks the Mini Games question once; an unattended one keeps Bingo as it was and
  remembers Mini Games as no. Nothing else to do. An install from before the race (no `RACE`)
  or before Cases (no `CASES`) is the same: asked once on a terminal, no when unattended.
- **A game's chat room** appears on the site's next start once its slug is in `GAMES_EMBEDDED`
  (for example `cases`, room "Seasonal Cases"; docs/EMBED.md, "The embedded games' rooms").
- **With any game yes**: the games' sync token is made once, 64 hex characters, in
  `/etc/seasonal/games-sync-token` (root, mode 600, never printed or logged; kept on every later
  run; one token for all games), and `site.env` gets `GAMES_EMBEDDED` (the games answered yes,
  e.g. `bingo,mini-games`) and `GAMES_SYNC_TOKEN` (its value). With every game no, neither; the games'
  routes then answer 404. Each game's installer reads the
  token from that file and sends it as `X-Games-Sync-Token` to the account-changes feed.
- **A member's results on their profile** (optional, decided 2026-11-14): the site asks
  each game at `GAMES_LOCAL_ORIGINS` in `site.env` (e.g. `bingo=http://host.docker.internal:4310`)
  with the same token (docs/GAME-INTEGRATION.md, section 7). The installer neither asks for it
  nor gives the site container a way to the host yet; without it no game is asked and no card
  shows.
- **nginx mode**: the site's server block (its domain's, on 443) holds exactly
  `include /etc/seasonal/routes/*.conf;`, and the folder `/etc/seasonal/routes/` (root, 755) is made
  on every run if missing. Each game's installer puts its file there (it holds a proxy secret,
  mode 600). This installer never reads, logs, copies, backs up or removes files in it; `nginx -t`
  passes with the folder empty, and a broken file there makes the usual check fail before a
  reload. The same server block denies every game's feed, `/api/games/bingo/account-changes`,
  `/api/games/mini-games/account-changes`, `/api/games/race/account-changes` and
  `/api/games/cases/account-changes` (`deny all`, 403), in any letter case
  (`location ~* ^/api/games/<slug>/account-changes`: the site's router ignores letter case, so
  `/api/games/race/Account-Changes` must be denied too; 2026-11-13), whether the game is on or not: a game
  reads its feed over the site's local port, `http://127.0.0.1:<port>`, the port in
  `/etc/seasonal/site-local-port` (root, 644; written on every run, 3800).
- **Own-Caddy mode**: the site block of `deploy/site/Caddyfile` has
  `import /etc/caddy/routes/*.caddy`, and `deploy/site/routes/` is mounted there (kept in git by
  its `.gitkeep`; anything else in it is ignored by git). Every game's feed answers 404 there. The site's
  port is not published on the host in this mode, so no port file is written: a game reaches the
  feed only from the site's Docker network (`http://site:3800`).
- Tests: `bash deploy/test/games.test.sh` (CI too; with Docker it also runs the real nginx and
  the site's Caddy).

### HSTS for the whole host

`Strict-Transport-Security` tells a browser to use https only for the site's name. The app sends
it on its own pages (helmet, `server/src/http/securityHeaders.js`: `max-age=31536000;
includeSubDomains`, a year, no `preload`). The games' routes the proxy imports (`/games/<game>/…`
and the games' own API paths) are answered by the games, which leave HSTS to the website, so a
visitor who opened a game first got none until a page of the site. Since 2026-11-23 the site's
proxy sends it for every route of the host, in both modes, with the same value, and **never
twice**: only where the answer has none of its own.

- **Caddy** (`deploy/site/Caddyfile`): `header ?Strict-Transport-Security "…"` in the site's
  block; the `?` sets it only where no handler has set it, so the site's pages keep helmet's and
  the imported game routes and the denied feeds get Caddy's.
- **nginx** (`nginx.sh`, the site's file `zz-seasonal-site.conf`): a `map` of the upstream's
  `Strict-Transport-Security` that is empty where the upstream sent one, and a server-level
  `add_header Strict-Transport-Security $seasonal_hsts always;`. nginx adds no header with an
  empty value, so the same rule holds, error answers included. Two things follow from it: a
  game's route file must not define `add_header` itself (nginx would then drop the server's
  header in that location; the game's own installer would have to repeat the line), and the
  event bot's admin location repeats it (`bot-admin.sh`).
- Not changed: the calls domain and the `www` redirect are other hosts and send none of their
  own; the plain-http port only redirects (browsers ignore the header there).
- `deploy/test/games.test.sh` runs the real nginx and the site's Caddy (Docker) with a game's
  route file and checks the header on that route, on a denied feed, on a page of the site that
  sends its own (kept, once) and on one that sends none. `server/test/securityHeaders.test.js`
  pins the app's value, which both proxies must equal.

It takes effect on a server at its next `--update`; nothing is changed by hand. The game
repositories are not changed.

### Web push

The site sends one web push, "<call title> has started", to the devices of members who turned
it on (docs/CALLS.md, "Push when a call starts"; decided 2026-11-10). Nothing to answer:

- **The keys**: the installer makes the site's VAPID key pair once with openssl (a P-256 key) into
  `site.env` as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (mode 600, never printed or logged;
  `deploy/install/lib/push.sh`). Every re-run and `--update` keeps them: the members'
  subscriptions are bound to the public key. Only a half pair (one key removed by hand) is made
  again whole. Without both keys the site has no push and the account page no switch.
- **Backups and restoring**: like the other secrets in `site.env`, the keys are not in the
  backups; the subscriptions are (the database). On the same server nothing changes. **On a new
  server**, put the old `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` into `deploy/site/site.env`
  with the old `SECRET_ENCRYPTION_KEY` ([BACKUPS.md](BACKUPS.md), "Restoring") before the restore; with new keys the
  restored subscriptions are dropped at the next call start and members turn the switch on
  again.
- No firewall change: the site posts to the browsers' push services over https, outbound only.

### An e-mail when the site is down

Decided 2026-11-14, running on the live server. A watchdog on the server sends one e-mail when
the site, the call service or an embedded game stops answering, and one when everything it
watches answers again:

- **The watchdog** (`deploy/site/watchdog/seasonal-watchdog.sh`) runs on the host, every 2
  minutes (`seasonal-watchdog.timer`, installed and enabled by every installer run, removed by
  `--uninstall`), not in a container and not tied to Docker, so it also works while the site or
  Docker is down. It asks `https://<site>/api/health`, with calls set up
  `https://<calls domain>/`, and **every embedded game answered yes** (`BINGO`, `MINI_GAMES`,
  `RACE`, `CASES` in the installer's state; decided 2026-11-25) at its health address, all
  through this server's own web server (`curl --resolve` to 127.0.0.1; DNS is not asked; any
  answer under 400 counts, a timeout is 10 seconds). Each game's health address is
  `game_health_path` in `deploy/install/lib/games.sh`; the list per game is in
  docs/GAME-INTEGRATION.md, "A game's health address". The installer lists
  the games in `/etc/seasonal/watchdog.env` (`WATCH_GAMES`), so a game turned to no is no longer
  asked after the next installer run or `--update`, and nothing of it stays in the state. After
  **2 failed checks in a row** (2 to 4 minutes: a restart or one slow answer sends nothing) it
  sends one "Down" e-mail naming every part that failed ("the site, Bingo and Cases did not
  answer…"); once everything it watches answers again, one "Back up" e-mail; nothing in
  between. A mail that cannot be sent is tried
  again on the next run. Its state is in `/var/lib/seasonal-watchdog/` (root, 700); its log is
  the journal (`journalctl -u seasonal-watchdog.service`), never with the password.
- **The recipient**: Admin → Settings → **Alerts → "Outage alert address"** (one address;
  empty: no e-mails). The site writes it into `outage-alert-address` in its data volume
  (`/data` in the container; on the host the volume's folder, which the watchdog reads while
  the site is down; `server/src/alerts/`). **"Send a test e-mail"** under it asks the watchdog
  for one: it goes out on the next run, within 2 minutes, and the page shows whether it was
  sent or why not ("Check again"). The watchdog runs as root but never writes into that folder
  as root: it writes the result (`outage-test-result`) as the folder's owner (`setpriv`), so a
  link the container planted there reaches nothing the container could not touch itself
  (`deploy/test/watchdog.test.sh`, the root test).
- **The mail account** that sends: the installer asks once, optionally, for the SMTP server
  (e.g. `smtp.gmail.com`; Enter: no e-mails, not asked again), its port (587, STARTTLS; 465 for
  TLS), the user (the full address for Gmail) and the password (typed, not shown; in an answers
  file `OUTAGE_SMTP_PASSWORD_FILE`, a file holding it). They go into
  `/etc/seasonal/outage-smtp` (root, mode 600, never printed or logged; `SMTP_TLS=none` there
  only for a relay on this server), kept on every later run and `--update`;
  `sudo ./deploy/install.sh --outage-mail` asks again (also together with `--update`, like the other "ask again" options; not with `--yes`). The site never sees the password: only
  the watchdog sends, with `curl` (no other package), the password handed to it on its
  standard input, never on a command line.
- **A Google app password** (for a Gmail address such as the site's admin address): sign in
  to that Google account, turn on 2-Step Verification (Google account → Security), then open
  Google account → Security → **App passwords**, name it e.g. "Seasonal outage alerts" and
  create it. Google shows 16 letters once: type them at the installer's password question
  (spaces do not matter to Google, but type it without them). Revoking it there stops the
  e-mails; make a new one and run `--outage-mail`.
- **What it cannot report**: when the whole server is down (switched off, no network, the
  provider's outage), the watchdog is down with it and no e-mail comes. For that a monitor
  outside the server is needed, for example a free uptime service that checks
  `https://<site>/api/health` every few minutes and e-mails you.
- Nothing about members is stored for this: the address is the admins' own setting, the test
  request and its answer are times in two small files.
- Tests: `bash deploy/test/push.test.sh` (CI too).

### Automatic security updates and reboot

Decided 2026-12-03 (`deploy/install/lib/auto-updates.sh`; set up by hand on the server the same
day, now by the installer on every install, re-run and `--update`):

- **What is set**: `unattended-upgrades` is installed when missing and enabled
  (`/etc/apt/apt.conf.d/20auto-upgrades`: package lists and upgrades daily), so security
  updates install by themselves every night. `/etc/apt/apt.conf.d/51-auto-reboot` makes a
  reboot such an update needs happen at **04:30** (`Automatic-Reboot`, `-WithUsers` and
  `-Time "04:30"`, nothing else), after the backups at 03:30 and 03:33. An identical file is left
  alone; a differing one is replaced and the run says so in one line. The distribution's own
  `Allowed-Origins` stay as they are.
- **What is not automatic**: Docker updates, the other (non-security) updates and release
  upgrades (`do-release-upgrade`). Docker's repository is not added to the automatic origins,
  because a Docker update restarts every container (the site, the call service, a running call).
  Docker and every other pending update are installed by the monthly round
  ("Monthly maintenance"); a release upgrade changes the whole system and stays a separate,
  planned step with the owner. A plain install, re-run or `--update` never runs `apt upgrade`,
  a reboot or `do-release-upgrade`; only `--maintain` upgrades, and it never reboots by itself.
- **`--status`** shows `Reboot pending: yes (<packages>)` or `no` (from
  `/var/run/reboot-required` and its `.pkgs` file, names only) and whether the 04:30 reboot is
  configured. A system without apt skips all of this with one line.
- `--uninstall` leaves these files: they belong to the server, not to the site.
- Tests: `deploy/test/server-hardening.test.sh` (CI too: the two files, idempotence, the
  `--status` lines) and `deploy/test/checks.sh` (the Docker run).

### Monthly maintenance

Decided 2026-12-05: on the **first Saturday of every month** the owner runs a maintenance round
on the server. It installs **all** pending updates (not only security ones), **Docker
included**, with a reboot when one is needed, and checks the website and every game afterwards.
The nightly security updates and the 04:30 reboot above stay as they are. Release upgrades (for
example to 26.04) are a separate, planned step and never part of this round
(`deploy/install/lib/maintain.sh`):

```sh
sudo /opt/seasonal-entertainment/deploy/install.sh --maintain
```

`--maintain` does, in this order, and stops at the first failure:

1. **A backup first**, the same one `--update` takes (the fresh encrypted backup, or the local
   copy when backups are not set up), and prints where it is. If it fails, nothing is changed.
2. `apt-get update`, then a **simulation**: it prints what will be upgraded (a new kernel shows as
   `(new)`) and what apt holds back, each with apt's reason (kept back, or deferred by phasing:
   the distribution rolls some updates out in steps; they follow in a later round). If the upgrade
   would **remove** a package, it stops and changes nothing.
3. The upgrade: `apt-get upgrade --with-new-pkgs` (no questions; a package that needs a new
   dependency, such as a new kernel, is included; nothing is ever removed), existing config files
   kept (`--force-confdef --force-confold`), `needrestart` restarting the services that need it
   (`NEEDRESTART_MODE=a`). It prints what was upgraded. **When Docker is among the packages, all
   containers restart** (the site, the call service, a running call, the games).
4. **nftables and Docker.** Ubuntu's `nftables.service` loads `/etc/nftables.conf`, whose first
   line is `flush ruleset`: when that service is on (it is off by default on Ubuntu 24.04), a
   restart of it removes the rules Docker and ufw wrote (Ubuntu bug 1984043: the package once
   left the ruleset cleared after an upgrade). So when the `nftables` or `libnftables1` package
   was upgraded and the service is enabled or running, `--maintain` restarts Docker and reloads
   ufw, which write their rules again. With the service off nothing is done, and the reboot
   rebuilds everything anyway. The firewall setup itself is not changed.
5. If `/var/run/reboot-required` exists, it says so and prints the two commands to run next, and
   **does not reboot by itself**:

   ```sh
   sudo reboot
   sudo /opt/seasonal-entertainment/deploy/install.sh --check-all
   ```

   The outage watchdog (every 2 minutes) may send a "down" mail while the server restarts, and
   an "up" mail after it. Without a needed reboot, the check runs at once.

`--check-all` is read-only and can be run at any time. It prints `--status` and then one line per
check, and ends with `check-all: everything is healthy` or the number of problems (exit code 1):
the website's `/api/health`, each embedded game switched on (its health address, "A game's health
address" in docs/GAME-INTEGRATION.md), `sbr status` where Seasonal Bingo Royale's command is
installed (healthy, ready, authorize 204: its own output is shown), the running kernel and whether
a reboot is still pending (a problem), Docker's version, and whether every container runs (any
container that is not running, also another project's, is named as a problem, read with
`docker inspect`; a one-shot container, one that finished with exit code 0 and has restart policy
`no` (a migration job, a cache helper), is fine and is listed on one line as "finished (one-shot)").

Tests: `bash deploy/test/maintain.test.sh` (CI too; apt, systemctl, docker and the reboot are
stubs, nothing is upgraded): the backup first and the stop on a failed one, the apt flags, the
removal stop, the reboot branch, the nftables step, the check's summary and exit code.

### What you still do yourself

- **The monthly maintenance round** (first Saturday, above).
- **DNS records** (see "Requirements").
- **A provider firewall**, if your host has one in front of the server: open the same ports
  there. The installer prints them.
- **Copy the two 2FA keys off the server**, right after the first run, and again after the run
  that adds one (its end says "KEEP SAFE" once; `sudo ./deploy/install.sh --help` says it any
  time). Store them apart from the backups: without the encryption key, 2FA logins cannot be
  restored onto a new server; without the recovery code key, the recovery codes issued since
  2026-11-22 no longer work there (docs/AUTH.md). From your PC:

  ```sh
  scp root@<server>:/etc/seasonal/secret-encryption-key ./seasonal-secret-encryption-key
  scp root@<server>:/etc/seasonal/recovery-code-key ./seasonal-recovery-code-key
  ```

  On Linux or macOS, keep them readable for you only (step 5 of "Linux and macOS" in [BACKUPS.md](BACKUPS.md)).

- **Keep the age private key safe.** It is the only way to read the backups. Keep it on your PC
  plus one offline copy, and never on the server ([BACKUPS.md](BACKUPS.md), "Backups to your PC").
- SSH hardening (keys only, no root login) is your decision. The installer does not touch SSH.
  [DEPLOYMENT-REFERENCE.md](DEPLOYMENT-REFERENCE.md) shows the usual steps.

## Updating

```sh
sudo /opt/seasonal-entertainment/deploy/install.sh --update
```

`--update` (`deploy/install/lib/update.sh`) does, in this order:

1. Checks that the checkout can simply move forward, and stops with the reason, having changed
   nothing, if it cannot: tracked files are modified, the checkout has commits origin's default
   branch does not have (diverged), it is on another branch, or origin's default branch is
   unknown. It never resets, stashes or discards anything; fix such a checkout by hand.
2. With backups set up, takes a fresh backup and prints where it is
   (`/var/backups/seasonal/<time>.tar.age`). This is the update's only backup: the re-run in
   step 4 names it instead of taking a second one. Without backups set up, it makes a local copy
   of the database and the media folder instead (decided 2026-11-04,
   `deploy/install/lib/update-copy.sh`): the same backup code inside the running site, not
   encrypted, into `/var/backups/seasonal-update-copies/<time>/`, owned by root and readable
   only by root, the newest three kept. The site writes it inside its container (`/tmp`), and the
   installer fetches it as root with `docker compose cp` (since 2026-11-04): it never lies in a
   host folder of the container's user, uid 1000, which on a server may be a login account. It prints where the copy is. A failed copy stops the
   update before anything changed. To go back to it: `restore.mjs` takes the folder as it
   takes an unpacked backup (copy it under `/var/backups/seasonal/` first, [BACKUPS.md](BACKUPS.md), "Restoring").
3. Fetches and fast-forwards the checkout to origin's default branch (`master`), also from a
   detached checkout left by `--commit`, and prints the old and the new commit.
4. Runs **that** commit's installer as a plain re-run: no questions for remembered answers; it
   rebuilds the image and restarts what changed. The CoinGecko key is asked only if it was never
   answered (Enter: none, then never again); `--update --coingecko` asks it again,
   `--update --yes` never asks.

The trust model, accepted: the fetched commit's installer runs as root, and what makes it
trustworthy is the GitHub account and the transport; no signature of a commit or tag is checked.
A checkout other people can write to is refused (`refuse_unsafe_checkout`). Requiring a signed
tag for `--update` would need the owner to sign releases first.

For a specific version instead, `sudo ./deploy/install.sh --commit <tag or commit>` checks out
the ref and runs that commit's installer the same way (take a backup first:
`sudo systemctl start seasonal-backup.service`). `--update` and `--commit` do not go together.

A server installed before `--update` existed has an installer without it. The first time:

```sh
cd /opt/seasonal-entertainment && git pull --ff-only && sudo ./deploy/install.sh --update
```

Secrets, data, certificates and answers are kept. The site is down for the few seconds the
container needs to start. Chat connections reconnect by themselves, and running calls continue
when only the site changes. Database changes are additive (added on start).

### Dependency updates

New versions of what the site is built from arrive as pull requests from Renovate (the GitHub
app, installed 2026-11-10; configuration `renovate.json`, modelled on the game repositories).
Nothing reaches the server by itself: every update PR needs the owner's approval to merge
(master is protected, and its checks must pass), and the server gets it only with the next
`--update`.

- **Weekly**: one PR, "minor and patch updates", gathers every non-major update, digest and pin
  of the week; a new version waits 3 days first. A major update comes as its own PR.
- **Security fixes** come at once, labelled `security`, without the wait.
- **Where images come from** (decided 2026-12-16): a server pulls from Docker Hub. The Docker
  Hub images are written as `${SE_IMAGE_REGISTRY:-docker.io}/...` in the compose and script files
  (`SE_IMAGE_REGISTRY` is also the Dockerfile's build arg). Only the GitHub workflows set it, to
  Google's mirror `mirror.gcr.io` (same tags and digests, no account), because Docker Hub's
  anonymous pull limit is counted per address and GitHub's runners share theirs.
  `registryAliases` in `renovate.json` makes Renovate read these names and look versions up on
  Docker Hub. `deploy/test/renovate.test.sh` fails on an image that names neither a registry nor
  the variable.
- **What it covers**: the npm dependencies (pinned to exact versions), the GitHub Actions
  (pinned to commit SHAs), the images in `deploy/` (the Dockerfile's `NODE_IMAGE`, the compose
  files' LiveKit, egress, Redis and Caddy, by tag and digest), the CI's scanner images and
  shellcheck, and the LiveKit binary of the browser tests (`scripts/calls-binary.mjs`).
- **LiveKit** comes as its own PR, "LiveKit server": the server image and the browser tests'
  binary move together. Renovate changes the binary's version but cannot know its SHA-256
  values, so that PR's CI fails until the three checksums in `scripts/calls-binary.mjs` are
  updated from LiveKit's release (the download is checked against them). The PR's text says so
  (`prBodyNotes`, decided 2026-11-23): update the checksums from the release's `checksums.txt`
  and the docs naming the version (`docs/CALLS.md`) before merging.
- **`engines.node`** in `package.json` is the supported range, `>=22.22.0 <23 || ^24` (22.22.0 is the lowest Node 22 that
  react-router supports; narrowed 2026-12-01), and Renovate never
  pins or bumps it (decided 2026-11-30, after the first pinning PR had set it to one version the
  site does not run). Node itself is updated through the Dockerfile's image and the CI.
- `deploy/test/renovate.test.sh` (CI) checks that the configuration still finds those pins and
  keeps that note and that rule, that `engines.node` is the range, and that `vitest` and
  `@vitest/coverage-v8` have one version in every `package.json`: the first pinning PR (#84,
  2026-11-23) moved vitest to 5.1.1 but pinned the coverage plugin at 5.0.5, so a second vitest
  was installed and a client test failed.
- Not covered: the load test's `livekit-cli` image (`deploy/calls/loadtest.sh`), pinned by digest
  only; it is updated by hand when needed.

### What visitors see

A page that was open during the update keeps working and never reloads by itself in the middle
of something (decided 2026-11-01):

- It shows **"A new version of this site is available."** with a **Reload** button at the top of
  the main column (`client/src/app/UpdateNotice.jsx`), and the embedded chat (docs/EMBED.md)
  shows **"A new version of the chat is available."** the same way at its top (since 2026-11-02;
  in a frame on another site "this site" would be that site), once `/api/health` reports another
  commit than the one the page was built from. The page asks every 5 minutes while its tab is visible
  (one small request; a hidden tab does not ask) and at once when its chat connection is back
  after the restart, so a signed-in visitor usually sees it within seconds.
- A part of the site loaded on first use (call page, prices, info pages, admin, embedded chat)
  whose file is gone after the update: the page reloads once by itself and opens it. Fails it
  again within a minute of that reload, the page says "This part of the page could not be
  loaded." with a Reload button instead of staying blank (`client/src/app/staleChunks.js`).
- A request made while the site is restarting (no connection, or nginx's 502/503/504 page): the
  page says "The server did not answer. Please try again in a moment." instead of a bare
  "Request failed." (`NO_ANSWER`, `client/src/api/http.js`, since 2026-11-04); every message
  the site itself sends is shown as it is.

The build commit comes from the same place as the server's: the image is built with
`--build-arg COMMIT_SHA` (the installer passes it), outside Docker from `git`
(`client/vite.config.js`, `server/src/buildInfo.js`). A build without either (`unknown`) never
shows the notice.

**Seeing the notice on your PC**: `npm run dev` has no build commit, so it never shows the notice
there. To see it, start it with a pretended one, which differs from the server's real commit:

```powershell
$env:SE_DEV_BUILD_COMMIT = 'test'; npm run dev     # sh: SE_DEV_BUILD_COMMIT=test npm run dev
```

(or `SE_DEV_BUILD_COMMIT=test` in `.env`). Open http://localhost:5380, sign in (so the chat
connection is open) and save any file in `server/src`: the server restarts, the connection comes
back and the notice shows within seconds; without that, after 5 minutes. The production shape
shows it too: `npm run build`, `npm start`, open http://localhost:3800, then make a commit and
restart `npm start` without building again.

## Status, uninstall, rollback

```sh
sudo ./deploy/install.sh --status       # mode, names, commit, containers, health, certificates, timers, reboot pending, backups
sudo ./deploy/install.sh --uninstall    # removes what the installer added
sudo ./deploy/install.sh --uninstall --purge-data   # also deletes the site's data (type the site name to confirm)
sudo ./deploy/install.sh --rollback /var/backups/seasonal-install/<time>
```

- `--uninstall` removes the containers, the installer's nginx files (then `nginx -t` and a
  reload; with them the event bot's and the price bot's admin page locations), the bots' token
  includes `/etc/seasonal/bot-admin-token.conf` and `/etc/seasonal/price-bot-admin-token.conf` and
  `BOT_ADMIN_EMBEDDED` and `PRICE_BOT_ADMIN_EMBEDDED` in `site.env`, the ufw rules it
  added, its timers and the certbot hook. The remembered answers stay: installing again reads the
  token from the bot's env file again (a typed token is asked again). It **keeps** the data (Docker
  volume `seasonal-site_site-data`), the backups, the secrets and the certificates. Installing
  again reuses all of them.
- `--purge-data` also deletes the data volume and the remembered answers. Backups, secrets and
  certificates still stay.
- `--rollback` puts the installer's nginx files, its ufw rules, its state and the commit back as
  they were in that snapshot (the bot's token include and `BOT_ADMIN_EMBEDDED` follow the nginx
  files: removed when they have no bot locations, written from the bot's env file named in the
  snapshot's answers when they have and it is missing). Then run the installer again to rebuild at that commit. Older code
  runs on a newer database (changes are additive); if an update ever changed data in a way the
  old code cannot read, restore the backup taken before it ([BACKUPS.md](BACKUPS.md), "Restoring").

### Logs without secrets

Two kinds of request carry a secret in their query: Discord's one-time `code` and `state` on
`/api/auth/discord/callback`, and a file link's signature (`?link=`, valid 5 minutes) under
`/api/chat/files/`. Both are logged without the query (since 2026-11-04): in nginx mode their
two locations write `access.log` in the format `seasonal_no_query` (the distributions'
`combined`, with the path in place of the whole request line); in Caddy mode a `request>uri`
filter cuts the query from those two paths in both logs (`deploy/site/Caddyfile`). Every other
request is logged as before. The embed and guest tokens never reach the logs either (docs/EMBED.md).

## Troubleshooting

| Symptom                                                     | Look at                                                                                                                                                                                                    |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "the site did not answer on https://…/api/health"           | DNS: does the A record point here (`dig +short example.org`)? Ports 80/443 open in a provider firewall? `docker compose logs caddy` (Caddy mode)                                                           |
| certbot fails (nginx mode)                                  | the same DNS and port checks; `/var/log/letsencrypt/letsencrypt.log`; Let's Encrypt's rate limits after many failed tries                                                                                  |
| "ports 80/443 are served by …"                              | another web server (Apache, Traefik, …) holds the ports; the installer supports only an empty server or nginx                                                                                              |
| "another nginx server block already serves …"               | an existing nginx file claims the site's or calls name: remove that block or pick other names                                                                                                              |
| "… would load before the other sites' servers"              | a file sorts after `zz-seasonal-*.conf`: mark the server that should answer requests by IP address `listen … default_server` in your own file                                                              |
| "… answered requests without a known name …"                | the certificate shown without SNI changed after the reload; the files are back. Mark your own `default_server` for 443, then run again                                                                     |
| "port 3800 is taken" (nginx mode)                           | something else listens on 127.0.0.1:3800                                                                                                                                                                   |
| calls connect but no audio/video                            | the UDP ports (50000–50499, 3478) and 7881/tcp in a provider firewall; LiveKit's log                                                                                                                       |
| LiveKit logs "could not validate external IP"               | a warning at start: it checks its public IP by reaching itself (seen on the first deployment, 2026-11-01); it matters only if audio/video fail                                                             |
| "no terminal: the first admin was not created"              | run `sudo ./deploy/install.sh --admin` on a terminal                                                                                                                                                       |
| "the event bot does not answer on …/bot-admin/health"       | the bot's env file needs `STANNOUNCEBOT_WEB_EMBEDDED=1` and `STANNOUNCEBOT_WEB_BASE_PATH=/bot-admin`, then a bot restart ([BOT-ADMIN-SETUP.md](BOT-ADMIN-SETUP.md))                                        |
| "the price bot does not answer on …/price-bot-admin/health" | its env file needs `STPRICEBOT_WEB_ENABLED=1`, `STPRICEBOT_WEB_EMBEDDED=1` and `STPRICEBOT_WEB_BASE_PATH=/price-bot-admin`, then `systemctl restart stpricebot` ([BOT-ADMIN-SETUP.md](BOT-ADMIN-SETUP.md)) |
| a run stopped half-way                                      | fix the cause and run the installer again (it continues), or `--rollback` the printed snapshot                                                                                                             |
| no outage e-mail, or "could not be sent" on the test        | `journalctl -u seasonal-watchdog.service` (the reason, never the password); the address in Admin → Settings → Alerts; `--outage-mail` for the account                                                      |

Logs:

```sh
cd /opt/seasonal-entertainment/deploy/site
docker compose ps                                  # the site's health check: /api/health
docker compose logs -f --tail=100 site             # the app (start, jobs, errors)
docker compose logs -f --tail=100 caddy            # Caddy mode: requests, certificates
docker compose -f ../calls/docker-compose.yml logs -f --tail=100 livekit
journalctl -u seasonal-backup.service -u seasonal-calls-cert.service --since today
```

Docker keeps container logs in its default `json-file` driver. On a long-running server, cap them
in `/etc/docker/daemon.json` (`"log-opts": {"max-size": "10m", "max-file": "5"}`) and restart
Docker once.
