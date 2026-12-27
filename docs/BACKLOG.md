# Backlog

An entry leaves part one when its branch is merged into `master`; closed entries are not kept
(see "Closed work").

## PART ONE — open

Grouped by what each entry waits for.

### For the next order

Found by the audit of 2026-12-23 and not fixed in it (each is a change of behaviour or a decision):

- **Watch the `composerNarrow` flake** (`client/e2e/composerNarrow.spec.js:115`, once on 2026-12-23): fix at its cause if it recurs in the nightly (decided 2026-12-23).
- **The nightly cross-browser suite (`browser.yml`, Firefox and WebKit) is red on some nights, one spec each time**: red on 2026-12-21 (not read), 2026-12-22 (Firefox, `profiles.spec.js`, on `02c1ab0`) and 2026-12-24 (WebKit, `callDelete.spec.js:34`, `page.goto('/calls')` interrupted by the page's own move to `/calls/2`, on `81eba27`); green on 2026-12-19, -20 and -23. The Chromium run in CI passes the same commits, so these look like waits that are too short in a slower browser, not faults of the site. Proposal: look at each spec's wait on a repeat (`--repeat-each 5` in the browser) and fix the wait at its cause; no retries. **Not now (decided 2026-12-24):** these waits, with the slow waits of `callDelete.spec.js` in CI, are fixed at their cause by the test-tool step (capture and compare, step 2 of the plan in `docs/DECISIONS.md`), not as single patches.
- **Three whole-app client tests can pass 45 s under load** — seen 2026-12-12, once in ten runs of
  the whole client suite (the slowest run, 805 s): `unlock.test.jsx` ("create one, replace it,
  remove it"), `accountSections.test.jsx` ("opens and closes, several at once") and
  `sessionEnded.test.jsx` ("drops the member"). In the other nine runs they took 12 to 38 s. Each
  renders the whole app on the account page; not yet measured step by step.
- **`devProxy.spec.js` failed once in a full verify** (2026-11-03): the guest's message never
  showed in General through the Vite dev proxy (20 s), and the spec passed alone. Not reproduced
  in several rounds of runs (alone, next to the full server suite, with Vite's dependency cache
  cleared, and with Vite's log shown); the per-address guest limits and a dependency reload of
  the open page were tested and ruled out. The code stays as it is; the attempts are in the git
  history of this file.

### Needs the owner's decision

- **Up next and Community: the kit's "and N more" line** (`data-sk-more-line`): not added for now (decided 2026-12-22); the owner may still decide otherwise.
- **Real sites to approve for the chat embed** — which game sites go on Admin → Embedding once
  the site is live (only exact `https://` origins).

### Waiting for a dependency's release

- **Kit finding: `useWholeItems` in a box filled from its bottom** (the low chat of a game's strip, `feat/kit-0.66.6-whole-items`, 2026-12-19): the kit sees only what runs past the box's bottom edge, so a column that ends at the bottom (`justify-content: flex-end`) shows its top message cut. The strip's list therefore flows from the top now, and its first message takes the free room above it (`ChatLow.css`), which keeps the messages on the composer while they all fit; when the kit has to hide some, the leftover room is below them, not above. The newest message is marked `data-sk-own` so the kit never hides it, as before (the kit has no "keep at least one"); **temporary** (decided 2026-12-22): remove the mark in `LowMessageList.jsx` when the kit has a proper setting. Both are for the kit: a box filled from its bottom, and a mark for the item that stays.

### Waiting for the games

- **The player figure through each game's proxy** — the site sends `X-Acting-User-Figure` with
  every member's authorize answer since 2026-12-07 (docs/AUTH.md, "Embedded games";
  docs/GAME-INTEGRATION.md, section 2). This repository writes no game's route file: each game's
  own installer must copy the header to the game and clear one a browser sends, like the other
  identity headers, and the game reads it with the kit's `parseFigure`. Waiting for Bingo, Mini
  Games, the race and Cases, each in its own repository.
- **Way back from a game to the website** — contract written 2026-11-17
  (docs/GAME-INTEGRATION.md, section 8; decided 2026-11-17): in website mode every screen of an
  embedded game shows a small "← Seasonal Entertainment" link at the top left to `/games`,
  same tab; not in standalone mode; a screen without room is reported to the owner. Bingo has
  it since its PR #51 (merged 2026-11-19); waiting for Mini Games and the race to build it, each
  in its own repository.
- **Cases' results on a member's profile** — the site's side is built (docs/GAME-INTEGRATION.md,
  section 7); waiting for Seasonal Cases to offer the member-summary route, then its local
  origin in `GAMES_LOCAL_ORIGINS` (see "Game results need each game's address" below).
- **Cases' installer and route file** — the site is prepared for `cases` (2026-11-21); Seasonal
  Cases has no installer yet that writes its route file into the routes folder
  (docs/DEPLOYMENT.md, "Embedded games"). Until then `CASES=yes` switches on only the site's
  part.

- **The call view in the games' slots** — the site's `/embed/call/<id>` is built
  (docs/GAME-INTEGRATION.md, section 9). Waiting for Bingo, Mini Games,
  the race and Cases to frame it in their slot and give the host the call-id field, each in its
  own repository.

- **The shared call in the games' slots** — the site's `/embed/call/shared` is built and merged
  (2026-11-27; docs/GAME-INTEGRATION.md, section 9, "The shared call"). Bingo has the slot and
  "Back to the call" on its master (seasonal-bingo-royale, read only:
  `apps/web/src/shell/DockedChat.tsx:13`, `apps/web/src/shell/sharedCall.test.tsx:87`). Still
  waiting for Mini Games, the race and Cases to build the slot and "Back to the call", and for
  each game to switch it on, each in its own repository. The slot shows only while the shared
  call is live (decided 2026-11-27).

- **The pin bar in a game's opened chat window** — the site's side is built (docs/CHAT.md,
  "Pinned messages"): the bar shows once the game's host sends the chat frame `view: 'open'`; a
  game that does not send it shows no bar. Waiting for the games to send it.

### Proposals not decided

- **Group roles from Telegram** — steps or rooms tied to Telegram groups are not built (Telegram
  login is not planned, decided 2026-11-02).
- **Race-game connection** — the website's part is done (PR #64, 2026-11-11: the slug `race`,
  its routes, room and installer question). Open: the race's own side, in its own repository;
  then, once it is live, `RACE=yes` on the server and the /games card "Seasonal Race" switched
  from "coming soon" to available.

### Planned

- **Nightly mutation testing** — planned (decided 2026-12-06; CLAUDE.md, own rule 2): a
  nightly workflow mutates the code and reports surviving mutants, so the tests outside the
  security areas are shown able to fail without a sabotage run per change. Not built yet.

### Known limits

- **`better-sqlite3-session-store` 0.1.0 is GPL-3.0-only** (licence check of 2026-12-23): compatible with AGPL-3.0-or-later (GPLv3 section 13), noted only.
- **`renovate.json` and Semgrep's `renovate-missing-minimum-release-age`**: a false positive; the three-day age is set for every package by the `*` rule (decided 2026-12-16).
- **Guests at 1024x600 scroll the icon menu** by about 75 px to reach the last two icons (Log in
  and Register take the room); accepted 2026-12-11.
- **No export of one's own data** — the privacy page offers a copy of one's data on request
  ("Your rights"); the site has no self-service export. When one is built, it includes the
  player figure's code (`member_profiles.figure`; noted 2026-12-07).
- **A changed figure reaches a game at the next sign-in** — the account-changes feed has no kind
  for the figure: the games act on the kinds they know only, and no rule says they skip an
  unknown one (docs/AUTH.md, "Embedded games"; noted 2026-12-07).
- **Game results need each game's address** — the site asks each embedded game for a member's
  results at the origin named in `GAMES_LOCAL_ORIGINS` (docs/GAME-INTEGRATION.md, section 7);
  the installer does not set it, and in production the site's container cannot reach
  `127.0.0.1` on the host. To be wired when the games implement the member-summary contract,
  each game's own installer registering where it is reachable for the site (decided
  2026-11-15).
