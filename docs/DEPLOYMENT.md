# Deployment

How the site goes onto a server: **one command** on an Ubuntu 22.04 or 24.04 server
(`deploy/install.sh`, SE-INSTALL-1). The installer puts the site in Docker with automatic HTTPS,
adds the call service (optionally with recording) and the encrypted nightly backups, and creates
the first admin. It works on an empty server (the site brings its own Caddy) and beside an nginx
that already serves other sites. **First real deployment: 2026-11-01** (commit `d1f8837`, nginx
mode beside an existing nginx site, with calls, recording and backups). The manual steps the
installer automates are kept at the end as a reference.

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
  (LiveKit's signalling) stays closed: it is reached only through the proxy. In nginx mode LiveKit
  listens there on 127.0.0.1 only (since 2026-11-04, `LIVEKIT_BIND` in `deploy/calls/.env`); in
  Caddy mode on every address, because the site's Caddy container reaches it over the Docker
  bridge, so there the firewall alone keeps it closed.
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

| Question                         | Answers-file key                                                                 | Notes                                                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| The site's domain                | `SITE_DOMAIN`                                                                    | e.g. `example.org`                                                                                                        |
| Should www redirect to it?       | `WWW_REDIRECT`                                                                   | `yes`/`no`; `www.example.org` then needs its own A record                                                                 |
| The call service's domain        | `CALLS_DOMAIN`                                                                   | e.g. `calls.example.org`; empty: no calls (explained below)                                                               |
| Record calls?                    | `RECORDING`                                                                      | `yes`/`no`; only with calls (explained below; docs/CALLS.md, "Recording")                                                 |
| Email for Let's Encrypt          | `ACME_EMAIL`                                                                     | certificate notices                                                                                                       |
| The bots' files                  | `PRICE_BOT_DB`, `PRICE_BOT_MINING_RATES`, `EVENT_BOT_DB`                         | paths on this server; empty: that data source stays off (docs/BOTS.md)                                                    |
| The age public key for backups   | `BACKUP_RECIPIENT`                                                               | `age1…`; empty: add later with `--backups` (see "Backups")                                                                |
| CoinGecko Demo API key           | —                                                                                | hidden, on a terminal, once; empty: no prices; later with `--coingecko`                                                   |
| Discord login                    | `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `DISCORD_CLIENT_SECRET_FILE`            | once; the secret from a file or typed hidden; empty: none; later with `--discord` ("Discord login")                       |
| The event bot's admin page       | `BOT_ADMIN_URL`, `BOT_ADMIN_TOKEN_FILE`, `BOT_ADMIN_TOKEN_KEY`                   | nginx mode only; empty: none, not asked again; later with `--bot-admin` ("The event bot's admin page")                    |
| The price bot's admin page       | `PRICE_BOT_ADMIN_URL`, `PRICE_BOT_ADMIN_TOKEN_FILE`, `PRICE_BOT_ADMIN_TOKEN_KEY` | nginx mode only; admins only; empty: none, not asked again; later with `--price-bot-admin` ("The price bot's admin page") |
| Embedded games                   | `BINGO`, `MINI_GAMES`, `RACE`, `CASES` (yes/no)                                  | default no; each asked once; later with `--bingo`, `--mini-games`, `--race`, `--cases` ("Embedded games")                 |
| The first admin's name and email | `ADMIN_NAME`, `ADMIN_EMAIL`                                                      | asked at the end                                                                                                          |
| The first admin's password       | —                                                                                | **always** typed on the terminal, shown as `*`; never from a file or flag                                                 |

Before the calls question, the installer explains on the terminal what calls are (voice and
video rooms on the site: a stage with up to 10 speakers and up to 200 listeners), what they need
(a second domain whose A record points at the server, the extra ports, about one CPU core per
busy call), and that an empty answer is the safe choice when unsure. Before "Record calls?" it
says the same for recording (organisers and admins record, everyone is told and must agree, up
to about 480 MB per recorded hour on the server and in the backups, about two more CPU cores (up
to three) while it runs; "no" when unsure). A question answered by the answers file or an earlier run is not asked,
and its explanation is not shown.

The password is typed with one `*` per character (backspace and Ctrl-U work). Before the
confirmation, the installer checks it against the site's own rules (`validatePassword` in
`shared/accountRules.js`: at least 10 characters, at most 72 bytes); a password that breaks
them, or a confirmation that differs, is explained and asked again, and the run goes on. The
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
   the ones listed. A rule in that list that other rules now cover is removed and taken off the
   list, with a line `firewall: removed …` (the installer of the first deployment, 2026-11-01,
   added `80/tcp` and `443/tcp` beside the server's own `80,443/tcp`; the next run removes those
   two, for IPv4 and IPv6). Only rules in the list are ever removed. If ufw is inactive, it enables nothing and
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

| On ports 80/443 | Mode      | What the installer does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| nothing         | **Caddy** | The site's own Caddy (`deploy/site/docker-compose.yml`) gets and renews the certificates and forwards both names. The calls certificate goes to LiveKit's TURN through `seasonal-calls-cert.timer`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| nginx           | **nginx** | Adds **only its own** files (`zz-seasonal-site.conf`, `zz-seasonal-calls.conf` in `sites-available`, linked into `sites-enabled`, or in `conf.d`; the names before 2026-11-01, `seasonal-site.conf` and `seasonal-calls.conf`, are moved to these on the next run). It never edits existing files, and it stops if another server block already claims one of its names. Certificates come from certbot by webroot (`seasonal-site`, `seasonal-calls`); an existing certbot setup and its renewal timer are reused. A deploy hook (`/etc/letsencrypt/renewal-hooks/deploy/seasonal.sh`) hands the renewed calls certificate to LiveKit and reloads nginx. The site listens on `127.0.0.1:3800` only, and Caddy is never started. |
| anything else   | —         | Stops with a message and changes nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

In nginx mode every change runs `nginx -t` before `systemctl reload nginx` (never a restart), and
a file that fails the test is put back as it was. Only the first run starts with port 80 alone
(certbot proves the names there); once the certificates exist, a re-run writes the full files at
once, so the site never loses HTTPS during an update.

The other sites keep answering for their own names, with their own certificates.

#### Unknown names stay with the other sites

Requests on 443 for **no known name** (by IP address, or without SNI) get the same answer after a
run as before it (`deploy/install/lib/nginx-default.sh`). nginx gives them to the
`default_server` of the address or, if no server is marked so, to the first server it loaded that
listens there; it reads a folder in name order. On the first deployment (2026-11-01) the old
`seasonal-calls.conf` sorted before the existing site's file and took those requests over. Now,
for IPv4 and IPv6 separately:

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
with both fingerprints. On a re-run of a server installed before 2026-11-01, where the old calls
file was the answer, any other answer is the fix and passes (the load-order check has made sure
it is no longer one of the installer's files where other sites listen).

#### Unknown names: a catch-all

An option for the server, not part of the installer (decided 2026-11-02, in use on the owner's
server since then): unknown names get **no answer at all** instead of the distribution's welcome
page on port 80 or another site's certificate on 443. `deploy/nginx/catch-all.conf` is one server
marked `default_server` on port 80 (IPv4 and IPv6) and port 443 (IPv4): `return 444` closes the
connection, and on 443 `ssl_reject_handshake on` refuses the handshake before a certificate is
shown (nginx 1.19.4 or newer). IPv6 443 is left to the installer, which makes such a server there
itself where no other site listens.

```sh
tar czf /root/etc-nginx-before-catch-all.tar.gz -C / etc/nginx    # to go back
install -m 644 /opt/seasonal-entertainment/deploy/nginx/catch-all.conf /etc/nginx/sites-available/
ln -s /etc/nginx/sites-available/catch-all.conf /etc/nginx/sites-enabled/catch-all.conf
rm /etc/nginx/sites-enabled/default    # the link only; sites-available/default stays
nginx -t && systemctl reload nginx     # never a restart
```

Then every site must answer as before (status, redirect, certificate), and
`curl -H 'Host: unknown.invalid' http://127.0.0.1/` must end with "Empty reply from server". If
`nginx -t` reports a duplicate default server for `0.0.0.0:443`, the installer already refuses
unknown names there (no other site on 443): drop the `listen 443` line. The installer accepts the
catch-all: it counts as another site on 443, keeps out of its way, and its check of the answer for
unknown names compares with no answer before and after (the installer tests' nginx scenario adds
it before `--update`).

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
  terminal history); delete that file afterwards.

