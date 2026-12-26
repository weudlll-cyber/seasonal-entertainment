# Owner questions from the seven night pull requests (2026-12-26)

<!--
File:        OWNER-QUESTIONS-2026-12-26.md
Path:        docs/audit/OWNER-QUESTIONS-2026-12-26.md
Project:     Seasonal Entertainment
Description: The 60 rows of the seven night sheets (pull requests #174, #175, #177, #178, #179,
             #180, #181) whose status is "needs the owner's word", grouped by what the owner
             would notice. Source of each finding: the audit report on
             audit/simpler-2026-12-25 (the id is its number). File and line are those on the
             pull request's own branch, read on 2026-12-26.
-->

Every row below was left undone by the night run because the clean fix would change something
the owner can see, or something that cannot be proven here (no server, no picture run, no Docker
deploy test, no CI). Per row: the id (audit number), the pull request, the place, what is done
today, what the clean fix would change, and how large it is.

Size guide: small is one file or a few lines; medium is several files or one area; large is
across the project. Nothing here is large.

Pull requests: #174 `night/web-security`, #175 `night/web-two-mechanisms`, #177
`night/web-copies`, #178 `night/web-dead-code`, #179 `night/web-tests`, #180 `night/web-docs`,
#181 `night/web-other` (no such rows).

## Counts

| Group                                                | Rows |
| ---------------------------------------------------- | ---- |
| 1. What members see                                  | 12   |
| 2. What admins see                                   | 4    |
| 3. What happens on error                             | 7    |
| 4. Other (install, tests, docs, database, internals) | 37   |
| Total                                                | 60   |

Group 4 in parts: install and deploy 18, tests 5, docs 2, database 6, internals 6.

## 1. What members see (12)

#### 08-10 (#174) Verified marks stay in the browser after logout

- Where: `client/src/chat/safetyStore.js:14`, `client/src/chat/useSafetyNumber.js:23`.
- Today: the "this person is verified" and "last seen key" notes of private chats stay in the
  browser's storage after logout and after account deletion, so the next person on a shared
  device can read which members this device chatted with.
- Clean fix: clear those notes at logout and at account deletion. The catch: after a logout the
  "Verified" mark is forgotten on that device; clearing only at account deletion is the privacy
  minimum.
- Size: small (2 to 3 files).

#### 09-2 (#174) Two-factor buttons give no "Checking..." and can be pressed twice

- Where: `client/src/components/TwoFactorDisable.jsx:50`, `TwoFactorSetup.jsx:79`.
- Today: turning two-factor on or off takes about a second to work out the key. The button looks
  idle meanwhile, and a second click starts a second request (a second secret and QR code when
  setting up; a wasted try when switching off).
- Clean fix: use the same busy button as the password form: it reads "Checking..." and is
  disabled while it works. That is new visible text.
- Size: small (2 files).

#### 21-4 (#174) A reminder of a team-only call can reach someone who lost team rights

- Where: `server/src/calls/reminders.js:48` (`dueNotices`), `:76`.
- Today: a reminder made while the member could see the call still goes out if the member is no
  longer team, with the title of a call that is meant to be hidden from them.
- Clean fix: check the call's team-only mark and the member's role again when the reminder is
  due. The notice that arrives today would stop arriving for such a member.
- Size: small (1 file plus a test).

#### 22-12 (#174) Guest tokens of a framed chat never expire

- Where: `server/src/embed/guestTokens.js:24` (token has an id, name, origin and signature, no time).
- Today: a guest token is good for ever on its site; a leaked one can only be ended by changing
  the session secret, which ends every session.
- Clean fix: add an issue time and refuse tokens older than 30 days (the chat's own guest
  lifetime). A guest idle longer than that gets a new guest name.
- Size: small (1 to 2 files plus tests).

#### 20-13 (#174) Bot event window is a cache key per millisecond

- Where: `server/src/bots/routes.js:102`, `server/src/bots/botDb.js:28`.
- Today: a caller who varies the window start by one millisecond misses the cache every time and
  makes the server open the bot's database file again.
- Clean fix: round the start and end to the minute before using them, so one cached read serves
  everyone. The window's edges move by up to a minute, so an event right at an edge could appear
  or vanish.
- Size: small (1 file plus a test).

#### 04-2 (#175) The banner is written out five times

- Where: `client/src/app/Layout.jsx:75` (two-factor banner), `Layout.css:86`, plus
  `LazyBoundary.jsx`, `SiteBanner.jsx`, `UpdateNotice.jsx`, `SessionEndedNotice.jsx`.
- Today: five places repeat the banner's class names and role by hand, and the style sheet
  overrides the base look with doubled selectors.
- Clean fix: one `Banner` component with one style file. The two-factor banner would get the
  same row layout the others have, which is a visible change; it needs a picture run at the
  three sizes.
- Size: medium (about 8 files).

#### 07-2 (#177) Two copies of "what stands for a message without text"

- Where: `client/src/chat/PinBar.jsx:17`, `client/src/chat/LowMessageList.jsx:27`.
- Today: the pin bar and the message list each hold the same table (Sticker, GIF, Poll, File
  removed, File name). They already differ: a voice message reads "[voice message]" in the list
  and "File: name" in the pin bar.
- Clean fix: one shared label function. A pinned voice message would then read "[voice message]"
  in the pin bar too.
- Size: small (3 files).

#### 07-1 (#178) The connection limit "5" is typed into the notice

- Where: `client/src/chat/ConnectionLimitNotice.jsx:6` and `:19`, `server/src/chat/socket.js:93`.
- Today: the notice says "at most 5" although the limit is a site setting (and differs for
  guests), so the number is wrong when an admin changes it.
- Clean fix: drop the number from the text, or let the server send the limit. The line members
  read changes either way.
- Size: small (2 to 3 files plus tests; touches the messages text).

#### 13-5 (#178) Price chart: guessed offset and a copy of the form field look

- Where: `client/src/prices/prices.css:165` (`margin-left: 5.5rem`), `:318` (converter fields).
- Today: the time labels are pushed by a guessed 5.5rem so they sit under the plot, which only
  fits some number widths. The converter fields restyle what the form style already has.
- Clean fix: put the time labels into the same grid as the plot so they line up by
  construction, and reuse the shared field style. The labels would sit exactly under the plot
  for wide axis numbers, and the converter would change slightly.
- Size: small (1 to 2 files; needs the three picture sizes).

#### 13-7 (#178) Price tiles: layout held in place by negative margins

- Where: `client/src/pages/priceTiles.css:57` (`--mark`, `0.65` per character), `:114`, `:144`.
- Today: the mark was moved into its own grid column and then pushed back with negative margins;
  the price size is a calculation with a guessed glyph width.
- Clean fix: give the mark column its real padding and size the price with one clamp and one
  digit-width variable. The mark would move by a few pixels.
- Size: small to medium (1 file; needs the three picture sizes).

#### 04-10 (#178) The chat drawer repeats "set open and remember" three times

- Where: `client/src/app/ChatDrawer.jsx:52` (`openDrawer`), `:61` (direct request), `:69`
  (`closeDrawer`).
- Today: three functions each set the open state, remember it and move focus (in two of them).
- Clean fix: one function that does all three. A side effect: "Send private message" would also
  move focus into the drawer, as opening by the button does; today it does not.
- Size: small (1 file plus its test).

#### 23-9 (#180) The privacy page states numbers the owner can change

- Where: `server/src/info/seed/privacy.md:52` (7 days idle), `:62` and `:64` (90 days), `:73`,
  `:86` (14 days, 30 backups), `:121` (10 devices).
- Today: the published privacy text states these numbers as fact, while the code reads them from
  settings; a changed setting makes the page untrue.
- Clean fix: write "the idle limit set by the site (7 days by default)" instead of the number,
  or add a test that the text equals the default. Visitors read different wording, and the seed
  hash list in `earlier-seeds.json` gains an entry.
- Size: small (2 files).

## 2. What admins see (4)

#### 23-8 (#174) SVG icon check is a block-list

- Where: `server/src/media/icons.js:41` (`SVG_FORBIDDEN`), check at `:55`.
- Today: an admin's SVG is refused if it matches a list of bad patterns, then drawn into a small
  WebP; only the WebP is kept. The list might miss a clever spelling.
- Clean fix: refuse any SVG that contains links, styles, images or uses at all (allow-list). Some
  SVGs the list accepts today would then be refused. The WebP drawing stays as the real
  protection.
- Size: small (1 file plus tests).

#### 03-5 (#178) Three tricks to reset a row's draft in the admin pages

- Where: `client/src/admin/AdminChatPage.jsx:165`, `AdminChatMediaPage.jsx`,
  `MediaPackSection.jsx`, `AdminSettingsPage.jsx:50`.
- Today: each admin page rebuilds a row by changing its key, and each uses a different key.
  The settings row resets only the row that changed.
- Clean fix: one rule (id plus a version) for all rows. After any action every settings row
  would lose its unsaved draft, because that page has no version today.
- Size: small (4 files).

#### 03-8 (#178) A labelled select is built by hand five times

- Where: `client/src/admin/AdminChatPage.jsx:37`, `GameForm.jsx:29`, `SiteRules.jsx:31`,
  `SettingForm.jsx`, `RoomStepRule.jsx`.
- Today: five admin forms write the same label, select and hint by hand, with different markup.
- Clean fix: one shared select field. The markup and spacing of those forms would change a
  little.
- Size: small (6 files).

#### 12-7 (#178) Two bot admin pages are 24-line wrappers

- Where: `client/src/pages/ManageEventsPage.jsx:7`, `ManagePriceBotPage.jsx`,
  `client/src/app/App.jsx:62`.
- Today: each page file only holds a config object and one line around the shared bot admin
  frame, and each has its own test file.
- Clean fix: render the frame with the config straight from `App.jsx`. The two small separately
  loaded chunks and their documented files and tests would go. The audit says to keep them if
  separate chunks are wanted.
- Size: small (about 6 files).

## 3. What happens on error (7)

#### 21-10 (#175) Two rate-limit mechanisms

- Where: `server/src/chat/senderLimit.js:13` (`makeWindowLimit`), `server/src/http/rateLimit.js:24`
  (`makeLimiter`); previews import the chat one.
- Today: a hand-made sliding window and the library's limiter exist side by side. Commit
  `47c55eb` only moved the hand-made one to `http/rateLimit.js` so previews no longer import
  from chat.
- Clean fix: one limiter. The library's window is fixed, not sliding, so refusals and wait times
  would come at other moments than today.
- Size: medium (about 5 files plus tests).

#### 16-1 (#175) The list of games is copied into proxy, watchdog, tests and a doc

- Where: `deploy/site/Caddyfile:49`, `deploy/site/watchdog/seasonal-watchdog.sh:124`
  (`game_label`), `deploy/test/games.test.sh`, `docs/ADDING-A-GAME.md`.
- Today: four feed paths are spelled out in the proxy, the watchdog has its own table of game
  names, and each is a separate copy a new game can forget.
- Clean fix: one wildcard rule in the proxy for every game's feed and drop the watchdog name
  table. That changes what the proxy refuses and a watchdog mail would name a game by its short
  name instead of its label.
- Size: medium (5 files).

#### 21-13 (#178) Stage invite and release write the database before the call service

- Where: `server/src/calls/stageRoutes.js:48` (`unstage`), `:75` and `:76` (invite).
- Today: if the call service fails after the database was changed, the two disagree; two
  organisers inviting at once can both pass the capacity check.
- Clean fix: call the service first, then write the flag, and check capacity with no waiting
  between check and write. The order of database and call-service work changes, and a test here
  cannot prove the race behaviour.
- Size: small (1 file plus tests).

#### 21-14 (#178) Create and start of a call leave half-done state on a race or failure

- Where: `server/src/calls/routes.js:202` (`shareCall` after the create), `:217` and `:218`
  (`openRoom` before `markLive`).
- Today: if sharing fails the call exists without its flag though the answer is an error; if two
  people start at once the loser leaves an open room behind.
- Clean fix: share inside the create transaction; mark live first, then open the room and undo
  the mark if opening fails. Failure and race behaviour changes.
- Size: small (1 file plus tests).

#### 24-3 (#174) The "only a Buffer is a file" guard is pasted into ten places

- Where: `server/src/uploads/process.js:83` and `:114`, `server/src/uploads/routes.js:105`
  (plus the places named in 23-1 and 22-6).
- Today: the same long test is spelled out in each upload path, because the extra terms are what
  the CodeQL scanner recognises as a guard. A refused upload gets the same answer from all of them.
- Clean fix: one helper `isFileBody`. Whether the scanner still sees a guard through a helper
  only CI can show, and no such helper exists to copy.
- Size: small (4 files); outcome depends on a CI run.

#### 23-1 (#177) The "is this a Buffer" guard is copied seven times

- Where: `server/src/media/imageCheck.js:73`, `server/src/media/icons.js:66`,
  `server/src/media/adminRoutes.js:90` (and the files of 24-3 and 22-6).
- Today: same guard and same reason as 24-3; the first two terms are redundant, and
  `adminRoutes.js` repeats a check the image check already makes.
- Clean fix: the one shared helper of 24-3, and drop the repeat in `adminRoutes.js`. Same
  CodeQL question as 24-3; the night run made no change.
- Size: small (4 files); decide together with 24-3.

#### 22-6 (#177) Body checks written out twice in the direct file routes

- Where: `server/src/directFiles/routes.js:110` and `:171`.
- Today: the same long guard sits in both handlers (the string and array terms are the
  scanner-visible part); only the import order was fixed (in `64cee4b`).
- Clean fix: the one helper of 24-3 in both handlers; same open CodeQL question.
- Size: small (1 file); decide together with 24-3.

## 4. Other (37)

### 4a. Install and deploy (18)

None of these can be run here; each needs the installer, the Docker deploy test
(`deploy/test/run.sh`, long) or the server.

#### 01-5 (#174) Tool versions and digests are pinned unevenly

- Where: `.github/workflows/knip.yml:38` (`knip@6`), `nightly.yml:40` (`trivy:latest@sha256`),
  the gitleaks and osv-scanner digests copied in `ci.yml` and `static.yml`.
- Today: knip is a floating major; three files carry the same digests, so Renovate and the
  workflow tests must know all of them.
- Clean fix: an exact knip version and one home for the digests. The trivy version for its
  digest is not known here, and the change alters how Renovate and the workflow tests update the
  pins.
- Size: small (3 to 4 workflow files plus `deploy/test/renovate.test.sh`).

#### 14-11 (#174) Call recording: Redis without a password

- Where: `deploy/calls/docker-compose.recording.yml:26` (redis, loopback only), `:31`.
- Today: any local process on the server can use the recording Redis. This is the usual LiveKit
  design, kept on loopback.
- Clean fix: set `requirepass` from the `.env` for Redis, LiveKit and egress. It changes the
  deployed recording setup and cannot be run here.
- Size: small (1 to 3 files).

#### 15-5 (#174) `/etc/seasonal` flips between mode 700 and 755

- Where: `deploy/install/lib/outage.sh:53` and `:81`, `common.sh:342`, plus `install -d` on
  system folders in `nginx.sh`, `auto-updates.sh`, `packages.sh`.
- Today: the installer makes the folder 755 for a moment, then 700 again, and resets the mode of
  folders it does not own.
- Clean fix: one helper that makes the state folder 700 everywhere, and plain `mkdir -p` for
  other people's folders. It changes folder modes on the server.
- Size: small (6 files).

#### 15-6 (#174) "Write a root-only file in one step" is written five times

- Where: `deploy/install/lib/common.sh:299` (`kv_set`), `outage.sh:55`, `bot-embed.sh`,
  `games.sh`, `config.sh`, `push.sh`.
- Today: five installer paths each spell out the same safe-write steps, and every secret key
  rewrites the whole file.
- Clean fix: one `write_secret_file` and one `kv_set_many`. It touches the paths that handle
  root secrets, which cannot be proven here.
- Size: small to medium (6 files).

#### 15-13 (#174) LiveKit's signalling port listens on every address in Caddy mode

- Where: `deploy/install/lib/config.sh:186` and `:192` (`livekit_bind`), `deploy/calls/docker-compose.yml`.
- Today: port 7880 is reachable on the public address unless the firewall blocks it, and the
  installer does not tell the owner to block it. The BACKLOG records it as latent.
- Clean fix: bind it to the Docker bridge address instead. That changes how the port is exposed
  and is meant to be decided with BACKLOG step 7.
- Size: small to medium (3 files).

#### 15-15 (#174) Secret values are not checked for `$` and quotes

- Where: `deploy/install/lib/common.sh:299` (`kv_set`), `deploy/install/lib/discord.sh:38`.
- Today: a Discord secret or CoinGecko key with `$` or a quote can arrive changed in the site
  file, so the login fails and the cause is hard to see.
- Clean fix: refuse such values (or escape `$`) in one place, with a clear message. The
  installer would no longer accept some values it accepts today; a compose run must verify it.
- Size: small (2 to 3 files).

#### 15-1 (#175) The two embedded-bot libraries are near copies

- Where: `deploy/install/lib/bot-admin.sh:36` onward and `price-bot-admin.sh:50` onward.
- Today: the same twelve functions exist twice and have drifted (the price bot retries the
  health check ten times, the event bot once).
- Clean fix: one table-driven set of functions with small hooks for the real differences. The
  drifted behaviour must be made equal on purpose, which changes installer behaviour the tests
  here cannot prove.
- Size: medium (3 files plus two shell tests).

#### 15-16 (#175) Two mechanisms keep unknown names from reaching the site

- Where: `deploy/nginx/catch-all.conf:12`, `deploy/install/lib/nginx-default.sh:74`.
- Today: the installer builds its own rejecting default server, and a manual `catch-all.conf`
  is documented as in use on the owner's server; nothing installs the file.
- Clean fix: either let the installer install the catch-all (also port 80 and IPv6), or drop the
  file and document the manual step only. Either changes the nginx setup of the owner's server
  or the documented manual step.
- Size: small (2 to 3 files).

#### 15-7 (#177) Installing a systemd unit with `sed` is written three times

- Where: `deploy/install/lib/services.sh:89` and `:199`, `outage.sh:93`.
- Today: three places copy, substitute, reload and enable a unit; the uninstall lists the unit
  names by hand.
- Clean fix: one `install_unit` helper and one list of unit names. Only a full Docker deploy test
  or the installer proves it.
- Size: small (3 to 4 files).

#### 15-8 (#177) The installer mirrors the site's password rules

- Where: `deploy/install/lib/services.sh:127` (`password_problem`).
- Today: twelve lines of shell copy the password length rules just to ask again before the
  container refuses.
- Clean fix: delete them and let the real rule's message be shown. The password would be
  refused after the container ran instead of before; no test pins this.
- Size: small (1 file).

#### 15-17 (#177) BACKUP_RECIPIENT is written to the site file twice

- Where: `deploy/install/lib/config.sh:94`, `deploy/install/lib/services.sh:197`.
- Today: the key is set at the answers step and again by the backup step, which also restarts
  the site.
- Clean fix: set it once and drop the second write and the restart. The write and restart order
  in the installer and in `--backups` changes; only an installer run proves it.
- Size: small (2 files).

#### 16-7 (#177) Hand-copied helpers and container names across deploy scripts

- Where: `deploy/test/checks.sh:34` (`kv`), `deploy/site/docker-compose.yml:14`, the name
  `seasonal-site-site-1` in about ten files.
- Today: the container names are written out 17 times and derive from the compose project name.
- Clean fix: give the two services fixed names or one variable, and let `checks.sh` use the
  installer's helper. Names and paths the deploy tests and the systemd unit use would change.
- Size: small (up to 10 files).

#### 16-4 (#177) The same settings are defaulted in two or three places

- Where: `deploy/site/Caddyfile:19`, `deploy/site/docker-compose.yml:29` and `:61`,
  `deploy/site/Dockerfile`, `deploy/site/.env.example`.
- Today: ACME and the five runtime values have defaults in the image, in compose and in the
  Caddyfile, and `.env.example` lacks `SE_IMAGE_REGISTRY`.
- Clean fix: one default per setting and the missing example line. No unit test pins these and
  the installer cannot run here.
- Size: small (4 files).

#### 15-4 (#178) Migrations for states that existed once are still carried

- Where: `deploy/install/lib/nginx.sh:128` (`nginx_migrate_names`), `firewall.sh:84`
  (`ufw_redundant`), `games.sh` (Bingo switch), `manage.sh`, `services.sh`.
- Today: the installer still handles names, firewall rules and folder modes from before
  2026-11 although only one server exists and it has been migrated.
- Clean fix: delete that history and its test cases. Only the Docker deploy test or an installer
  run proves nothing else depended on it.
- Size: medium (about 8 files plus deploy tests).

#### 15-3 (#178) `install.sh` repeats one pattern per flag and keeps four key lists

- Where: `deploy/install.sh:75` (`ANSWER_KEYS`), `:135` to `:194`, `deploy/install/lib/update.sh:20`,
  `common.sh` (`STATE_KEYS`), `deploy/install/answers.example`.
- Today: each "ask again" flag is declared, parsed, guarded, re-passed and described in five
  places, and three lists of nearly the same names are kept by hand.
- Clean fix: one flag table looped over by all of them. Shellcheck and the light tests cannot
  prove it; 15-2 shows one owner-visible difference.
- Size: medium (4 files).

#### 15-2 (#178) `--outage-mail` is only half wired as an installer flag

- Where: `deploy/install.sh:105` (usage), `:159` (parse), `deploy/install/lib/update.sh:20`
  (`reexec_installer`).
- Today: the other flags are guarded and passed on when the installer restarts itself;
  `--outage-mail` is not, so `--update --outage-mail` loses the flag and never asks.
- Clean fix: add the two guards, the restart argument and the help text. `--update
--outage-mail` would now ask, as the others do; the installer cannot be run here.
- Size: small (2 files).

#### 01-13 (#178) GAMES_BINGO_EMBEDDED, a legacy switch next to GAMES_EMBEDDED

- Where: `server/src/config.js:196`, `server/src/games/embedded.js`, `.env.example`, tests and
  three docs.
- Today: two settings both say "Bingo is embedded"; the installer already removes the old one on
  update.
- Clean fix: delete the old variable everywhere. A server whose settings file still has it (not
  yet updated, or the development `.env`) would lose Bingo until `GAMES_EMBEDDED` names it.
- Size: small (about 8 files).

#### 01-6 (#180) The zizmor exception is a line number

- Where: `.github/zizmor.yml:15` (`nightly.yml:66`), `.github/workflows/nightly.yml:69`
  (`npm install ... typescript`).
- Today: the exception for the ad-hoc package install points at line 66 of `nightly.yml`; any
  edit above it re-enables the finding on the wrong line.
- Clean fix: make typescript and the node types dev dependencies, or move the install into its
  own step. That changes `nightly.yml` or package files, and zizmor cannot be run here to prove
  the ignore still matches.
- Size: small (2 to 4 files).

### 4b. Tests (5)

#### 02-3 (#177) "Write in General, click the name, Send private message" is copied in four specs

- Where: `client/e2e/direct.spec.js:52`, `directReport.spec.js:33`, `composerNarrow.spec.js`,
  `embedForeign.spec.js`.
- Today: about 15 lines repeat in each; one has a comment about a CI race the others lack.
- Clean fix: one `startPrivate(sender, recipient)` helper. It touches the menu flow and the race
  comment; only a browser run proves it.
- Size: small (5 files).

#### 02-8 (#177) "Nothing reaches past the window's edge" is measured six ways

- Where: `client/e2e/layoutShared.js:29` (`windowFits`), `speed.spec.js:186` (`smallTargets`),
  `composerNarrow.spec.js`, `polls.spec.js`, `profiles.spec.js`, `recordingPreview.spec.js`.
- Today: every phone spec writes its own measure of sideways overflow and the 44 px target rule.
- Clean fix: two shared helpers. Six measurements change; only a browser run proves they still
  measure the same.
- Size: small (7 files).

#### 02-9 (#179) The "fullest home" stub answers exist in three variants

- Where: `client/e2e/layout.spec.js:187` onward, `speed.spec.js:159`, `prices.spec.js:20`.
- Today: three specs define the API answers for games, calls, prices, polls and glimpse
  separately, with slightly different shapes.
- Clean fix: one `apiStubs.js`. The stub shapes (`spark`, `at`) of three specs would change; only
  a browser run proves the three stay identical.
- Size: medium (4 files).

#### 28-8 (#179) Tests of `scripts/pictures` live in the server workspace

- Where: `server/test/pictureFindings.test.js:6`, `server/test/reviewPictures.test.js:138`.
- Today: the picture scripts have no workspace, so their tests ride along with the server's.
  Commit `f6b4eae` already renamed the helper to `packageFolderFor`.
- Clean fix: move the tests to `scripts/pictures/test/`. The test configuration and the CI paths
  change.
- Size: small (3 files plus CI config).

#### 16-2 (#178) `deploy/test/run.sh` has one 180-line `scenario()` with mode branches

- Where: `deploy/test/run.sh:316` (`scenario`; the file is 523 lines).
- Today: three scenarios (caddy, nginx, jammy) are one function with branches. Commit `b50c485`
  only fixed a stray duplicate comment.
- Clean fix: split the nginx-only parts into step functions in a second file. The Docker deploy
  run must prove the behaviour stays identical.
- Size: medium (2 files, about 200 lines moved).

### 4c. Docs (2)

#### 18-5 (#180) `DEPLOYMENT.md` is a 1517-line file with several jobs

- Where: `docs/DEPLOYMENT.md` whole file (sections at `:14`, `:711`, `:876`, `:1211`, `:1245`,
  `:1271`, `:1497`).
- Today: installer reference, bot pages, watchdog, updates, backups, restore, troubleshooting and
  tests sit in one file. Commit `2e36a4a` folded only the stale CI paragraph.
- Clean fix: split it along the owner's tasks. Many links from other docs and the installer help
  would change.
- Size: medium (a new set of docs and many link edits).

#### 19-1 (#180) The dark design mockups are copies of the light ones

- Where: `docs/design/se-style/StyleBlocks2Dark.dc.html:117`, `StyleSubpagesDark.dc.html`,
  `docs/design/se-style/README.md`.
- Today: two files differ from their light twins by one value (`"default":true`); each light file
  already has a dark toggle.
- Clean fix: delete the two dark files and say in the README that the dark view is the toggle.
  That deletes design copies the owner approved.
- Size: small (3 files).

### 4d. Database and schema (6)

#### 21-9 (#175) Two sources for every column, and migrations for unreleased databases

- Where: `server/src/calls/schema.js:112` (`migrateCalls`), `server/src/chat/schema.js:158`
  (`ADDED_COLUMNS`), `:181` (`DROP TABLE IF EXISTS direct_reads`).
- Today: each column is written in the create statement and again in a migration list; some steps
  only serve development databases.
- Clean fix: delete the dead steps and keep one list. It depends on which databases still exist;
  that is a schema decision.
- Size: medium (small if only the dead steps go).

#### 22-2 (#177) Card-path logic copied in three places; the trailing-slash variant

- Where: `server/src/games/testers.js:17`, `server/src/games/openRounds.js:40`,
  `shared/gameRules.js` (`GAME_PATH_PATTERN`).
- Today: admin input never ends a card path in "/", yet the testers-only code still tests both
  spellings.
- Clean fix: one helper and drop the slash variant. An old card row that still ends in a slash
  could lose its testers-only state; the live database cannot be checked here.
- Size: small (3 files plus tests).

#### 22-15 (#178) `database.js` drops the events table at every start

- Where: `server/src/db/database.js:67` (`DROP TABLE IF EXISTS events`).
- Today: one extra statement at every start for a table no code creates any more; its comment
  ("nothing was online yet") is no longer true.
- Clean fix: delete the line once the owner's server has started since 2026-10-20. Only the
  owner knows whether a database with that table still exists.
- Size: small (1 file).

#### 23-5 (#178) Seed refresh by a growing list of old hashes

- Where: `server/src/info/seed.js:64` (`earlierSeeds`), `:73` (`refreshSeedPages`),
  `server/src/info/seed/earlier-seeds.json`.
- Today: every old text of a seed page is remembered by hand as a hash, or the page is silently
  never refreshed.
- Clean fix: store the hash of the seeded text in a new column and compare against it. It needs a
  schema change and a one-time fill from the JSON; not provably identical here.
- Size: medium (3 to 4 files plus tests).

#### 23-6 (#178) `migratePolls` repeats the table definition and reaches into the chat table

- Where: `server/src/polls/schema.js:97` (`migratePolls`), `:18` (the create).
- Today: three columns and two indexes exist only for an earlier development database, and
  `chat_messages.poll_id` is defined by the polls area.
- Clean fix: drop the three columns from the migration and move the indexes and `poll_id` to
  their own definitions. This only holds if no database still has the older shape.
- Size: small (2 files).

#### 20-9 (#178) The five member switches live in seven places; old migrations are carried

- Where: `server/src/accounts/schema.js:92` and `:109` (`splitHostFlag`), `:127`
  (`relaxEmailAndPassword`), `server/src/accounts/userStore.js:18` and `:111`.
- Today: adding a switch means editing seven places, and three migrations for databases older
  than 2026-10 are still carried.
- Clean fix: one switch table, and delete the migrations. The table is small; the deletion is a
  decision whether any older database is still around. The night run touched neither.
- Size: medium (4 files plus tests).

### 4e. Internals (6)

#### 08-2 (#177) Four copies of "tell the connection who the reader is"

- Where: `client/src/chat/useChatRoom.js:117`, `useNewMessageCount.js:25`, `useRoomGlimpse.js:49`,
  `usePersonalEvents.js:22`.
- Today: every chat hook tells the connection the signed-in member itself; one skips guests.
- Clean fix: one call at the session root. The order of socket close and open against
  `joinRoom` on login, logout and switch would change; only an end-to-end run proves it.
- Size: small to medium (5 files).

#### 08-6 (#178) The whole open conversation is reloaded on every "presence" event

- Where: `client/src/chat/useDirectEvents.js:16`, `client/src/chat/favourites.js:40`.
- Today: anyone changing online visibility makes every open conversation fetch and decrypt its
  newest 100 messages again; the conversation uses the event only for the partner's online mark.
- Clean fix: reload only on direct messages and take the online mark from elsewhere. Dropping the
  reload without that would leave the partner's online mark stale.
- Size: small (2 files).

#### 10-12 (#178) Module state set during render in the embed chat page

- Where: `client/src/embed/EmbedChatPage.jsx:62` (`markForeignEmbed`),
  `client/src/embed/embedAuth.js:68`.
- Today: whether the page is a foreign embed is decided by writing a module variable inside a
  render initialiser. Commit `3e358d2` removed only the duplicate comment.
- Clean fix: decide it once when the embed entry loads. That could change when the key provider
  first sees it; not checkable without an end-to-end run.
- Size: small (2 files).

#### 04-3 (#175) Icon rail and compact sidebar repeat the same CSS block

- Where: `client/src/app/SidebarRail.css:46` to `:78`, `SidebarCompact.css:49` to `:81`.
- Today: two states that look the same in the navigation are styled twice, each excluding the
  other.
- Clean fix: one "icons only" state with one block. It must look identical, which only the three
  screen sizes can prove.
- Size: medium (3 to 4 CSS files and `Sidebar.jsx`).

#### 14-3 (#177) The "visually hidden" recipe is copied into 12 rules

- Where: `client/src/profiles/FigureEditor.css:79` and eleven more rules (account card, chat
  drawer, sidebars, composer, embed call).
- Today: each component writes the same hiding recipe; the website imports none of the kit's CSS.
- Clean fix: one shared class. Only 5 of the 12 are unconditional; the others sit in media
  queries or descendant selectors, so markup on several screens would change and only the
  picture runs prove it.
- Size: small to medium (about 12 files).

#### 05-5 (#178) "Narrow window" is a number in three places

- Where: `client/src/calls/callPage.css:156`, `client/src/calls/callOpenGames.css:79`,
  `client/src/calls/useNarrowWindow.js:14`.
- Today: the breakpoint is typed in two style sheets and one script and must be kept equal by
  hand.
- Clean fix: one source for the number. CSS cannot read the script constant, so this needs a
  build plugin for a custom media query, and a 1000px yardstick is typed in about ten sheets.
- Size: medium (3 files plus a build plugin).

## Check

The rows above equal the "needs the owner's word" rows of the seven sheets: 60 rows in total.
Per pull request: #174 13, #175 7, #177 13, #178 21, #179 2, #180 4, #181 0.
Per group: 12, 4, 7 and 37 (18, 5, 2, 6 and 6 in group 4), total 60.
