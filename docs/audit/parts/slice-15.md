Slice 15: 32 files, 4506 lines read, 16 findings.

### 15-1 The two embedded-bot libraries are near copies of each other [medium]
- Where: deploy/install/lib/bot-admin.sh:19-186 and deploy/install/lib/price-bot-admin.sh:23-261 (the shared part already moved to bot-embed.sh:18-157).
- Today: `*_on` (bot-admin.sh:36, price-bot-admin.sh:50), `*_token_from_file` (42 / 56), `*_token_check` (51 / 64), `*_question` (57 / 83), `ask_*` (81 / 130), `write_*_token` (116 / 183), `*_before_nginx` (121 / 189), `*_after_nginx` (132 / 201), `nginx_*_locations` (145 / 218), `*_rollback` (151 / 225), `remove_*` (173 / 248), `*_status` (180 / 255) are the same twelve functions twice, differing only in variable prefix, default URL/key, label and a few behaviours. The behaviours drifted: the event bot's health hint curls once (bot-admin.sh:139), the price bot's retries 10 times (price-bot-admin.sh:209); the rollback of the event bot dies on a missing typed token, the price bot's checks the token is non-empty (price-bot-admin.sh:239) where bot-admin.sh:164 does not; the event bot supports a typed token, the price bot an env-file setup. Adding a third bot page means a third copy.
- Simpler: one table like `EMBEDDED_GAMES` in games.sh (slug, variable prefix, default url/key/file, nginx path, label, who) and one set of functions that take the entry; keep only the real differences (typed token, env-file setup) as small hooks. Also rename `BOT_ADMIN_HEADERS` / `bot_admin_headers` (bot-embed.sh:76-91), which serve both bots, to `bot_embed_*`.
- Owner sees a difference? No (unless the drifted retry/health behaviour is made equal on purpose).
- Size: medium (shell, covered by deploy/test/bot-admin-token.test.sh and price-bot-admin.test.sh).

### 15-2 `--outage-mail` is only half wired as an installer flag [small]
- Where: deploy/install.sh:105, 159, 175-194, 178; deploy/install/lib/update.sh:20-33, 11-13.
- Today: every other "ask again" flag (--coingecko, --discord, --bot-admin, --price-bot-admin, --bingo, --mini-games, --race, --cases) has two guards in install.sh:179-194 (needs an install action, not with --yes) and is passed on by `reexec_installer` (update.sh:24-31). `--outage-mail` has neither: `--outage-mail --yes`, `--outage-mail --status` or `--outage-mail --uninstall` are accepted and ignored silently, and `--update --outage-mail` / `--commit REF --outage-mail` lose the flag at the re-exec (the new process never sees it, so the account is not asked). The `--update goes alone (...)` message (install.sh:178), the header (install.sh:12-22) and update.sh:11-13 also omit it.
- Simpler: see 15-3; at least add the two guards, the re-exec argument and the text.
- Owner sees a difference? Yes, only for `--update --outage-mail` (it now asks, as the other flags do).
- Size: small.

### 15-3 install.sh repeats one pattern per flag and keeps four key lists [medium]
- Where: deploy/install.sh:75-80 (ANSWER_KEYS), 129-194 (flag variables and 16 near-identical `die` lines), 82-127 (usage), deploy/install/lib/update.sh:20-33, deploy/install/lib/common.sh:334-338 (STATE_KEYS), deploy/install/answers.example.
- Today: each "ask again" flag is declared (`ASK_X=no`), parsed, checked twice (install.sh:179-194), listed in the `--update` refusal text (178), re-passed in `reexec_installer`, and described in usage. Eight flags times five places. The four games already have a table (games.sh:30-35) but install.sh:139-142, 155-158, 181-188 and update.sh:28-31 spell them out again. ANSWER_KEYS, STATE_KEYS and answers.example are three hand-kept lists of nearly the same names.
- Simpler: one list `ASK_FLAGS="coingecko:ASK_COINGECKO ..."` (games appended from `EMBEDDED_GAMES`), looped for the declaration, the parser, the two guards and the re-exec; derive the games' keys in ANSWER_KEYS from `EMBEDDED_GAMES`.
- Owner sees a difference? No (apart from 15-2).
- Size: medium.