The answers file takes `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID` and `DISCORD_CLIENT_SECRET_FILE`
(the secret itself never goes into it). To add, change or remove it later, run
`sudo ./deploy/install.sh --discord`; Enter at the client id there removes the settings. It also
goes with `--update` (`--update --discord`), not with `--yes`. The site then reads
`DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID` and `DISCORD_CLIENT_SECRET`; the redirect it sends to
Discord is `PUBLIC_ORIGIN` + `/api/auth/discord/callback` (docs/ARCHITECTURE.md, "Runtime
configuration").

The steps ship with their role ids and icons (`server/src/discord/seed/`, inserted on the first
start into a database that never had steps); Admin → Discord steps changes them.

### The event bot's admin page

The owner's event bot (`stannouncebot`) has its own admin page for its events. In nginx mode the
installer can show it inside the site ("Manage events", `https://example.org/manage-events`; the
bot's page itself at `/bot-admin/admin`), for organisers and
admins, with their site login and no second login (decided 2026-10-20; organisers may manage
events, decided 2026-11-01). The site's side of it (who counts as staff, the page that embeds it,
the audit entries) is in docs/BOTS.md.

**The question.** In nginx mode the installer explains it on the terminal and asks for the bot's
admin page address on this server: `http://127.0.0.1:<port>` or `http://[::1]:<port>` (loopback
only: the bot takes its token only from this server itself); `yes` means
`http://127.0.0.1:8090`. Empty means none: remembered as `BOT_ADMIN_URL=none` in
`/etc/seasonal/install.conf` and not asked again, as the CoinGecko answer is. Then where the
bot's admin token comes from: the bot's env file (`KEY=VALUE` lines) and the token's key in it
(`STANNOUNCEBOT_WEB_ADMIN_TOKEN` by default), or, with an empty file answer, the token typed on
the terminal (shown as `*`). Answers-file keys: `BOT_ADMIN_URL`, `BOT_ADMIN_TOKEN_FILE`,
`BOT_ADMIN_TOKEN_KEY` (the token itself never goes into an answers file). A run with `--yes` or
without a terminal never asks and remembers nothing. In Caddy mode it is not asked; the run says
that it works in nginx mode only.

```sh
printf 'BOT_ADMIN_URL=http://127.0.0.1:8090\nBOT_ADMIN_TOKEN_FILE=/path/to/the/bot.env\nBOT_ADMIN_TOKEN_KEY=STANNOUNCEBOT_WEB_ADMIN_TOKEN\n' > /root/bot-admin.txt
sudo ./deploy/install.sh --answers /root/bot-admin.txt
```

`sudo ./deploy/install.sh --bot-admin` asks the question again (also after "none"); Enter there
removes the page. It also goes with `--update`, not with `--yes`. `BOT_ADMIN_URL=none` in an
answers file removes it too.

**In the bot's env file** (the owner sets these; the installer never touches the bot, its files
or its env file): `STANNOUNCEBOT_WEB_EMBEDDED=1` and `STANNOUNCEBOT_WEB_BASE_PATH=/bot-admin`,
then restart the bot. Its page and API then live under `/bot-admin/` on 127.0.0.1:8090. Until
they do, the installer warns that the bot does not answer on `…/bot-admin/health`.

