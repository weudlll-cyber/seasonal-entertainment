Slice 16: 42 files, 4463 lines read, 9 findings.

### 16-1 The list of games is copied by hand into proxy, watchdog, tests and a 25-step doc [medium]
- Where: deploy/site/Caddyfile:49 (four feed paths spelled out); deploy/site/watchdog/seasonal-watchdog.sh:124-132 (`game_label` names the four games); deploy/test/games.test.sh:75-78, 88-117 (one copy-pasted block per game: question text, `--race`, `--cases`, answers.example), :152, :209 (paths); docs/ADDING-A-GAME.md:31-100, 150-168.
- Today: `deploy/install/lib/games.sh:30-35` (`EMBEDDED_GAMES`) is the installer's list and `server/src/games/embedded.js:22` the site's, but a new game still needs edits in about 25 places (the doc's section 2 and checklist). The Caddyfile, the watchdog label table and most per-game test blocks are independent copies, so a forgotten one fails silently (watchdog falls back to the slug; the Caddyfile would leave a feed reachable through the proxy). The doc line 31 "Nothing else in the code names the games" is not true (see 16-8).
- Simpler: Caddyfile `@gameFeeds path /api/games/*/account-changes*` (one rule for every game, past and future). Let the installer put the label into `WATCH_GAMES` (`slug=address` becomes e.g. `slug|Name=address`), or drop the label table and use the slug. In games.test.sh loop over `EMBEDDED_GAMES` for the question/flag/answers-example blocks (lines 88-117) and the path list; ADDING-A-GAME then shrinks to "one line in each of the two lists" plus content docs.
- Owner sees a difference? No (same pages, same e-mails; a watchdog e-mail may name a game by slug where it used the label if the table is dropped).
- Size: medium (touches Caddyfile, watchdog, installer WATCH_GAMES writer, one test file, one doc).

### 16-2 deploy/test/run.sh: one 180-line scenario() with mode branches, and a misplaced comment [medium]
- Where: deploy/test/run.sh:316-496 (`scenario`), :258-262 (stale comment), file is 522 lines.
- Today: `scenario()` carries three scenarios (caddy, nginx, jammy) as flags (`mode`, `ufw`, `backups`, `calls`, `COINGECKO`, `BOT_ADMIN`, `PASSWORD_MISTAKES`) with `[[ "$mode" == nginx ]]` and `[[ "$ufw" == no ]]` branches added one scenario feature at a time (bot admin, catch-all, `--update`, old nginx names, redundant ufw rules). Lines 258-259 are the doc comment of `output_has`/`output_lacks` but sit above `add_catch_all` (the real ones are at 278-281), so `add_catch_all` has two comments and the first is wrong. File is far past the 300/400 line rule 1 (shell is not covered by the ESLint check, so nothing stops it).
- Simpler: split the nginx-only parts into step functions in a second file (`run-nginx-steps.sh`: bot admin, catch-all, `--update`) called from `scenario`, keep helper functions in one place; delete the stray comment lines 258-259.
- Owner sees a difference? No.
- Size: medium (test refactor, behaviour must stay identical); the comment fix is small.

### 16-3 calls-cert.sh passes the domain into a remote `sh -c` string [small] [security]
- Where: deploy/site/calls-cert.sh:22.
- Today: `docker exec "$CADDY" sh -c "ls -d /data/caddy/certificates/*/$DOMAIN 2>/dev/null | head -n 1"` builds shell text from `$DOMAIN`. The value comes from the root-written unit (services.sh:89, sed of `CALLS_DOMAIN_HERE`) and the installer validates the domain, so it is not exploitable today, but a domain with a quote or `;` would run inside the Caddy container as root, and the script is documented as usable by hand (header lines 10-12). SOURCE is then used unquoted-in-string in lines 28-29 (they are quoted, fine).
- Simpler: `docker exec "$CADDY" sh -c 'ls -d /data/caddy/certificates/*/"$1" 2>/dev/null | head -n 1' _ "$DOMAIN"` (domain as a positional argument), or `docker exec "$CADDY" find /data/caddy/certificates -maxdepth 2 -name "$DOMAIN" -type d`.
- Owner sees a difference? No.
- Size: small.

### 16-4 Same settings defaulted in two or three places; .env.example incomplete [small]
- Where: deploy/site/Caddyfile:19 and deploy/site/docker-compose.yml:61 (ACME default URL; also deploy/install/lib/config.sh:117); deploy/site/Dockerfile:53-59 and docker-compose.yml:28-37 (NODE_ENV, HOST, PORT, DATABASE_PATH, MEDIA_DIR, BACKUP_DIR set in both); docker-compose.yml:63 (CALLS_UPSTREAM default exists only in compose, calls.caddy:14 has none); deploy/site/.env.example (lists the compose variables but not SE_IMAGE_REGISTRY, which docker-compose.yml:23, 48 reads).
- Today: compose always passes ACME_CA with the default, so the Caddyfile default is reachable only when the Caddyfile runs outside compose (games.test.sh:274 does exactly that, which is why it is not dead). The five runtime values exist in the image as defaults and again in compose as "win over site.env"; the compose copy is the one that matters on the server, the image copy only for `docker run` by hand.
- Simpler: keep one default per setting: leave ACME default in the Caddyfile only and pass `ACME_CA: ${ACME_CA:-}` only when set (Caddy's `{$VAR:default}` treats an empty variable as unset); say in the compose comment that the image ENV is the standalone default. Add `SE_IMAGE_REGISTRY=` to .env.example.
- Owner sees a difference? No.
- Size: small.

### 16-5 Watchdog header says the timer's unit sets the settings [small]
- Where: deploy/site/watchdog/seasonal-watchdog.sh:19-23.
- Today: "Settings, all from the environment (the timer's unit sets them)". The settings come from `/etc/seasonal/watchdog.env`, written by `install_watchdog` (deploy/install/lib/outage.sh:65-97) and read by the service unit (`EnvironmentFile=`, deploy/site/systemd/seasonal-watchdog.service:19); the timer sets nothing. WATCH_TIMEOUT (line 36) is also read but not listed in the header.
- Simpler: "the service unit's EnvironmentFile (written by the installer, outage.sh) sets them"; add WATCH_TIMEOUT to the list.
- Owner sees a difference? No.
- Size: small.

### 16-6 Watchdog reads files the site's container user controls, as root, and sends mail with the root-only account [small] [security]
- Where: deploy/site/watchdog/seasonal-watchdog.sh:52-56 (recipient), :158-178 (test request), :143-156 (result).
- Today: the container can write `outage-alert-address` and `outage-test-request` in the data folder. Reads are validated by `ADDRESS_RE` (line 45) and `REQUEST_RE` (line 47) and the write-back runs as the folder's owner (`setpriv`, lines 147-156, tested in watchdog.test.sh:226-264), so a planted symlink gives no file write and at most the first line of a host file if it looks like an address. What remains: a compromised site container can set the recipient to any address and make root's SMTP account send the fixed "Down"/"Test" texts there (every 2 minutes at most, via test requests once per distinct timestamp). The header (lines 14-18) does not say this is accepted. The `head -n 1 ... 2>/dev/null` read still follows a planted symlink as root.
- Simpler: nothing required; either state the trade-off in the header/DEPLOYMENT.md, or read the two files through the same `setpriv` owner (`as` array) as the write so root never opens them, and rate-limit the test mail (one per 10 minutes in the state file).
- Owner sees a difference? No.
- Size: small.

### 16-7 Hand-copied helpers and container names across deploy scripts and tests [small]
- Where: `kv` in deploy/site/watchdog/seasonal-watchdog.sh:49 and deploy/test/checks.sh:34 versus `kv_get` in deploy/install/lib/common.sh:293; container names `seasonal-site-site-1` / `seasonal-site-caddy-1` written out 17 times in 10 files (deploy/install.sh, install/lib/{bot-embed,detect,services}.sh, site/calls-cert.sh as argument, site/systemd/seasonal-calls-cert.service:19, test/checks-bot-admin.sh:36,123 (twice more), test/checks.sh, test/maintain.test.sh, test/run.sh) and derived only from `name: seasonal-site` in deploy/site/docker-compose.yml:14.
- Today: the watchdog must stay standalone (runs outside the installer), so its `kv` is a legitimate copy; checks.sh runs inside a server that holds the whole checkout (`$REMOTE/deploy/install/lib/common.sh`) and could source it. The container names depend on compose's project name and a rename would need 10 edits found only by grep (the tests would catch it, the systemd unit would not until the cert hand-over silently fails).
- Simpler: source common.sh's `kv_get` in checks.sh; give the two services `container_name:` in compose (or one `SITE_CONTAINER`/`CADDY_CONTAINER` variable in config.sh and pass it to the unit template via the existing `sed` in services.sh:89).
- Owner sees a difference? No.
- Size: small.

### 16-8 docs/ADDING-A-GAME.md has stale and missing statements [small]
- Where: docs/ADDING-A-GAME.md:6, 31-33, 138.
- Today: line 6 names the branch `feat/cases-slug` as the worked example, which no longer exists (branches are deleted after merge, rule 5); the commit `6d5c25f` does exist. Line 31 says "Nothing else in the code names the games", but `game_label` in deploy/site/watchdog/seasonal-watchdog.sh:124-132 and `game_health_path` in deploy/install/lib/games.sh:70-77 (health address per game, with a case for a game that documents a public health route) do, and neither appears in section 2 or the checklist (section 5). Line 138 says the own-Caddy route file goes into "`/etc/caddy/routes/` (in the repository, `deploy/site/routes/`)": that is the path inside the Caddy container; on the server the game installer writes to the host folder `deploy/site/routes/` (docker-compose.yml:69).
- Simpler: replace the branch name by the merge commit; add `game_health_path` and (until 16-1 is done) `game_label` to section 2 and the checklist; say "host folder `deploy/site/routes/` (mounted as `/etc/caddy/routes/`)".
- Owner sees a difference? No (docs only).
- Size: small.

### 16-9 calls.caddy says port 7880 is "closed to the outside" [small] [security]
- Where: deploy/site/caddy/calls.caddy:6-7.
- Today: the comment says LiveKit's signalling port 7880 on the host is closed to the outside. In Caddy mode LiveKit binds 0.0.0.0 so the Caddy container can reach it through host-gateway (deploy/test/server-hardening.test.sh:103-107 asserts `LIVEKIT_BIND=0.0.0.0` for caddy), so only the firewall keeps it closed; docs/BACKLOG.md:22 records this as a known latent item ("decide with step 7"). The file's comment states the intended state, not the real one.
- Simpler: change the comment to "closed to the outside by the firewall only (BACKLOG)", or finish the BACKLOG item (bind to the docker0/host-gateway address instead of 0.0.0.0).
- Owner sees a difference? No (comment) / no (bind change, if done right).
- Size: small (comment); medium if the bind is fixed.
