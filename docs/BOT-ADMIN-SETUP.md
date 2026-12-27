# Setting up the bots’ admin pages

How the installer shows the two bots' own admin pages inside the site (nginx mode), and what an
admin then sees. Part of the installer in [DEPLOYMENT.md](DEPLOYMENT.md); the bots themselves are
described in [BOTS.md](BOTS.md).

## The event bot's admin page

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

## The price bot's admin page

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