**The token.** Read from the one key of the bot's env file, which is never executed (only that
line is taken; nothing from the file is printed), or typed. The file is read as systemd's
`EnvironmentFile=` reads it, since that is the value the bot compares: surrounding `"…"` or
`'…'` removed (inside `"…"`, `\"`, `\\`, `` \` `` and `\$` stand for the character), a CR at
the line's end and spaces after an unquoted value dropped, a `#` inside the value kept, and a
line `export KEY=…` ignored (systemd ignores it; an unclosed quote stops the run). Checked
against systemd 255 by `deploy/test/bot-admin-token.test.sh`.
The token goes into nginx's configuration between double quotes, where any printable ASCII
character is taken as it is (`; { } # '` and spaces included) except `"`, `$` and `\`. Those,
control characters, characters outside ASCII (they would reach the bot changed), a space at
either end and more than 1024 characters are refused before a change. The bot's token then has
to be replaced: a new one of letters and digits (for example `openssl rand -hex 32`) under the
same key in the bot's env file, the bot restarted, the installer run again.
It is written only to `/etc/seasonal/bot-admin-token.conf` (root:root, mode 600, made with
`umask 077` and moved into place in one step), as one `proxy_set_header X-Bot-Admin-Token "…";`
line that nginx includes. It is never printed, never in `install.conf`, `site.env`, the site's
nginx file or a snapshot. A token read from a file is read again on every run (a new token in
the bot's file takes effect with the next run); a typed one stays in the include until
`--bot-admin` or `--uninstall`.

**How a request goes.** The site's server file (`zz-seasonal-site.conf`) gets two locations,
only while the page is set up (`deploy/install/lib/bot-admin.sh`):

- `location /bot-admin/`: nginx first makes an `auth_request` to the internal location
  `/_seasonal_bot_admin_auth`, which asks the site (`GET /api/bot-admin/authorize` on
  127.0.0.1:3800) with the visitor's cookie, `Origin`, `X-Original-Method` and `X-Original-URI`
  (no body). The site answers 204 with `X-Acting-User: <username>` for staff, 401 for a guest and
  403 for anyone else or a cross-origin change; nginx passes 401 and 403 to the visitor as they
  are, and the bot never sees those requests.
- With 204 the request goes to the bot, path unchanged (`/bot-admin/…`), with `Host`,
  `X-Forwarded-Proto: https`, `X-Acting-User` from the site's answer and the token from the
  include. What the visitor sent as `X-Bot-Admin-Token` or `X-Acting-User` never reaches the bot:
  both are always replaced. `X-Forwarded-For`, `X-Real-IP` and `Forwarded` are dropped, so a bot
  that trusts a proxy still sees the request coming from 127.0.0.1, the only address it takes
  the token from. `Cookie` is dropped too: the bot logs in by the token on every request, and
  the visitor's cookies (the site's session among them) stay with the site.
- The bot's answers leave with the site's own rules (since 2026-11-04), whatever the bot sent of
  them: `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`,
  `X-Frame-Options: SAMEORIGIN` and `Content-Security-Policy: frame-ancestors 'self'`, each
  `always` (error answers too). The page runs on the site's origin, so only the site's own pages
  may frame it, as `/manage-events` does. No script or style policy: that could break the bot's
  page. The site's server block has one `add_header` of its own, HSTS (see "HSTS for the whole
  host"); it, and any added later, must be added to this location too, since nginx drops a
  server's `add_header` in a location that has its own (`deploy/test/server-hardening.test.sh`
  checks it). The bot's own HSTS header, if it sends one, is kept, not hidden.

Every change runs through the usual `nginx -t`, load-order check, reload and comparison of the
answer for unknown names; a re-run keeps both locations. nginx logs no request headers with its
default `combined` log format and error log level, and the installer sets no other: keep it so
(a `log_format` with `$http_x_bot_admin_token` or `error_log … debug` would write the token to
the logs). `site.env` gets `BOT_ADMIN_EMBEDDED=1` while the page is set up (removed otherwise),
and the site restarts with it.

**Caddy mode** is not built. It would need: a `forward_auth` to the site's
`/api/bot-admin/authorize` (with `X-Original-Method` and `X-Original-URI`, copying
`X-Acting-User` from its answer) before a `reverse_proxy` to the bot; the bot reachable from the
Caddy container (its admin page listening on an address of the Docker network, or Caddy on the
host network); the Caddy container's address in the bot's trusted-proxy and allowed-address
list, since the bot takes the token only from allowed addresses; and the token header added by
Caddy from a root-only file mounted into the container, never in the Caddyfile in the
repository.

### The price bot's admin page

The price bot (`stpricebot`, the Seasonal-tokens project) has its own admin page for its groups
and mining rates. In nginx mode the installer can show it inside the site ("Manage price bot",
`https://example.org/manage-price-bot`; the bot's page itself at `/price-bot-admin/admin`) for
**admins only** (decided 2026-12-06; organisers may not), with their site login and no second
login. It works exactly as the event bot's page above (the same token rules, the same nginx
location hygiene, the same audit rule; `deploy/install/lib/bot-embed.sh` is the shared part),
with these differences. The site's side of it is in docs/BOTS.md and docs/AUTH.md.

- **The question and its keys.** The bot's address (`yes` means `http://127.0.0.1:8091`; empty
  means none, remembered as `PRICE_BOT_ADMIN_URL=none` and not asked again), then the bot's env
  file (`/etc/stpricebot.env` by default) and the token's key in it
  (`STPRICEBOT_WEB_ADMIN_TOKEN` by default). Answers-file keys: `PRICE_BOT_ADMIN_URL`,
  `PRICE_BOT_ADMIN_TOKEN_FILE`, `PRICE_BOT_ADMIN_TOKEN_KEY`. The token is always read from that file; it is
  never typed. Later: `sudo ./deploy/install.sh --price-bot-admin` (also with `--update`, not with
  `--yes`; Enter there removes the page).
- **The installer sets the bot up when it has to** (the one place it writes to another project's
  file, because the owner does not edit files by hand). When the env file exists but has no
  `STPRICEBOT_WEB_ADMIN_TOKEN`, the installer asks once (default yes) and then, after its snapshot,
  **appends** `STPRICEBOT_WEB_ENABLED=1`, a generated token (64 random hex characters, from
  `openssl rand`, never printed or logged), `STPRICEBOT_WEB_EMBEDDED=1` and
  `STPRICEBOT_WEB_BASE_PATH=/price-bot-admin` to it, and restarts `stpricebot`. The file's owner
  and mode (root, 600) and every other line stay as they were: nothing is rewritten, and a key
  that is already there is never overwritten. If a setting is there with another value (for
  example another base path), the run says which, changes nothing, and the page is not set up
  that run (fix the line, or remove it so the installer can write it, then `--price-bot-admin`).
  Without a terminal (`--yes`, an answers file only) it writes nothing and says how to do it.
  Answering no is remembered as none. When the file already has a token (the owner's, or an
  earlier run's) nothing is written; a setting that differs only gets a warning.
- **The include.** `/etc/seasonal/price-bot-admin-token.conf` (root:root, mode 600), the same
  way as the event bot's; never printed, never in `install.conf`, `site.env`, the nginx file or a
  snapshot.
- **nginx.** `location /price-bot-admin/` (internal auth location `/_seasonal_price_bot_admin_auth`
  asking `GET /api/price-bot-admin/authorize`), proxying to the bot on `127.0.0.1:8091`, with the
  same header replacement and hiding as the event bot's location, and its own acting-user
  variable. `site.env` gets `PRICE_BOT_ADMIN_EMBEDDED=1` while the page is set up.
- **Afterwards** the installer asks the bot for `/price-bot-admin/health` (a freshly restarted bot
  gets up to ten seconds) and warns if it does not answer.
- **`--status`** has a line for it; **`--rollback`** and **`--uninstall`** handle the include and
  `PRICE_BOT_ADMIN_EMBEDDED` as for the event bot. They do not undo what was appended to the bot's
  env file (it is not part of a snapshot): those lines are harmless without the nginx location.

**What you should see** after `sudo ./deploy/install.sh --price-bot-admin`, as an admin with 2FA:
the sidebar's **Manage price bot**, and on it the bot's own page with its group list (with names)
and the mining rates. An organiser or a member does not get the item and sees "Not allowed" at
`/manage-price-bot`.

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
  routes then answer 404. `GAMES_BINGO_EMBEDDED`, written by installs from before the list, is
  removed (the site still reads it as "bingo is in the list"). Each game's installer reads the
  token from that file and sends it as `X-Games-Sync-Token` to the account-changes feed.
- **A member's results on their profile** (optional, built on `night/2026-11-14`): the site asks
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
  with the old `SECRET_ENCRYPTION_KEY` ("Restoring") before the restore; with new keys the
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
  answer under 400 counts, a timeout is 10 seconds). Bingo is asked at
  `/games/bingo/api/public/open-rounds` (its public listing, served by the game itself), Mini
  Games at `/games/mini-games/readyz` (public, 200 while its database answers, 503 otherwise;
  decided 2026-12-04); a game without a documented address, at its start page `/games/<slug>/`
  (`game_health_path` in
  `deploy/install/lib/games.sh`; the contract: docs/GAME-INTEGRATION.md). The installer lists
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
  sent or why not ("Check again").