### 15-4 Migrations for states that existed once are still carried [medium]
- Where: deploy/install/lib/nginx.sh:54-63, 114-145 (`nginx_migrate_names`, old-name removal in `nginx_place`), deploy/install/lib/nginx-default.sh:18-20, 137-139, deploy/install/lib/manage.sh:36-39, deploy/install/lib/games.sh:104-109 (GAMES_BINGO_EMBEDDED), deploy/install/lib/firewall.sh:11-15, 84-117 (`ufw_redundant`, `ufw_drop_redundant`), deploy/install/lib/services.sh:23-26 and 34-39 ("one made 755 before 2026-11-04 / 2026-11-06"), deploy/pc/get-seasonal-backups.sh:128-130 and psm1:130-132 ("a server from before 2026-11-11").
- Today: code and comments keep handling the names before 2026-11-01, the Bingo-only switch, an earlier ufw rule and folder modes of old runs. There is one server (the owner's), already migrated; every nginx path list is doubled (`seasonal-*.conf` and `zz-seasonal-*.conf` in sites-available, sites-enabled, conf.d) and `nginx_own_paths` returns 12 paths where 6 would do.
- Simpler: drop the old-name handling, the redundant-rule dropper and the Bingo switch once the owner's server has run the current installer (it has, per the dates); keep `install -d -m ... -o ... -g ...` (it is the real fix) without the history in the comments.
- Owner sees a difference? No.
- Size: medium (delete, plus the matching test cases in deploy/test/).

### 15-5 /etc/seasonal flips between mode 700 and 755; install -d resets modes of other people's folders [small] [security]
- Where: deploy/install/lib/outage.sh:53 and 81 (`install -d -m 755 "$(dirname ...)"` = /etc/seasonal), deploy/install/lib/common.sh:342 (`install -d -m 700 "$STATE_DIR"`), deploy/install/lib/bot-embed.sh:59, deploy/install/lib/config.sh:47, deploy/install/lib/games.sh:94; and `install -d -m 755` on system folders at nginx.sh:305, auto-updates.sh:44, packages.sh:60.
- Today: `install -d -m MODE` also chmods an existing folder. `write_outage_smtp` (when asked) and `install_watchdog` (every run) set /etc/seasonal to 755; `save_state` sets it to 700 again (install.sh:313 and 322 sandwich the watchdog), so the folder is 755 between those lines and 700 at rest. The watchdog runs as root (deploy/site/systemd/seasonal-watchdog.service has no User=) and nothing non-root reads the folder, so 755 is not needed; all secret files inside are 600, so the effect is only that file names (routes, key copies, tokens) are listable for a moment and the code reads as if two modes were wanted. The same flag also resets the mode of folders the installer does not own (/etc/letsencrypt/renewal-hooks/deploy, /etc/apt/apt.conf.d, /etc/apt/keyrings) although firewall.sh and nginx.sh promise "touched as little as possible".
- Simpler: create the state folder in one helper (`state_dir`) with 700 and use it everywhere; use plain `mkdir -p` (no mode) for folders that belong to others.
- Owner sees a difference? No.
- Size: small.

### 15-6 "Write a root-only file in one step" is written five times [small] [security]
- Where: deploy/install/lib/bot-embed.sh:57-68, deploy/install/lib/games.sh:92-102, deploy/install/lib/config.sh:42-51, deploy/install/lib/common.sh:299-317 (`kv_set`/`kv_unset`), deploy/install/lib/outage.sh:51-63 (rm, `install -m 600 /dev/null`, five `kv_set`, each rewriting the file), deploy/install/lib/push.sh:23-33.
- Today: each spells `umask 077; mktemp; chown root:root; chmod 600; mv` (or `install -m 600 /dev/null`) itself; `chown root:root` and `chmod 600` after `umask 077 && mktemp` do nothing (the installer is root, mktemp makes 0600); `kv_set` rewrites the whole file per key (`save_state` = 31 rewrites, `write_site_env` about 25). A fix of the pattern (for instance a missing `sync` or a different mode) must be made five times.
- Simpler: one `write_secret_file DEST` (stdin to a mktemp in the destination folder, mv) and `kv_set_many FILE KEY=VAL...` writing once.
- Owner sees a difference? No.
- Size: small.

### 15-7 Installing a systemd unit with `sed` is written three times [small]
- Where: deploy/install/lib/services.sh:89-94 (calls-cert), 199-203 (backup), deploy/install/lib/outage.sh:93-97 (watchdog).
- Today: each does `sed "s|/opt/seasonal-entertainment|$INSTALL_DIR|g" unit >/etc/systemd/system/...`, installs the timer, `daemon-reload`, `enable --now`; outage.sh also substitutes the env path, services.sh also two placeholders. `uninstall` (manage.sh:110) lists the three unit names by hand. `$INSTALL_DIR` in a sed replacement breaks on `|` or `&` in the path (the checkout path is chosen by the owner).
- Simpler: `install_unit NAME [sed-expr...]` that does the copy, reload and enable; a `SEASONAL_UNITS` list used by `uninstall`.
- Owner sees a difference? No.
- Size: small.

### 15-8 The installer mirrors the site's password rules, which the bootstrap script already enforces [small]
- Where: deploy/install/lib/services.sh:123-138 (`password_problem`, UTF-16 unit counting in bash), 151-161; scripts/bootstrap-admin.mjs:36 (`validatePassword` from shared/accountRules.js:18-44).
- Today: 12 lines of byte arithmetic in bash copy PASSWORD_MIN 10 / PASSWORD_MAX 72 only to ask again before the container refuses. `bootstrap-admin.mjs` already runs the real rule and prints the reason; the installer already parses its output (services.sh:164-168). A change of the rule (shared/accountRules.js) silently desynchronises the installer.
- Simpler: delete `password_problem`; loop `ask_secret` + exec until the script exits 0, show its message on a rule refusal (distinguish it from "409 exists" as already done).
- Owner sees a difference? No (same questions; the password is asked again after the container's message instead of before).
- Size: small.

### 15-9 What a game is lives in two shell tables plus the server's list [small]
- Where: deploy/install/lib/games.sh:30-35 (EMBEDDED_GAMES) and 70-77 (`game_health_path` case), deploy/install/lib/maintain.sh:149-157, deploy/install/lib/outage.sh:76-80; server/src/games/embedded.js; deploy/site/Caddyfile (named in games.sh:27-29).
- Today: a new game needs an entry in the array, a `case` arm for its health address (otherwise it silently gets `/games/<slug>/`, which games.sh:63-69 says is the wrong thing for games with a public listing), the server's list, and the Caddyfile. The history of why each address was chosen sits in a 7-line comment on the function.
- Simpler: add the health path as a fourth field of `EMBEDDED_GAMES`; move the history to docs/GAME-INTEGRATION.md.
- Owner sees a difference? No.
- Size: small.

### 15-10 PC download scripts: recording names are not validated; two implementations of one job [small] [security]
- Where: deploy/pc/SeasonalBackups.psm1:37-45, 115, 140; deploy/pc/get-seasonal-backups.sh:107-125, 92, 117.
- Today: the archive names are checked against a strict pattern (psm1:18, sh:67-70) but a recording name is accepted when it ends in `.age` (psm1:41, sh:110) and is then placed inside an sftp batch line (`get ... "$partial"`) and a local path. A name with `"` in it (a compromised or misconfigured server; the user is read-only) breaks the batch quoting; the batch line is single-line, so no `!command` injection, but there is no reason to trust it. `.listing` is a temp file in the backup folder (sh:110, 125) where a variable would do. psm1:154 logs a broken download's removal as "removed X.partial (keeping N)". The PowerShell and sh scripts are two full implementations of the same 150 lines (decided for Windows and POSIX; logs and names must be kept equal by hand, tests in two languages).
- Simpler: check recording names with the pattern server/src/backup/recordings.js produces (psm1:35 names the source); read the listing from a variable. Keeping two scripts is acceptable; say in both headers which one is the reference.
- Owner sees a difference? No.
- Size: small.

### 15-11 loadtest.sh: small leftovers [small]
- Where: deploy/calls/loadtest.sh:36, 78, 153 (1.5 GB written as `1536 * 1024`, "1.5 GB", "1536 MB"), 66-73 and 132 (`step_command` echoes a string that `read -ra` splits again), 101-102 (INT/TERM trap runs `cleanup` and then `exit 130` fires the EXIT trap, so `cleanup` runs twice; the second run's `docker run ... room delete` fails on the already-removed keys file and is swallowed by `|| true`), 28 (CLI version only in a comment, next to the digest).
- Today: works, but the limit appears as three spellings and the argument list is built as text and parsed back.
- Simpler: a `MIN_FREE_MB=1536` used in all messages; build the command as an array (`step_command` fills `cmd`); `trap 'aborted=...; exit 130' INT TERM` and let the EXIT trap clean up once.
- Owner sees a difference? No.
- Size: small.

### 15-12 Header and comment drift [small]
- Where: deploy/install.sh:7-22 (the option list omits `--outage-mail`; line breaks mid-sentence at 13-15); deploy/install/answers.example:8 ("No secret belongs here") while `COINGECKO_API_KEY` is accepted from an answers file (install.sh:76, 256-260; it is not in the example); deploy/install/lib/manage.sh:6-15 and 41 ("never the event bot's token", "the bot's token include", "The event bot's token include": both bots have one, price-bot-admin-token.conf is handled at 43); deploy/install/lib/config.sh:189-191 and deploy/calls/livekit.yaml:11-14 (fine in content, but the claim "listens on 127.0.0.1 only" is followed by a parenthesis that contradicts it for Caddy mode: say it the other way round); deploy/pc/SeasonalBackups.Tests.ps1:38-41 (comment wrapped mid-sentence).
- Today: statements that are almost, but not quite, what the code does.
- Simpler: fix the sentences listed; for the answers file say "no secret except the optional COINGECKO_API_KEY" or remove that key from ANSWER_KEYS.
- Owner sees a difference? No.
- Size: small.

### 15-13 LiveKit's signalling port listens on every address in Caddy mode [small] [security]
- Where: deploy/install/lib/config.sh:189-194 (`livekit_bind` returns 0.0.0.0 in Caddy mode), deploy/calls/docker-compose.yml:19-22, deploy/calls/livekit.yaml:11-15; deploy/install/lib/firewall.sh:25-35 (7880 is not in the opened ports); deploy/install/lib/services.sh:77-80 (`curl -sk`).
- Today: with `network_mode: host` the Docker bridge address is not needed to be public: in Caddy mode port 7880 (the admin/signalling HTTP API, protected by the API key only) is reachable on the public interface unless ufw is active or the provider firewall blocks it. If ufw is inactive the installer only prints the ports to open (firewall.sh:121-124), and 7880 is not among them, so the user is not told to block it. The BACKLOG already records this as latent.
- Simpler: bind to the docker bridge gateway address (172.17.0.1 or the compose network's gateway, which `host.docker.internal:host-gateway` already resolves to in deploy/site/docker-compose.yml:63) instead of 0.0.0.0, or put LiveKit on a user-defined network that the site's Caddy joins.
- Owner sees a difference? No.
- Size: small to medium (decided with the BACKLOG step 7).

### 15-14 --update / --commit run fetched code as root with no authenticity check [small] [security]
- Where: deploy/install/lib/update.sh:42-88, deploy/install.sh:196-202.
- Today: `git fetch origin` then `merge --ff-only` and `exec` of the new `deploy/install.sh` as root. The trust is the GitHub account and transport only; a signed commit/tag is not required. `refuse_unsafe_checkout` (common.sh:67-72) protects against local writers well.
- Simpler: optionally `git verify-commit` / require a signed tag for `--update` once the owner signs releases; otherwise document the trust (docs/DEPLOYMENT.md "Updating") as the accepted model.
- Owner sees a difference? Only if signing is turned on.
- Size: small (decision first).

### 15-15 Secret values are not checked for characters that Docker Compose's env_file reads specially [small] [security-adjacent]
- Where: deploy/install/lib/discord.sh:35-40 (`[[:graph:]]{8,200}` allows `$`, quotes, `#`), deploy/install.sh:256-275 (CoinGecko key unchecked), deploy/install/lib/common.sh:299-307 (`kv_set` writes `KEY=value` raw), deploy/install/lib/outage.sh:42 (password).
- Today: values go into deploy/site/site.env, which compose reads as `env_file`; compose may interpolate `$NAME` and treat quotes in such values. The bot-token path is checked carefully (bot-embed.sh:24-43), the Discord secret, CoinGecko key and a pasted `OUTAGE_SMTP_PASSWORD` are not (the outage file is read by the watchdog's own reader, so only site.env values matter). Typical keys (alphanumeric, `-`, `_`) are fine; a Discord secret with `$` would arrive changed, the login would fail, and the cause is hard to see.
- Simpler: reject (or escape `$` as `$$`) in `kv_set` for files that compose reads; one rule in one place. Verify with a compose run before relying on it.
- Owner sees a difference? Only for values with such characters (now a clear message).
- Size: small.

### 15-16 Two mechanisms keep unknown names from reaching the site: catch-all.conf and nginx-default.sh [small]
- Where: deploy/nginx/catch-all.conf:1-25, deploy/install/lib/nginx-default.sh:63-98.
- Today: the installer builds a TLS-rejecting default server per address family where no other site listens on 443 (nginx_reject_servers), and also documents a manual `catch-all.conf` (ports 80 and 443 IPv4) "in use on the owner's server since 2026-11-02" which makes the installer's own one unnecessary there (it skips because another site listens on 443). The file is not installed by anything and its path exists only to be copied by hand.
- Simpler: let the installer own this: either install catch-all (also port 80 and IPv6 443) from `nginx_plan_default`, or drop the file and document the manual setup only in docs/DEPLOYMENT.md.
- Owner sees a difference? No (the owner's server already has it).
- Size: small.

### 15-17 BACKUP_RECIPIENT is written to site.env twice [small]
- Where: deploy/install/lib/config.sh:94 and deploy/install/lib/services.sh:197.
- Today: `write_site_env` sets it from the answers, then `install_backups` sets it again and restarts the site (`compose_site up -d site`, services.sh:198) although `start_site` already started it with the value; `--backups` (install.sh:355-363) relies on the second write because `write_site_env` is not run there.
- Simpler: `--backups` calls `write_site_env`'s one key (or the whole function, as `--admin` does at install.sh:350); remove the write and the restart from `install_backups`.
- Owner sees a difference? No.
- Size: small.