- **Only the owner's own games are embedded** — if a game not run by the owner is ever embedded,
  revisit three proposals: keep the website's cookies from it (a separate origin), per-game
  capabilities beyond hosting, and a sync token per game. Not
  needed while the games are the owner's own on the same server (decided 2026-11-09).
- **A call recorded from its start blocks a second recording meanwhile** — while it waits for
  its first speaker, the egress keeps its Chrome and its 2.0-CPU share, so a recording started in
  a second call at the same time is declined ("did not start"). Accepted by the owner on
  2026-11-07; listed only (docs/CALLS.md, "Recording").
- **A restore does not revoke Discord tokens** — analysed by SE-AUDIT-2 (2026-11-04), kept: a
  restore deletes an account deleted after the backup again, its Discord link with it, and
  revokes nothing. The token in the backup is dead already: the deletion revoked that grant, and
  revoking ends the whole grant, older tokens included (docs/AUTH.md, "Discord: grants not
  kept"). Only a deletion whose one best-effort revocation failed (Discord unreachable) leaves a
  grant alive, restore or not. Revoking at the next start instead would mostly send a token
  Discord rotated out since the backup, and would end the grant of an account that has linked
  the same Discord user since; so the restore stays as it is.
- **A lost refresh token** — narrowed by SE-AUDIT-2 (2026-11-04): the new token used to be saved
  only after the member read, a second call to Discord; it is now saved the moment Discord gives
  it (`keepRefreshToken`, `server/src/discord/refresh.js`). Only a stop between Discord's answer
  and that one statement still loses it (the member then logs in with Discord again): the token
  exists only in that answer, and the old one is dead by then, so no ordering closes the gap
  (docs/AUTH.md, "Discord: steps and the daily read").
- **A backup `.tar` given to the restore on Windows** — seen in the trial restore of 2026-11-14:
  `openBackup` (`server/src/backup/archive.js`) hands `tar` the unpacking folder as an absolute
  path, and Git Bash's GNU tar 1.35 read `\14…` in that path (a scratchpad folder) as an escape,
  so the restore stopped with "is not a backup archive". Unpacking the `.tar` by hand and giving
  the restore the folder works (docs/BACKUPS.md, "A restore drill on the PC"). The server's
  restore runs in the Linux container and is not affected; listed only.

### Audit of 2026-12-25 (block plan)

The whole repository was read once (1198 files, 127804 lines, ledger and 317 findings) on the branch `audit/simpler-2026-12-25`, commit `45957b9`: `docs/audit/SIMPLER-2026-12-25.md` (the report), `docs/audit/LEDGER-2026-12-25.md` and `docs/audit/parts/`. The branch is not merged. Finding ids are those of the report.

- **Fixed by `fix/audit-1225-small`:** 21-1, 21-2, 21-11 (chat socket and retention job), 03-1, 14-1, 29-3 (local-path rule), 29-4 (`roleAtLeast`), 22-13 (`BCRYPT_COST` floor), 08-5 (direct file id), 20-12 (restore names), 20-6 (`mp4Duration`), 16-3 (`calls-cert.sh`), 19-9 and 19-14 (scripts).
- **Fixed by `night/web-copies`:** 08-7, 10-3, 14-6 (`api/loadCrypto.js`), 07-3, 07-4, 11-1, 11-4, 12-3, 12-4, 12-5, 09-5 (client part); server and shared: 19-2, 22-4, 24-4, 26-4 (`shared/time.js`, `shared/sizes.js`, `saveSession`, `SNOWFLAKE`), 22-5 (`cryptoFormat.js` sizes), 20-2, 20-4 (`images.removeAll`), 20-5 (`publicCallsOnly`), 21-7 (`readerMessages`), 23-2 (`sameIds`, `setPositions`), 23-3, 23-10 (`makePreviewLimit`); scripts, specs: 13-3 (`SEASON_IDS`, `NAME_OF`), 19-3 (`import.meta.main`), 19-7 (`scripts/run.mjs`), 19-11 (`provesPasswordAndFactor`), 19-12, 19-13, 02-1 (`adminApi`), 02-2 (`withDatabase`, `storeRecording`), 02-6 (`SERVER_URL`), 02-10 (`DESKTOP_VIEWPORT`). Left for the owner's word (only a deploy or browser run proves them): 15-7, 15-8, 15-17, 16-4, 16-7, 02-3, 02-8.
- **Fixed by `night/web-two-mechanisms`:** 06-3 (`isPassingFailure`), 06-6 and 12-2 (`pollGames`), 01-3 (CI loop over `deploy/test/*.test.sh`), 15-9 (health address in `EMBEDDED_GAMES`), 19-6 (`scripts/pictures/api.mjs`), 22-3 (`origins.normalise`), 22-9 (`ladderOrderSql`), 24-10 (variant table in `uploads/view.js`), 25-7 (one older-calls test). 21-10 only in part: `makeWindowLimit` moved to `http/rateLimit.js`, so the previews no longer import from `chat/`; folding it into express-rate-limit would change a sliding into a fixed window (needs the owner's word). Needs the owner's word: 15-1, 15-16, 16-1, 21-9.
- **Fixed by `night/web-security`:** 01-7 (`SECURITY.md` without CVE list), 08-4 (`useChatRooms` drops a stale answer), 09-7 (second microphone start), 10-11 (embed hand-over checked), 11-7 (accepted risk recorded, `docs/BOTS.md`), 11-8 (limit stated in `deviceKey.js`), 15-10 (recording names on the PC scripts), 15-14 (trust model in `docs/DEPLOYMENT.md`), 16-6 (trade-off in the watchdog header), 16-9 and 17-10 (comment and port table say what the bind is), 19-10 (bootstrap answers before hashing), 20-7 (`private` for a team member's share page), 20-10 (admin user changes write their audit entry in the transaction of the change), 21-12 (spotlight bodies checked with `validBody`, audited only when it took effect), 22-14 (a game's member summary is read with a byte cap), 25-8 (team-only test asserts the 404 where the asker reaches the lookup), 26-6 (secrets test asserts the Authorization header), 26-7 and 27-7 (no-push assertions use a witness event, not a sleep; the two preview sleeps in `chatPreviews.test.js` stay: no witness exists there), 28-5 (price bot: admin without 2FA tested; the two bot authorize tests share `helpers/botAdmin.js`), 24-6 (every route with an id parameter is walked from the route table, `helpers/routeTable.js`, and must refuse each unauthorised caller before any lookup; a new router mount fails the test until it is listed). Left, needs the owner's word: 20-13 (snapping the bot window to the minute moves the window's edges), 21-4 (a reminder of a team-only call would stop for a member who is no longer team), 22-12 (a guest token would expire), 23-8 (an allow-list would refuse SVGs with styles), 24-3 (one helper would hide the three tests CodeQL needs; only CI can show). Also left, needs the owner's word: 01-5 (exact pins change how Renovate updates them), 08-10 (a logout would forget "Verified"), 09-2 (new "Checking..." text), 14-11, 15-5, 15-6, 15-15 (installer and compose behaviour on the server, not runnable here), 15-13 (the 7880 bind, step 7).
- **Fixed by `night/web-docs` (comments and headers in source, test and config files):** 01-4, 02-4, 03-6, 04-5, 05-6 (the callControls and callPage headers are true; the recording-mark rule stays in `callPage.css` until 05-4), 06-7, 08-3, 09-6 (the presence test stays in `privacySettings.test.jsx`), 12-6, 14-10, 15-12, 16-5, 20-11 (the `app.js` header now states the order that matters), 21-16 (headers, `guestIdentity.js`, the `chat/routes.js` comment and the unused `reviewedAt` column of `findDirectReport`), 22-1, 23-4, 24-11, 25-4, 26-8 (headers, `afterEach` guards, the `fitUsername` asserts in `discordUsername.test.js`; `fetchBinary` has no second copy to merge), 28-6, 29-7. Left: 01-6 and 23-9 (the owner's word), 02-5 (until the kit rebuild is adopted).
- **Fixed by `night/web-docs` (the docs themselves):** 16-8, 17-1, 17-2 (with 22-1), 17-3, 17-4, 17-5, 17-6, 17-8 (history cut where git or `DECISIONS.md` keeps the fact; dated owner decisions stay, by CLAUDE.md rule 10), 17-9, 18-1, 18-2, 18-3, 18-4, 18-6 (the drifted pins, and the home layout's measurements and diary cut to rules; its dated decisions stay as decisions), 18-7. Left for the owner's word: 18-5 (splitting `DEPLOYMENT.md` moves every link into it; only its duplicated CI paragraph was folded) and 19-1 (removing the two dark mockup files).
- **Fixed by `night/web-other`:** 05-4 (partly: `.audience-chip`, `.call-page__join`, the danger colours; the two `.call-notice` rule sets stay), 06-4 (the two `ChatComposer.css` blocks merged; a test keeps the hook's limit and the two call stylesheets in step), 27-3. Left, needs the owner's word: 05-4 `.call-notice` (`calls.css` is in the main bundle, `callControls.css` only in the call page's chunk, so the reminder banner's gap is `space-1 space-2` until the call page has loaded and `space-1` after; own class names must pick one, which changes the banner), 05-4 `[data-tooltip]` (the embedded call's full-screen button has no tooltip today because the embed does not import `callControls.css`; a shared rule would add one), 06-4 other `599.98px`/`999.98px` copies (the kit offers no custom media or token and the client has no PostCSS step; one named source needs a build dependency).
- **Looked at and not done by that branch:** 24-1 (web push through the kit's `guardedFetch`: it sends a request body only when it is a string, and web-push's encrypted body is a Buffer, so every delivery hung until its timeout in `push.test.js`; for the kit: accept a binary body) and 21-3 (`ensureGuest`: a guest whose name was released would get a new name, which they would see); and, from the server and shared side, 22-2 (the trailing-slash card path may exist in old rows), 22-6 and 23-1 (the long Buffer guard is there for CodeQL, as in 24-3).
- **Security, first group:** 21-3.
- **Security: other findings (low or record-only unless noted):** 01-1, 01-2, 01-5, 01-7, 08-4, 08-10, 09-2, 09-7, 10-11, 11-7, 11-8, 14-11, 15-5, 15-6, 15-10, 15-13, 15-14, 15-15, 16-6, 16-9, 17-10, 17-11, 19-10, 20-7, 20-10, 20-13, 21-4, 21-12, 22-12, 22-14, 23-8, 24-1, 24-2, 24-3, 24-6, 24-9, 25-8, 26-6, 26-7, 27-7, 28-5.
- **Two mechanisms for one job:** 01-3, 03-2, 03-3, 05-3, 06-11, 08-1, 09-1, 09-3, 15-1, 15-16, 19-6, 21-10, 24-10, 25-7, 04-2, 04-3, 14-5, 15-9, 16-1, 21-9, 22-3, 22-9.
- **Copies of code or constants that exist elsewhere in this repo:** 20-1, 19-2, 22-4, 24-4, 26-4, 23-1, 23-2, 04-1, 06-5, 14-3, 13-3, 15-7, 19-3, 19-7, 20-2, 20-4, 20-5, 21-7, 22-5, 22-2, 22-6, 23-10, 23-3, 08-2, 07-2, 02-1, 02-2, 02-3, 02-6, 02-8, 02-10, 11-5, 19-11, 19-13, 19-12, 15-8, 15-17, 16-7, 16-4.
- **Tests: duplicated setup, tests that cannot fail, fixed sleeps:** 13-1, 14-7, 04-8, 29-1, 28-1, 28-2, 28-3, 28-4, 28-7, 28-8, 28-9, 28-10, 28-11, 28-12, 28-13, 29-2, 29-8, 10-10, 11-6, 08-12, 13-8, 01-9, 01-10, 01-11, 01-12, 02-7, 02-9, 02-11, 02-12, 03-10, 14-4.
- **Fixed by `night/web-tests` (server tests):** 25-3, 27-1, 26-1, 26-2, 26-3, 26-5, 24-7, 24-8, 25-1, 25-2, 25-5, 25-6, 27-2, 27-4, 27-5, 27-6, 27-8, 27-9, 27-10, 28-1, 28-2, 28-3, 28-4, 28-7, 28-9, 28-10, 28-11, 28-12, 28-13, 29-2, 10-10, 11-6. 28-8: only the helper rename is done; moving the picture-script tests out of the server workspace changes the test config and the CI paths, which needs the owner's word.
- **Fixed by `night/web-tests` (client unit tests and browser specs):** 13-1, 13-8, 14-7, 04-8, 08-12, 01-9, 01-10, 01-11, 01-12, 02-7, 02-9, 02-11, 02-12, 03-10, as far as lint, a read of the code and the client unit tests can show it (no browser run overnight, so the browser specs 01-11, 01-12, 02-7, 02-9 are unproven in a browser): the app render is one `renderApp(path, { where, beside })` in `test/renderApp.jsx` (not async), `installFakeSocket()` (test/fakeSocket.js) replaces the FakeSocket reset-and-stub pair in 59 test files, `test/chatFixtures.js` (rooms, roomsAnswer, messagesAnswer, roomMessage) and `test/openDirect.jsx` (directPage, showPanel, openDirect) replace the copied chat fixtures and direct-panel set-up, mockApi answers `GET /games` with no games unless a test says otherwise, the two "Manage ..." page tests are one file (`manageBotPages.test.jsx`), the browser specs share `adminApi` (adminState.js), `startCall` (callPage.js), `SERVER_URL` (ports.js), `wcagFindings` (axe.js), `WEBM_MAGIC` (fakeMedia.js), `apiStubs.js` (the stub shapes of the layout, speed and prices specs) and `PHONES` (layoutShared.js); chat.spec.js signs its member in by the API after `addMember`, and botAdminTheme.spec.js reads the text colours from the served stylesheet. Not changed on purpose: the font count 5 in botAdminTheme.spec.js (the CSS has a sixth `@font-face` inside a comment).
- **Fixed by `night/web-dead-code` (client part):** 04-4, 04-6, 04-9, 06-1, 06-2, 06-9, 08-9 (close code in `shared/chatRules.js`, `reloadSoon`; the two 48 px edges stay with 08-1), 08-11 (a, c), 09-4 (every 44 px declaration is `var(--hit-target)`; `hitTarget.test.js` fails on a new literal), 09-8 (not the wrapper div, `forgetVoiceDrafts`, the host listeners), 10-5 (the line only), 10-6 (the ternary only), 10-7 (empty view only), 10-8 (breakpoint comment), 13-4 (`nearestIndex` by binary search, tested against the linear scan), 13-6 (the rule words), 07-8 (fallbacks and 44 px in the chat sheets; the badge margin stays), 03-4 (`swapped`; the arrow buttons stay), 03-9 (audit page size, name limits, sticker/GIF/icon limits and the Discord id pattern in `shared/adminLimits.js`; the page sentences read them), 05-7 (`useChatCollapsed.js`, `noticeKey.js`), 07-5 (`messageFile`, `remember`; nothing is left, no `directSend.js` needed), 07-9 (the history comments and wraps; the 1.2em fallback test stays by the decision of 2026-12-08), 08-8 (`messageList.js`, `useDirectEvents.js`), 10-2 (the comment only), 10-4 (the timer, `useLatest.js`), 06-10 (`useRecordingConsent.js`: consent and the recording notice), 11-3, 13-9, 14-2 (one `.chat-page` block; the move into own sheets stays). **Server part:** 20-3 (`stopCallRecording` in `recordingStart.js`, `recordingSteps` in `middleware.js`, `shown.js`, `isTeam` by its own name), 20-8, 21-5 (`recordingView`), 21-6 (`perManager` in `callSteps`; no `canManage` alias), 21-15 (`USERNAME_MAX`, the retention round constant, one `isoNow` in `db/isoNow.js`, `MAX_FRAME_BYTES`; the id checks, `clientIp` and the repeated review audit stay), 21-8 (`createImages` in `media/images.js`; bot, Discord and profile code stay behind `mountChat`, the chat boundary), 22-16 (`stepsIn`; the per-candidate queries stay), 22-7, 22-8, 22-10 (`readMember` reused; plain `back()` address), 22-11 (`setRule` only), 22-17 (typed options), 23-7 (one `publicItem`, `mayVote` once; the public field list and the N+1 stay), 23-11 (variant tested first; its `deleteFiles` is gone again: `images.removeAll` of `night/web-copies` replaced it), 24-5 (`dropStaleKeySubscriptions`; the test fields wait for 24-1), 29-5, 29-6. **Deploy and scripts part:** 01-8 (URL prefix checked first), 19-4 (`portsFor`, `NOT_FREE` from `client/e2e/ports.js`, no `'other'` kind), 19-5 (`pictures/env.mjs` first, static imports), 19-8 (the `dependency-cruiser` entry; the three undeclared packages stay), 15-11 (`MIN_FREE_MB`, `cmd` as an array, one cleanup on Ctrl-C; the spellings in the dry-run text stay), 16-2 (the stray comment only; the split of `scenario()` and 15-2, 15-3, 15-4, 01-13 wait for the owner's word).
- **Dead code, magic numbers, patches on patches:** 04-10, 06-10, 10-9, 10-12, 13-5, 13-7, 15-4, 15-11, 19-4, 19-5, 20-8, 21-15, 22-7, 22-8, 22-10, 22-11, 22-15, 22-16, 22-17, 23-5, 23-6, 23-7, 15-3, 15-2, 01-13, 01-8, 10-13, 10-2, 10-4, 11-3, 11-9, 12-7, 12-8, 14-2, 14-8, 14-9, 16-2, 19-8, 21-5, 21-6, 21-8, 21-13, 21-14, 23-11, 05-5, 05-7, 05-8, 08-6, 08-8, 03-4, 03-5, 03-7, 03-8, 03-9, 07-1, 07-5, 29-5, 29-6, 13-9, 24-5, 20-3, 20-9, 07-9.
- **Comments, headers and docs that no longer match the code:** 01-4, 01-6, 03-6, 04-5, 05-6, 06-7, 08-3, 09-6, 12-6, 15-12, 16-5, 16-8, 17-1, 17-2, 17-3, 17-4, 17-5, 17-6, 17-8, 17-9, 18-1, 18-2, 18-3, 18-4, 18-5, 18-6, 18-7, 19-1, 20-11, 21-16, 22-1, 23-4, 23-9, 24-11, 25-4, 26-8, 28-6, 29-7, 14-10, 02-4, 02-5, 06-8.
- **Other:** 04-7, 05-1, 05-2, 05-4, 06-4, 07-6, 07-7, 07-10, 10-1, 11-2, 12-1, 13-2, 17-7, 27-3.
- **For the kit (23):** 01-1, 03-1, 04-1, 05-1, 06-5, 06-8, 07-6, 07-7, 08-1, 10-1, 10-9, 11-2, 12-1, 12-8, 13-2, 14-1, 14-4, 14-8, 17-7, 20-1, 24-1, 24-2, 29-8 (03-1 and 14-1 are fixed on the website's side by the branch above; the kit still does not export `isLocalPath`).
- **Parts a kit block should replace (6):** 04-7, 05-1, 05-2, 07-10, 10-1, 14-5. The table is in the report.
- **`.claude/settings.json` and `command-guard.mjs` (01-1, 01-2 and the findings around them)** are collected by the kit planner for one owner decision across all repositories; not changed here.
- **24-2 (TOTP and recovery codes written again on the website) and the other 2FA items (29-1, 24-9, 17-7)** belong to the shared account module, not to a change on its own here.

### Owner decisions of 2026-12-27 (`feat/owner-decisions-2026-12-27`)

One commit per id; the decisions are in `docs/DECISIONS.md`.

- **22-15:** the `DROP TABLE IF EXISTS events` at every start and its test are gone (one live installation, started long since).
- **21-9:** the chat tables' `ADDED_COLUMNS` list and the `direct_reads` drop, and the calls columns added before November (spotlight, room-missing, event link, `seconds`), are gone; the columns of November on stay in `migrateCalls`, the race room's slug rename (2026-11-11) in `migrateChat`.
- **23-6:** `migratePolls` is gone: the polls arrived on `master` with all their columns (2026-11-11); the two indexes sit in `POLLS_SCHEMA` and `chat_messages.poll_id` in the chat's own table definition.
- **20-9:** the column list of `migrateAccounts` (all of October) is gone with its two old-database tests; the rebuild of 2026-11-02 and the host-flag split of 2026-11-09 stay. The five member switches are one table in `userStore.js` (`SWITCH_COLUMNS`): the select, `toUser`, `setSwitches` and `publicUser` read it.
- **22-2:** a game card's path and its slug are two functions in `shared/gameRules.js` (`gameCardPath`, `gameSlugOfPath`, next to `GAME_PATH_PATTERN`), used by `testers.js` and `openRounds.js`; the trailing-slash spelling is gone (the admin form never accepted it).
- **01-13:** `GAMES_BINGO_EMBEDDED` is no longer read (`config.js`, `readEmbeddedGames(list)`), no longer removed by the installer (`games_site_env`) and gone from `.env.example` and the docs; a settings file that still has it is ignored.
- **15-4:** the installer no longer renames the nginx files of before 2026-11-01 (`nginx_migrate_names`, the old names in `nginx_own_paths`, `NGINX_OWN_FILE_RE`, `nginx_place`) and no longer drops a recorded ufw rule that another rule covers (`ufw_redundant`, `ufw_drop_redundant`, the `other` argument of `ufw_covers`); the two scenarios and their checks in `deploy/test/run.sh` and `checks.sh` went with them. What is dated 2026-11-01 or later (folder modes of 2026-11-04 and 2026-11-06, the `--update` backup note) stays; `GAMES_BINGO_EMBEDDED` went with 01-13.
- **09-2:** the three two-factor buttons (set up, turn on, turn off) are `BusyButton`s: "Checking…" and disabled while the key is made and the request runs (`twoFactorBusy.test.jsx`; broken once, red, restored).
- **21-4:** `dueNotices` joins the member's role and leaves a team-only call's notice out unless the member is organiser or admin when it falls due (same rule as the call push, `subscriptionsToSend`); test broken once, red, restored.
- **22-12:** a guest token carries the time it was made and is refused after 30 days (`GUEST_LIFETIME_DAYS` in `shared/chatRules.js`, also the chat's guest-name release); every guest message or report answers with a fresh token (`ensureGuest`), so 30 days of non-use end it. Tokens of the old form count as no token once (a new guest name). Test broken once, red, restored.
- **20-13:** the bot events window is widened to whole minutes (start down, end up) before it becomes the cache key, so requests with different milliseconds share one cached read; no event at an edge drops out (`server/src/bots/routes.js`, test in `botData.test.js`).
- **21-13:** stage invite, removal and leaving ask the call service first and write `on_stage` after it answered (a failing service leaves both as they were); an invitation takes its place in the capacity count the moment the check passes (`inviting` in `stageRoutes.js`), so two at once cannot both fill the last place. Tests in `callStage.test.js`.
- **21-14:** creating a call shares it (and audits create and share) inside the creation's transaction, so a failing share leaves no call, chat room or audit entry; starting marks the call live first, then opens the room, and `undoLive` (`store.js`) takes the mark back when the room cannot be opened, so of two starts at once one opens a room. Tests in `calls.test.js`, `callShared.test.js`.
- **07-1:** the server closes a refused chat connection with the limit that applies as the close reason (`socket.js`); `connection.js` keeps `{ limit }` and `ConnectionLimitNotice.jsx` names it, so a changed setting changes the message. Tests: `connectionLimit.test.jsx`, `settingsChat.test.js` (reason `1` and `2`).
- **14-11:** the recording's Redis needs a password: the installer makes `REDIS_PASSWORD` once (kept by later runs) in `deploy/calls/.env`; Redis starts with `--requirepass` read from its environment, LiveKit (`REDIS_PASSWORD`) and egress (`redis.password`) give it. Proof: `server-hardening.test.sh` (made once, kept, absent without recording, no command-line spelling), CI's compose check with the add-on file and its deploy job (the recording containers start). LiveKit reading `REDIS_PASSWORD` is LiveKit's own flag; only the deploy job's recording run shows it on a real server.
- **15-13:** LiveKit's port 7880 never listens on every address: `--bind 127.0.0.1` always, plus `LIVEKIT_BIND_EXTRA` (`--bind <Docker bridge gateway>`, from `docker network inspect bridge`) in Caddy mode only, where the site's Caddy container comes in through host-gateway; the old `LIVEKIT_BIND` setting and its latent BACKLOG note are gone (the installer removes the line from `deploy/calls/.env`). Proof: `server-hardening.test.sh` (both modes, old line removed, no bridge address stops, no `0.0.0.0` in the call files), CI's compose check and deploy job (Caddy mode reaches LiveKit through the proxy). LiveKit accepting `--bind` twice is its documented flag; only the deploy job's Caddy run shows it end to end.
- **15-2:** `--outage-mail` is finished like the other "ask again" options (the code shows that design: usage, parse and `ask_outage_mail` were there): guarded in `install.sh` (an install, a re-run or `--update`; not with `--yes`), named in `--update`'s list, and `reexec_installer` passes it on, so `--update --outage-mail` asks. Test: `outage.test.sh`.
- **15-15:** one check, `require_plain_env_value` (`common.sh`), refuses a secret that an env file would change (a `$`, a quote, backquote or backslash, a line break, ` #`) with a message that never shows it, before anything is changed: the Discord client secret (`discord_check`) and the CoinGecko key (`validate_answers`). The outage mail password is not checked: its file is read by the watchdog's own reader, not by compose. Production already refused LiveKit's development key and secret (`server/src/calls/config.js`). Test: `discord.test.sh`.
- **15-8:** `password_problem` (twelve lines mirroring the site's password rule) is deleted; `install_admin` asks everything, runs `scripts/bootstrap-admin.mjs`, which checks with the site's own `validatePassword` and ends with exit code 2 and the rule's message, and asks again on that code (so the rule lives in one place). Test: `bootstrapAdminScript.test.js` (exit code 2, message); the installer loop is read by CI's deploy job (first admin created).
- **15-16:** one mechanism instead of two: the installer writes `zz-seasonal-catch-all.conf` (port 80, IPv4 and IPv6, `return 444`; `nginx_catch_all_conf`, `nginx_install_catch_all` in `nginx-default.sh`) and takes the distribution's welcome-page link out of `sites-enabled` with it (put back if a check fails); port 443 stays with the installer's reject servers, which exist exactly where no other site listens there, so `deploy/nginx/catch-all.conf` (443 lines that would clash with them) is deleted and no manual step remains. Another site's `default_server` on port 80 (the owner's own catch-all) stays and nothing is added. Proof: `server-hardening.test.sh` (the generated server, the welcome page not counted, another default found) and CI's deploy job (nginx scenario: port 80 answers before the install, closes after it and after `--update`; 443 keeps the other site's answer; the files are checked). Not run on a server.
- **23-8:** the SVG icon check is an allow-list (`SVG_ELEMENTS` in `media/icons.js`: shapes, groups, gradients, clip paths, masks, title, description), replacing the block-list of bad patterns; an element outside it is refused with its name (`<style> is not allowed`), and links (`href`), event attributes, DOCTYPE or entities, processing instructions and `url()` outside the icon stay refused. SVGs with `<style>`, `<use>`, `<image>`, `<a>`, text or filters that the old list accepted are now refused. The 64 x 64 WebP drawing is unchanged. Test: `discordAdmin.test.js` (sabotaged once with `script` in the list: red, restored).
- **08-6:** an open direct conversation no longer fetches and decrypts its newest 100 messages on every "presence" event: `useDirectEvents` reloads on direct messages only; `usePresenceEvents` is the other half, and the conversation takes the partner's online mark from the new `GET /api/chat/direct/:id/online` (member only, the same `hub.onlineUserIds()`, so "Show when I'm online" holds: `presence.test.js`), the list keeps reloading on presence (names only). Tests: `directPanel.test.jsx`, `presence.test.js`.
- **10-12** — fixed: whether another site frames the page is decided once when the client loads (`client/src/embed/embedParent.js`, `FOREIGN_EMBED`); `markForeignEmbed` and the module variable set during render are gone. Tests load the client afresh with the parent set (`http.test.js`, `embedForeignDirect.test.jsx`); with the constant forced false the foreign-embed tests go red.
- **08-10 (D1):** the verified marks of direct conversations are one sealed blob per member on the server (`user_safety_marks`; `GET`/`PUT /api/keys/safety-marks`, `server/src/keys/safetyMarks.js`; `sealSafetyMarks`/`openSafetyMarks` in `shared/crypto.js`; `chat/safetyMarks.js`); `safetyStore.js` keeps only the per-device "seen key". Old per-device marks (`se.dm.verified.*`) are no longer read; they stay in a browser's storage until it is cleared, and members compare once more. Privacy page and `docs/CHAT.md` updated. Sabotage: the read of the blob without the member's id turned the "another member" test red.
- **23-9 (D2):** the privacy page names the two numbers an admin can change through placeholders the server fills in when it serves the page (`server/src/info/placeholders.js`): `{{chat.retentionDays}}` (four places: chat messages, pinned messages once unpinned, private messages, chat files) and `{{accounts.sessionIdleDays}}` (the login session). The fixed numbers stay: 90 days of a reviewed report's copies (`REVIEWED_COPY_DAYS`), 30 days of a guest name and of the deletion note, 14 days of the server's backups, the owner's 30 backups, the cap of 10 push devices. The seed hash list gained the earlier text.
- **14-2:** `.chat-page` and its parts moved to `pages/ChatPage.css`, `.not-advice` to `components/NotAdvice.css` (also imported by `FairPriceTable.jsx`, which writes its own wording), `.unread-dots` to `app/UnreadDots.css`; `base.css` keeps only what several screens share (markdown, two-lines, scroll-hint). No rule changed.
- **04-3:** the items of an icons-only sidebar (nav items, hidden labels, LIVE badge, unread dots) are one block, `app/SidebarIcons.css`, keyed by `data-icons`, which `Sidebar.jsx` sets from `useIconsOnly.js` (the rail collapsed from 760px; the compact window from 760px to 75rem); the two copies in `SidebarRail.css` and `SidebarCompact.css` are gone. The hook uses the new `useMediaQuery.js`, which `useNarrowWindow.js` now uses too instead of its own subscription. `sidebarIcons.test.jsx` keeps the hook's two queries and the two sheets' media queries in step.
- **14-3:** the recipe for "out of sight, still read out" is one class, `.visually-hidden` in `base.css`, now used by the five elements that are always hidden (the account card's and the sidebar item's notes, the chat launcher's name, the embedded call's column text, the figure picker's radio and name); their five copies are gone. Seven copies stay, each inside a condition only CSS knows (a chat variant, a window width, the icons-only sidebar): `ChatComposer.css` (three), `ChatLow.css`, `EmbedCall.css` (the mark words under 320 px), `SidebarCompact.css` (account text) and `SidebarIcons.css` (labels). CSS cannot reuse a block of declarations under a condition without a build step.
- **12-7:** `App.jsx` renders `BotAdminFrame` for both bot pages with the bot from `pages/botAdminBots.js`; the two one-line wrapper pages (`ManageEventsPage.jsx`, `ManagePriceBotPage.jsx`) are gone. `manageBotPages.test.jsx` already tested the pages through their routes and stays.
- **07-2:** `chat/messageSummary.js` is the one line for a message without text, used by the pin bar and the low list; a pinned voice message now reads "[voice message]" like the low list, not "File: name".
- **21-10:** no longer true as a second mechanism: `chat/senderLimit.js` is only the member/guest pair of `makeWindowLimit` (`http/rateLimit.js`), like `makePreviewLimit`; every other limit is `makeLimiter`. Limits and windows are unchanged. What was loose: the option comments of `makeLimiter` sat above `makeWindowLimit`; they now stand above `makeLimiter`.
- **24-3:** `http/fileBody.js` `isFileBody` is the one test for "only a Buffer is a file", used by the seven guards (`uploads/process.js` ×2, `uploads/routes.js`, `media/imageCheck.js`, `media/icons.js`, `media/adminRoutes.js`, `directFiles/routes.js` ×2); the long inline form and its CodeQL comment are gone. If the PR's CodeQL run reports type confusion again, the guards go back inline (CodeQL knows `typeof` and `Array.isArray` only in the function that uses the value). The two plain `Buffer.isBuffer` ternaries (`profiles/routes.js`, `calls/recordingPreviewRoutes.js`) were never flagged and stay.
- **03-8:** `components/FormField.jsx` has `Select` (options as `{ value, label }`, `onChange` gets the value) and `SelectField` (label, hint, laid out as `FormField`); `AdminChatPage` (access levels), `GameForm`, `SiteRules`, `SettingForm` (choice) and `RoomStepRule` use them. `SiteRules` and `GameForm` now have the label wrapped around the select like every other field. The other selects (`UserRow`, `EventSelect`, `ChannelPicker`, `HomePollCard`, `Converter`, `AdminChatMediaPage`) were not in the row and stay.
- **03-5:** the rows that hold a draft (rooms, packs, pack items, settings) are keyed by `admin/savedKey.js` `savedKey(row)`, the row as stored. Before, the rooms and packs were keyed by `version`, which rebuilt every row after any save and dropped the drafts typed in the others. The new-room row is rebuilt when the room count changes. `useRunAndReload.js` says so; `adminChatMedia.test.jsx` has the case.
- **16-1:** the watchdog no longer has its own list of game labels (`game_label` is gone). `outage.sh` writes `WATCH_GAMES` as `<Name>=<address>`, comma-separated, from the same `EMBEDDED_GAMES` line the installer's questions use, so the mail names "Seasonal Bingo Royale" and a new game needs no watchdog line (`ADDING-A-GAME.md` says so). `outage.test.sh` passes here; `watchdog.test.sh` needs Python for its mail stub and runs in CI only (here the same 14 cases fail with and without this change; the game parsing was run on its own). The Caddyfile feed paths were not part of the label and stay.
- **18-5:** `docs/DEPLOYMENT.md` (1507 lines) is split by who reads it: `DEPLOYMENT.md` (761) stays the owner's guide to installing and running; `BACKUPS.md` (340: the nightly backups, the PC copy, restoring), `BOT-ADMIN-SETUP.md` (150: the two bots' admin pages) and `DEPLOYMENT-REFERENCE.md` (278: testing the installer, the nightly checks, the manual steps, the files) are new, and `DEPLOYMENT.md` opens with a table that names them. Every reference in code comments, installer messages, tests and docs that quoted a moved section now names its file (one script, then by hand for the wrapped ones); the references in `docs/archive` and `docs/audit` are history and are left. Section text is unchanged.
- **19-1:** the two dark design copies (`StyleBlocks2Dark.dc.html`, `StyleSubpagesDark.dc.html`) are deleted; the light files carry the same mode switch (`dark` value and button), and the README says so.
- **Left, with the reason (decided 2026-12-27):**
  - **05-5 and 06-4:** the narrow-window numbers (999.98 px in `callPage.css`, `callOpenGames.css` and `useNarrowWindow.js`; 599.98 and 999.98 in about ten more sheets) stay typed where they are. One source for a media query needs a build step (`postcss-custom-media` or a plugin): CSS cannot read the script's constant and the client has no PostCSS step. A build dependency for one width costs more than it saves; `narrowWindowCss.test.js` keeps the hook and the two call sheets equal.
  - **10-2:** nothing left to change. The row feared that the key provider reads the foreign-embed value before the embed page sets it, so a foreign embed could save the key to storage. Since 10-12 the value is decided once when the client loads (`embedParent.js`) and nothing sets it later; passing it to the provider as a prop would change nothing.
  - **03-4:** one `MoveButtons` component would need the class, label, title, aria-label and glyph or text of every page as props, so it saves nothing; making the pages look alike is a visible change nobody asked for. The swap itself is already one function (`reorder.js`).
  - **21-8:** the chat mount is the only place that reaches `media/images.js` on purpose: the bot, Discord and profile code importing it would cross the chat boundary that `chatBoundary.test.js` pins.
  - **23-7:** `media/routes.js` lists the public fields of an item on purpose, as the allow-list of what leaves the server; using `publicItem` there would give up the second list. The one query per poll in `seenPolls` is the finding's own "note only"; batching would be a new query pattern.
  - **22-16:** the viewers are built per candidate in the member search and the mentions; computing them per list changes the query pattern of both and gains nothing a member can see.
  - **21-15:** the id checks (`/^\d+$/` against `Number()`), the repeated "reviewed" audit line and `clientIp` stay: one id check would answer odd URLs differently, one audit helper would stop a repeated click adding its audit line, and `clientIp` follows the proxy library's rule only after a security test of the proxy trust.
  - **22-11:** `normaliseOrigin` keeps both checks: `https://a.org/?` passes the URL check only and `https://a.org?x` the regex only, so dropping either changes which strings an admin may enter as a site origin.
- **Noticed, left:** `addMissingColumns` still carries the November-and-later steps of the games, profiles, push, two-factor and upload tables; their cut-off is the same rule (steps of November on stay until the live database has passed them).

## Closed work

Closed entries are not kept here (decided 2026-12-22). They are in the git history of this file: `git log -p -- docs/BACKLOG.md`.