- **The mail account** that sends: the installer asks once, optionally, for the SMTP server
  (e.g. `smtp.gmail.com`; Enter: no e-mails, not asked again), its port (587, STARTTLS; 465 for
  TLS), the user (the full address for Gmail) and the password (typed, not shown; in an answers
  file `OUTAGE_SMTP_PASSWORD_FILE`, a file holding it). They go into
  `/etc/seasonal/outage-smtp` (root, mode 600, never printed or logged; `SMTP_TLS=none` there
  only for a relay on this server), kept on every later run and `--update`;
  `sudo ./deploy/install.sh --outage-mail` asks again. The site never sees the password: only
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

  On Linux or macOS, keep them readable for you only (step 5 of "Linux and macOS" below).

- **Keep the age private key safe.** It is the only way to read the backups. Keep it on your PC
  plus one offline copy, and never on the server ("Backups to your PC").
- SSH hardening (keys only, no root login) is your decision. The installer does not touch SSH.
  The reference section shows the usual steps.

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
   takes an unpacked backup (copy it under `/var/backups/seasonal/` first, "Restoring").
3. Fetches and fast-forwards the checkout to origin's default branch (`master`), also from a
   detached checkout left by `--commit`, and prints the old and the new commit.
4. Runs **that** commit's installer as a plain re-run: no questions for remembered answers; it
   rebuilds the image and restarts what changed. The CoinGecko key is asked only if it was never
   answered (Enter: none, then never again); `--update --coingecko` asks it again,
   `--update --yes` never asks.

An older installer, such as the first deployment's (2026-11-01), does not tell the new one that
it took the backup, so the first `--update` from it still ends with a second backup; later ones
take one.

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
- **Where images come from** (decided 2026-12-16): none from Docker Hub itself, whose anonymous
  pull limit (counted per shared runner address) refused CI's pulls. Official and vendor images
  come from Google's mirror, `mirror.gcr.io/library/<name>` or `mirror.gcr.io/<owner>/<name>`,
  with the same tags and digests; no account is needed. `registryAliases` in `renovate.json`
  makes Renovate look versions up on Docker Hub, because the mirror's tag lists are partial.
  `deploy/test/renovate.test.sh` fails on an image named without a registry. The mirror is a
  cache of popular images; should it stop serving one, a copy in this repository's GitHub
  Container Registry replaces it.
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
  snapshot's answers when they have and it is missing) (a redundant rule the run removed is not added again: the other
  rule still opens the port). Then run the installer again to rebuild at that commit. Older code
  runs on a newer database (changes are additive); if an update ever changed data in a way the
  old code cannot read, restore the backup taken before it ("Restoring").

### Logs without secrets

Two kinds of request carry a secret in their query: Discord's one-time `code` and `state` on
`/api/auth/discord/callback`, and a file link's signature (`?link=`, valid 5 minutes) under
`/api/chat/files/`. Both are logged without the query (since 2026-11-04): in nginx mode their
two locations write `access.log` in the format `seasonal_no_query` (the distributions'
`combined`, with the path in place of the whole request line); in Caddy mode a `request>uri`
filter cuts the query from those two paths in both logs (`deploy/site/Caddyfile`). Every other
request is logged as before. The embed and guest tokens never reach the logs either (docs/EMBED.md).

## Backups

Every night at 03:30 `seasonal-backup.timer` runs `scripts/backup.mjs` inside the site container
(`server/src/backup/`):

- The database is copied through **SQLite's online backup API**, which stays consistent while the
  site runs, and is checked with `PRAGMA integrity_check`. The media folder is copied too,
  **without the call recordings**, together with a `manifest.json`.
- **The call recordings are backed up once each** (decided 2026-11-11; an hour of recording is
  about 450 MB, which every nightly archive would otherwise carry 14 times over): right after
  the archive, on the same timer, every finished recording without a backup yet is encrypted to
  the same key into `/var/backups/seasonal/recordings/<file>.age`
  (`server/src/backup/recordings.js`). A file already backed up is not touched again, unless it
  changed after its backup (then once more). A recording still being recorded waits for the
  next night, so every recording is in a backup after the first nightly run after it ended
  (none waits longer). A recording deleted on the site keeps its backup for **14 days**, like
  the archives (a `<file>.age.gone` mark notes when it was first missed), then it goes. The
  run's log line counts them: new, again, kept, still recording, removed.
- **Encrypted** with age to your **public** key (decision rule of 2026-10-19). Only
  `/var/backups/seasonal/<UTC time>.tar.age` stays on the server. The private key exists only on
  your PC, so neither the server nor anyone who takes the files from it can read them.
- A backup counts only once complete (`….partial` until then). Backups older than **14 days** are
  deleted, but only after a new one is complete.
- The folder `/var/backups/seasonal` is **750** (since 2026-11-04; every run sets it, so an older
  755 one is fixed): owned by uid 1000, the site container's user that writes the backups; its
  group is the read-only backup user's below (`seasonal-backup`) when that user exists, otherwise
  root's. Nobody else may even list it. A backup user made after the installer ran: run the
  installer again (or `sudo chgrp seasonal-backup /var/backups/seasonal`).
- The backups hold the whole database (2FA secrets encrypted with `SECRET_ENCRYPTION_KEY`, and
  recovery codes hashed with `RECOVERY_CODE_KEY`, neither key in them; direct messages only as
  ciphertext). The keys stay in `site.env` on the server, which a restore there does not touch.

To set up or change the key later: `sudo ./deploy/install.sh --backups`. The installer asks for
the `age1…` key, enables the timer, runs one backup and checks it.

### Backups to your PC

On a Windows PC, once (all commands are PowerShell; `deploy/pc/` holds the scripts). Linux and
macOS follow below; the server side (step 2) is the same for all three.

The PC scripts also fetch the recordings' own backups into `<your backup folder>\recordings`
(`recordings/` on Linux and macOS): each one that is not there yet or has another size; they
are never deleted on the PC, also not when the server lets one go.

**1. The age key pair.** Install the age tool, version **1.2.1** (the version the encryption is
checked against): `winget install --id FiloSottile.age --version 1.2.1`. Or download
`age-v1.2.1-windows-amd64.zip` from `https://github.com/FiloSottile/age/releases` and put
`age.exe` and `age-keygen.exe` on your PATH. Then:

```powershell
New-Item -ItemType Directory -Force "$HOME\SeasonalBackupKey" | Out-Null
age-keygen -o "$HOME\SeasonalBackupKey\backup-key.txt"   # prints "Public key: age1…"
```

The **public key** (`age1…`) is the installer's backup answer. The **private key file** stays on
this PC, **not** in the backup folder and **never** on the server. Keep a second copy offline as
well (a USB stick, or a password manager's secure note).

**2. A read-only backup user on the server** (as root). It may only read the backup folder over
sftp: no shell, no writing, nothing else.

```sh
useradd --system --create-home --shell /usr/sbin/nologin seasonal-backup
install -d -o root -g root -m 755 /srv/backup-chroot /srv/backup-chroot/backups
echo '/var/backups/seasonal /srv/backup-chroot/backups none bind,ro 0 0' >> /etc/fstab
systemctl daemon-reload && mount /srv/backup-chroot/backups
cat > /etc/ssh/sshd_config.d/20-seasonal-backup.conf <<'CONF'
Match User seasonal-backup
    ChrootDirectory /srv/backup-chroot
    ForceCommand internal-sftp -R
    AllowTcpForwarding no
    X11Forwarding no
    PasswordAuthentication no
CONF
sshd -t && systemctl reload ssh
```

**3. Its SSH key**, made on the PC without a passphrase (the task runs unattended, and the account
can only read encrypted files):

```powershell
ssh-keygen -t ed25519 -f "$HOME\.ssh\seasonal-backup" -N '""' -C seasonal-backup
Get-Content "$HOME\.ssh\seasonal-backup.pub"
```

On the server, put that line into `/home/seasonal-backup/.ssh/authorized_keys` (folder mode 700
and file mode 600, both owned by `seasonal-backup`).

**4. The first run by hand.** Copy `deploy\pc\` (three files) to e.g.
`$HOME\SeasonalBackupTools`. Connect once so Windows knows the host key, then fetch:

```powershell
sftp -i "$HOME\.ssh\seasonal-backup" seasonal-backup@example.org     # "yes", then: ls /backups, bye
& "$HOME\SeasonalBackupTools\Get-SeasonalBackups.ps1" -Server example.org -KeyFile "$HOME\.ssh\seasonal-backup" -LocalDir "$HOME\SeasonalBackups\website"
```

**The folder standard** (decided 2026-12-01, shared with the games): every Seasonal product keeps
its backups on the PC in one folder per product under one parent, `C:\Users\<you>\SeasonalBackups\`
(`~/SeasonalBackups/` on Linux and macOS). This site's is `website\`; the games' are named after
the game. Each pull keeps the 30 newest backups and writes its own `download.log` in its
subfolder. The scripts' default is still the parent folder, so every command and task here
passes the subfolder (`-LocalDir`, `--local-dir`). Backups an earlier version of these steps put
directly into `SeasonalBackups\` (the `.tar.age` files, `recordings\` and `download.log`) are
moved into `website\` by hand once; until then the first pull fetches them again.

It fetches every backup the PC does not have yet, into `$HOME\SeasonalBackups\website`. It keeps
the newest 30 there (`-Keep`) and logs each run to `download.log`. Run before the server's first
night, it finds none yet: it logs "server has 0 backups, 0 new" and succeeds.

**5. The daily task** (09:00, the first of the daily tasks: the games follow at 09:05, 09:10 and
so on; "run as soon as possible after a missed start" covers a PC that was off):

```powershell
$script = "$HOME\SeasonalBackupTools\Get-SeasonalBackups.ps1"
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument (
  "-NoProfile -ExecutionPolicy Bypass -File `"$script`" -Server example.org " +
  "-KeyFile `"$HOME\.ssh\seasonal-backup`" -LocalDir `"$HOME\SeasonalBackups\website`"")
$trigger = New-ScheduledTaskTrigger -Daily -At 09:00
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable
Register-ScheduledTask -TaskName 'Seasonal backups' -Action $action -Trigger $trigger -Settings $settings
```

Check with `Get-ScheduledTaskInfo -TaskName 'Seasonal backups'` (`LastTaskResult` 0 = fine) and
`Get-Content "$HOME\SeasonalBackups\website\download.log" -Tail 10`.

#### Linux and macOS

The same, with a shell (`deploy/pc/get-seasonal-backups.sh` does what `Get-SeasonalBackups.ps1`
does: the same sftp user and key, every missing backup fetched as `.partial` first, the newest
30 kept, each run logged to `download.log`, exit code 1 when something failed).

**1. age 1.2.1** from the release tarball, so the version is exactly the one the encryption is
checked against (distribution packages are often older; Homebrew's `brew install age` gives the
newest, which reads the same files). Pick `linux-amd64`, `linux-arm64`, `darwin-arm64` (Apple
silicon) or `darwin-amd64` (Intel Mac):

```sh
curl -fsSLO https://github.com/FiloSottile/age/releases/download/v1.2.1/age-v1.2.1-linux-amd64.tar.gz
tar -xzf age-v1.2.1-linux-amd64.tar.gz
sudo install -m 755 age/age age/age-keygen /usr/local/bin/
age --version                      # v1.2.1
```

**2. The key pair** (the private key file is written readable for you only):

```sh
mkdir -p ~/SeasonalBackupKey && chmod 700 ~/SeasonalBackupKey
age-keygen -o ~/SeasonalBackupKey/backup-key.txt     # prints "Public key: age1…"
```

As on Windows: the public key is the installer's backup answer, the private key file stays on
this PC (plus one offline copy), never in the backup folder and never on the server. The backup
user on the server is the same (step 2 above).

**3. Its SSH key** without a passphrase, then the first run by hand. Put the `.pub` line into the
server's `/home/seasonal-backup/.ssh/authorized_keys` as in step 3 above, and copy the script:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/seasonal-backup -N '' -C seasonal-backup
cat ~/.ssh/seasonal-backup.pub
mkdir -p ~/SeasonalBackupTools
install -m 755 deploy/pc/get-seasonal-backups.sh ~/SeasonalBackupTools/
sftp -i ~/.ssh/seasonal-backup seasonal-backup@example.org     # "yes", then: ls /backups, bye
~/SeasonalBackupTools/get-seasonal-backups.sh --server example.org --key-file ~/.ssh/seasonal-backup --local-dir ~/SeasonalBackups/website
```

It fetches into `~/SeasonalBackups/website` (`--local-dir`; the folder standard shared with the
games is under the Windows steps above, and backups already in `~/SeasonalBackups/` are moved
into `website/` by hand once), keeps the newest 30 (`--keep`) and logs to
`~/SeasonalBackups/website/download.log` (`--log-file`).

**4. Check that one decrypts** (the list ends with the database):

```sh
newest="$(ls ~/SeasonalBackups/website/*.tar.age | tail -n 1)"
age -d -i ~/SeasonalBackupKey/backup-key.txt "$newest" | tar -tf - | grep '/seasonal.db$'
```

**5. The two 2FA keys** ("What you still do yourself"), readable for you only and apart from
the backups:

```sh
mkdir -p ~/SeasonalSecrets && chmod 700 ~/SeasonalSecrets
scp root@example.org:/etc/seasonal/secret-encryption-key ~/SeasonalSecrets/secret-encryption-key
scp root@example.org:/etc/seasonal/recovery-code-key ~/SeasonalSecrets/recovery-code-key
chmod 600 ~/SeasonalSecrets/secret-encryption-key ~/SeasonalSecrets/recovery-code-key
```

**6. The daily run.** On **Linux**, with cron (`crontab -e`, one line):

```sh
0 9 * * * $HOME/SeasonalBackupTools/get-seasonal-backups.sh --server example.org --key-file $HOME/.ssh/seasonal-backup --local-dir $HOME/SeasonalBackups/website >/dev/null 2>&1
```

cron skips a run while the PC is off; the next run fetches everything missed (the server keeps
14 days). On **macOS**, a launchd agent also runs a missed start once the Mac wakes from sleep.
Save this as `~/Library/LaunchAgents/seasonal-backups.plist`, with your home folder in place of
`/Users/you`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>seasonal-backups</string>
  <key>ProgramArguments</key>
  <array>
    <string>/Users/you/SeasonalBackupTools/get-seasonal-backups.sh</string>
    <string>--server</string><string>example.org</string>
    <string>--key-file</string><string>/Users/you/.ssh/seasonal-backup</string>
    <string>--local-dir</string><string>/Users/you/SeasonalBackups/website</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict><key>Hour</key><integer>9</integer><key>Minute</key><integer>0</integer></dict>
</dict>
</plist>
```

```sh
launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/seasonal-backups.plist
```

(cron works on macOS too, with the Linux line.) Check with
`tail -n 10 ~/SeasonalBackups/website/download.log`: each run ends with `done`, or with `RUN FAILED` and
the reason.

### Restoring

From a backup on the PC (only the PC can open them):

```powershell
age -d -i "$HOME\SeasonalBackupKey\backup-key.txt" -o "$HOME\restore.tar" "$HOME\SeasonalBackups\website\<time>.tar.age"
scp "$HOME\restore.tar" root@example.org:/var/backups/seasonal/restore.tar
```

On Linux or macOS:

```sh
age -d -i ~/SeasonalBackupKey/backup-key.txt -o ~/restore.tar ~/SeasonalBackups/website/<time>.tar.age
scp ~/restore.tar root@example.org:/var/backups/seasonal/restore.tar
```

The recordings come from their own backups: decrypt each into one folder and copy it over
(PowerShell; on Linux and macOS the same with `age -d` in a loop and `scp -r`):

```powershell
New-Item -ItemType Directory "$HOME\restore-recordings" | Out-Null
Get-ChildItem "$HOME\SeasonalBackups\website\recordings\*.age" | ForEach-Object {
  age -d -i "$HOME\SeasonalBackupKey\backup-key.txt" -o "$HOME\restore-recordings\$($_.BaseName)" $_.FullName }
scp -r "$HOME\restore-recordings" root@example.org:/var/backups/seasonal/restore-recordings
```

On the server:

```sh
cd /opt/seasonal-entertainment/deploy/site
docker compose run --rm --no-deps site node scripts/restore.mjs /backups/restore.tar --check
docker compose stop site
docker compose run --rm --no-deps site node scripts/restore.mjs /backups/restore.tar --force \
  --recordings /backups/restore-recordings
docker compose start site
sudo /opt/seasonal-entertainment/deploy/install.sh --update   # sets the recordings folder's rights again
rm -r /var/backups/seasonal/restore.tar /var/backups/seasonal/restore-recordings   # plain copies go
```

Then delete `restore.tar` and `restore-recordings` on the PC too.

- `--check` verifies the checksum, the SQLite integrity and the media count, and touches
  nothing.
- **The recordings**: after the database, every finished recording the restored database names
  is put back from `--recordings` (`restoreRecordings`, `server/src/backup/restore.js`); one in
  place already is kept (an archive from before 2026-11-11 still holds them). Each recording with
  no file anywhere is named ("MISSING recording …") and the restore ends with exit code 1, never
  silently. Bring the missing ones and run the same command again, or accept the gap.
- **Deleted accounts stay deleted** (decided 2026-11-02): every account deleted after the backup
  was taken is deleted again right after the restore, with its messages and files, exactly as the
  site deletes one. The site notes each deletion (account id, username, time; nothing else) in
  `/data/account-deletions.jsonl` in the site's volume (`DELETION_JOURNAL`), which no backup
  contains and which keeps 30 days. The restore names each account it deleted again
  ("deleted again: account 12 (mia), deleted …"), or says no account was deleted after the
  backup. An account found under the same id but another name is a different one and stays; the
  restored site's last admin is never deleted ("NOT deleted again: … the last admin of the
  restored site"). **On a new server** the journal is not there yet: copy
  `account-deletions.jsonl` from the old server's volume `seasonal-site_site-data` (its path:
  `docker volume inspect seasonal-site_site-data --format '{{ .Mountpoint }}'`) into the new
  one before the restore, or the accounts deleted after the backup come back.
- Without `--force` the restore refuses existing data. A new server always has some: the first
  start creates the starting content. With `--force` the current database and media are moved
  aside to `….before-restore-<time>` in the volume, never deleted. Delete those once the restored
  site looks right.
- **On a new server**, put the old `SECRET_ENCRYPTION_KEY` and `RECOVERY_CODE_KEY` (the
  copies you took off the old server) into `deploy/site/site.env` before the restore and
  restart the site. Without the first, 2FA users must sign in with recovery codes; without the
  second, the recovery codes issued since 2026-11-22 do not work (the older ones still do).
  The same for `VAPID_PUBLIC_KEY` and
  `VAPID_PRIVATE_KEY` ("Web push"); otherwise members turn "When a call starts" on again.
- A restore drill now and then is the only proof a backup works: the archive, and the
  recordings with `--recordings`, until the restore reports no MISSING recording. CI decrypts one made by the
  real image with the real age tool and runs the restore check on it. On the PC, without
  touching the live site: below.

#### A restore drill on the PC

The live site stays untouched: the backup goes into a throwaway folder and is started there as
a throwaway site (first done on 2026-11-14, in Git Bash on Windows; about 17 s from decrypting to
the restored database). What the steps above do not show:

1. **A checkout without `.env`**: `scripts/restore.mjs` and `server/src/index.js` read
   `<checkout>/.env` for every variable not set already, so a development checkout would bring
   its own settings. Clone `master` into the throwaway folder. On Windows without Visual
   Studio's C++ tools, install with `npm ci --ignore-scripts`: a plain `npm ci` stops at
   `better-sqlite3`'s native build, and `better-sqlite3` and `bcrypt` load their bundled
   prebuilt binaries without it.
2. **Every path inside the throwaway folder**: `DATABASE_PATH`, `MEDIA_DIR` and
   `DELETION_JOURNAL` (there is no journal there, so the restore says no account was deleted
   after the backup), and `TEMP`/`TMP` too: given a `.tar`, the restore unpacks the decrypted
   backup into the system's temporary folder first.
3. **Decrypt** the archive and the recordings with `age -d` as above, but into the throwaway
   folder.
4. **Unpack the `.tar` yourself** (in its folder: `mkdir unpacked`, then
   `tar -xf restore.tar -C unpacked`) and give the restore the one folder inside: given the
   `.tar` itself, Git Bash's GNU tar read the throwaway folder's absolute path as escapes
   (`\14…`) and the restore stopped with "is not a backup archive".
5. `node scripts/restore.mjs <that folder> --check`, then
   `node scripts/restore.mjs <that folder> --recordings <the decrypted recordings>`, without
   `--force` (the new paths are empty). Both should end with exit code 0, the second with
   "0 MISSING". A recording backup the database no longer names (deleted on the site; the PC
   keeps every one) is simply not used.
6. **Start it**: `HOST=127.0.0.1`, an unused `PORT`, a fresh `SESSION_SECRET`,
   `SECRET_ENCRYPTION_KEY` and `RECOVERY_CODE_KEY` (never the live ones; the log then says the
   stored 2FA secrets do not open, as expected), `NODE_ENV` unset, then
   `node server/src/index.js`.
   `GET /api/health` should answer `"ok":true`.
7. **Stop it and delete the whole throwaway folder**, decrypted data included.

## Troubleshooting

| Symptom                                                     | Look at                                                                                                                                                                                        |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "the site did not answer on https://…/api/health"           | DNS: does the A record point here (`dig +short example.org`)? Ports 80/443 open in a provider firewall? `docker compose logs caddy` (Caddy mode)                                               |
| certbot fails (nginx mode)                                  | the same DNS and port checks; `/var/log/letsencrypt/letsencrypt.log`; Let's Encrypt's rate limits after many failed tries                                                                      |
| "ports 80/443 are served by …"                              | another web server (Apache, Traefik, …) holds the ports; the installer supports only an empty server or nginx                                                                                  |
| "another nginx server block already serves …"               | an existing nginx file claims the site's or calls name: remove that block or pick other names                                                                                                  |
| "… would load before the other sites' servers"              | a file sorts after `zz-seasonal-*.conf`: mark the server that should answer requests by IP address `listen … default_server` in your own file                                                  |
| "… answered requests without a known name …"                | the certificate shown without SNI changed after the reload; the files are back. Mark your own `default_server` for 443, then run again                                                         |
| "port 3800 is taken" (nginx mode)                           | something else listens on 127.0.0.1:3800                                                                                                                                                       |
| calls connect but no audio/video                            | the UDP ports (50000–50499, 3478) and 7881/tcp in a provider firewall; LiveKit's log                                                                                                           |
| LiveKit logs "could not validate external IP"               | a warning at start: it checks its public IP by reaching itself (seen on the first deployment, 2026-11-01); it matters only if audio/video fail                                                 |
| "no terminal: the first admin was not created"              | run `sudo ./deploy/install.sh --admin` on a terminal                                                                                                                                           |
| "the event bot does not answer on …/bot-admin/health"       | the bot's env file needs `STANNOUNCEBOT_WEB_EMBEDDED=1` and `STANNOUNCEBOT_WEB_BASE_PATH=/bot-admin`, then a bot restart ("The event bot's admin page")                                        |
| "the price bot does not answer on …/price-bot-admin/health" | its env file needs `STPRICEBOT_WEB_ENABLED=1`, `STPRICEBOT_WEB_EMBEDDED=1` and `STPRICEBOT_WEB_BASE_PATH=/price-bot-admin`, then `systemctl restart stpricebot` ("The price bot's admin page") |
| a run stopped half-way                                      | fix the cause and run the installer again (it continues), or `--rollback` the printed snapshot                                                                                                 |
| no outage e-mail, or "could not be sent" on the test        | `journalctl -u seasonal-watchdog.service` (the reason, never the password); the address in Admin → Settings → Alerts; `--outage-mail` for the account                                          |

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

## Testing the installer

`bash deploy/test/run.sh` runs the installer end to end on a PC with Docker. Each scenario
starts a systemd Ubuntu container as the server. Pebble (a local ACME server) stands in for
Let's Encrypt, and a small DNS points the test names at the server. Each scenario runs:

1. install from the working tree, with an answers file and a typed password (it must show only
   as `*` in the output);
2. checks: health over HTTPS against Pebble's root, the www redirect, call signalling over wss,
   the admin, file modes, the backup decrypting with the age key, ufw's rules (the server's own
   kept, exactly the missing ones added), and in nginx mode the answer for unknown names;
3. install again (the secrets must stay the same);
4. `--status`;
5. `--uninstall` (data and secrets must stay);
6. install once more (the data must still be there).

The scenarios:

- `caddy`: an empty 24.04 server, calls with recording, backups;
- `nginx`: a 24.04 server whose nginx already serves another site with its own certificate and
  no `default_server`; its file name sorts after the old `seasonal-*.conf`, as on the first
  deployment. That site must keep answering, unchanged, with its own certificate, also for
  requests by IP address and without SNI (`checks.sh unknown-name`, compared with the answer
  before the install). Before the second install the installer's files get their old names: the
  same check must then fail (the old behaviour), and the second install must move them and pass
  it again. ufw is active with `80,443/tcp`, `7881`, `50000:60000/udp` and `5349/tcp` for IPv4
  only: the installer may add only `3478/udp` and the IPv6 rule for `5349/tcp`. Before the second
  install, `80/tcp` and `443/tcp` are added and recorded in `ufw-added` beside `80,443/tcp`, as
  an earlier installer left the first server: the second install must remove exactly those two
  and say so. Every run is on a terminal without `--yes`: the first install must ask the
  CoinGecko key (answered empty), the later runs must not (`run-installer.exp` fails if they
  do). The Discord login's client id is answered empty the same way. The "KEEP SAFE" note must show when a run makes a 2FA key (the first install, or the
  `--update` that adds `RECOVERY_CODE_KEY`; on purpose, `KEY_NOTE` in `install.sh`, checked by
  `deploy/test/recovery-key.test.sh`) and on no re-run or `--update` that finds both keys, each
  run takes one backup ("the first one" only the first time). With backups set up, the checkout tracks a bare "origin"
  repository inside the server; after the re-run origin gets a newer commit. `--update` must
  first refuse while a tracked file is modified (same commit, site not restarted), then take
  exactly one backup, keep the secrets and the remembered answers, move the checkout to the new
  commit on `master` and serve it (`/api/health`), with the same answer for unknown names. The
  event bot's admin page: asked on the first install and answered empty (remembered `none`, no
  locations, no include), not asked again; then a stub bot on 127.0.0.1:8090 (`stub-bot.py`,
  which records every request's headers) and a test env file with
  `STANNOUNCEBOT_WEB_ADMIN_TOKEN="<random>!@%;{}#'"` (double-quoted, with punctuation, CRLF line
  ends) are configured with an answers file, as the owner does. `checks-bot-admin.sh` logs in through the site's own API (the test admin with 2FA set up,
  a registered member) and checks: the admin gets the bot's page and the bot got its token and
  `X-Acting-User: admin`; a guest gets 401 (also with a forged token) and the member 403, none of
  which reach the bot; a forged `X-Bot-Admin-Token`, `X-Acting-User` and `X-Forwarded-For` from
  the browser never reach it; a cross-origin POST gets 403, a same-origin one passes with one
  audit entry; the token is in no nginx log, answer, `site.env`, state, snapshot, site container
  environment or log, nor in the installer's output; the answer for unknown names is unchanged.
  With the installer's `X-Acting-User` line taken out by hand, the header check must fail. After
  `--update` the page still works, `--uninstall` removes it, and the install after it brings it
  back.
- `jammy`: a 22.04 server, the site alone, ufw active with the app profile `Nginx Full`: the
  installer may add only `443/udp`. The admin password is typed first too short, then with a
  differing confirmation; the installer must explain and ask again each time.

The script takes the scenarios as arguments (`bash deploy/test/run.sh nginx`). It is not part of
`npm run verify` or CI: it takes long and needs privileged containers. Everything it creates
carries the label `seasonal.test` and is removed at the end (`KEEP=1` keeps it). Not testable
there: UDP media from outside (the PC's Docker network is not the internet).

Four quick ones run in CI (no root, no Docker): `bash deploy/test/bot-admin-token.test.sh` checks
how the event bot's token is read from its env file and which tokens nginx can carry ("The
event bot's admin page", "The token"); `bash deploy/test/price-bot-admin.test.sh` checks the
price bot's part (its question, the env file writer that never overwrites and keeps the mode, the
token never shown, the include, the nginx location, `--update` and the options; "The price bot's
admin page"); `bash deploy/test/discord.test.sh` checks how the Discord
settings are taken (from a secret file or the terminal, asked once, removed with `--discord`,
the secret never shown; "Discord login"); `bash deploy/test/update-copy.test.sh` checks the copy
`--update` makes without backups (where it lands, root only, the newest three kept, a failed
copy stopping the update, no copy with backups set up; "Updating"); `bash
deploy/test/backup-listing.test.sh` checks that the installer's newest backup (before an
install or update, and in `--status`) is an encrypted archive by name, never the `recordings/`
folder beside them (since 2026-11-11). `sudo bash
deploy/test/server-hardening.test.sh` checks the hardening of 2026-11-04 (the bot page's
headers, the logs without secret queries, LiveKit on 127.0.0.1, the refusal of a checkout
others could change, the backup folder 750; as root also the folder's rules for real).

## Nightly checks

`.github/workflows/nightly.yml` (decided 2026-12-06: nightly and before production, never per
change) runs at 02:23 UTC and by hand, on `master` (`gh workflow run nightly.yml`). It reports and
never fails on findings; each job writes its findings to the run's summary and uploads the full
report as an artefact (14 days). It does not run on a push or a pull request, and it never
touches the server.

| Job             | What                                                                                                                                                                                                                                                            | Artefact                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `typecheck`     | `tsc --noEmit` over server, client and shared with `tsconfig.nightly.json` (checkJs, not strict, used by this job alone; node and Vite's client types, test files left out: they do not check cleanly by configuration alone); the errors counted per workspace | `typecheck-report` (`tsc.txt`) |
| `coverage`      | `scripts/coverage.mjs`: the unit tests with line coverage, lines covered per workspace                                                                                                                                                                          | `coverage-report`              |
| `trivy and ZAP` | The production image built from `deploy/site/Dockerfile`, scanned by trivy for HIGH and CRITICAL; then started on its own throwaway data folder and scanned by the ZAP baseline (the site's own URLs only, a passive scan)                                      | `image-reports`                |

Four more workflows run nightly on `master` since 2026-12-15, all by hand too (`gh workflow run
<file>`) and none on a push or pull request; they follow kit v0.64.2, the version `master` uses
(the "Source" line in each header; Renovate's group "seasonal-kit" moves them with the package):

| Workflow      | UTC   | What                                                                                                                                     |
| ------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `browser.yml` | 03:11 | The whole browser suite in Chromium, Firefox, WebKit and an iPhone in WebKit (one job each); red when a test fails                       |
| `knip.yml`    | 03:37 | Unused files, exports and dependencies (`knip.json`), report only                                                                        |
| `static.yml`  | 04:41 | zizmor, actionlint, jscpd, Semgrep, dependency-cruiser (`.dependency-cruiser.cjs`), report only                                          |
| `sweep.yml`   | 05:13 | The layout sweep: the picture run on made-up data at the three windows; red for a screen not taken or a NEW finding; pictures kept 1 day |

Trivy and ZAP run from images pinned by digest (taken 2026-12-09). Before the owner updates the
server, start it once by hand and read the summary: a HIGH or CRITICAL finding that a
dependency update or a header fixes gets a branch of its own; any other is a question for the
owner.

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

| Key                     | Value                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`        | `openssl rand -hex 32` (production refuses less than 32 characters)                                                                                                 |
| `BOOTSTRAP_TOKEN`       | `openssl rand -hex 32`, only until the first admin exists                                                                                                           |
| `SECRET_ENCRYPTION_KEY` | `openssl rand -base64 32`: encrypts 2FA secrets; **keep a copy off the server**, apart from the backups (losing it locks 2FA: docs/AUTH.md)                         |
| `RECOVERY_CODE_KEY`     | `openssl rand -base64 32`, never the key above: keys the 2FA recovery codes; **keep a copy off the server** too (losing it voids the codes issued since 2026-11-22) |
| `CALLS_URL`             | `wss://<CALLS_DOMAIN>`                                                                                                                                              |
| `CALLS_API_KEY`         | a key name, e.g. `seasonal`                                                                                                                                         |
| `CALLS_API_SECRET`      | `openssl rand -hex 32` (the same pair goes into `deploy/calls/.env` as `LIVEKIT_KEYS="<key>: <secret>"`)                                                            |
| `COINGECKO_API_KEY`     | a free CoinGecko Demo key: ETH, POL and BTC prices on `/info/prices`; empty: "not connected" (docs/BOTS.md)                                                         |
| `BACKUP_RECIPIENT`      | the `age1…` public key ("Backups")                                                                                                                                  |
| `VAPID_PUBLIC_KEY`      | with `VAPID_PRIVATE_KEY`: the web push key pair, base64url (P-256); `npx web-push generate-vapid-keys` makes one; empty: no push ("Web push")                       |
| everything else         | empty: the defaults fit (docs/ARCHITECTURE.md, "Runtime configuration"); chat limits and link previews are admin settings (docs/SETTINGS.md)                        |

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
(127.0.0.1 only). Egress takes a recording only when that cost fits its free CPUs; with its
default cost (4) and the earlier 2-CPU limit it declined every one, and the start timed out
(fixed 2026-11-06). Memory: a recording on the VPS peaked at 1.79 GB (2026-11-06), too close to
the earlier 2 GB. Chrome's font cache is the volume `egress-cache`, filled once by the one-shot
service of the same name before egress starts, so the first recording after an update does not
wait for Chrome to build it (docs/CALLS.md, "Recording"; fixed 2026-11-09). In `deploy/calls/.env` set `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` (the same
pair) and `RECORDINGS_DIR=<site-data mountpoint>/media/recordings`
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

CI (`.github/workflows/ci.yml`, job "deployment files") builds the image (no push) and starts it
in production mode against `/api/health`. It validates both compose projects and all Caddyfiles
(also with the installer's sites folder), runs the PC side's tests (PowerShell for Windows, POSIX
sh for Linux and macOS) and the installer's token and Discord tests
(`deploy/test/bot-admin-token.test.sh`, `deploy/test/discord.test.sh`),
and runs shellcheck over the installer, its tests and the PC side's
shell script, on every pull request.
