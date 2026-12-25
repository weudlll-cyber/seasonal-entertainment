Slice 28: 30 files, 4385 lines read, 13 findings.

### 28-1 A recorded-call helper and a built-client temp folder copied across tests [small]
- Where: server/test/recordingArchive.test.js:28-37, server/test/recordingPreview.test.js:42-51, server/test/recordingShare.test.js:45-54 (the same `recorded(olga, ...)`: live call, recording start, stop, read the row, write an mp4 file); client folder: recordingPreview.test.js:33-40, recordingShare.test.js:39-43, server/test/securityHeaders.test.js:21-25 (also embedOrigins.test.js and gameRooms.test.js use the same `se-client-` folder).
- Today: three private copies of `recorded` (they differ only in default title and seconds), and four to five copies of "temp dir with one index.html".
- Simpler: one `recordedCall(t, dir, olga, title, seconds)` in helpers/calls.js (next to `mp4Lasting`, `recordingApp`) and an option `recordingApp({ indexHtml })` / `makeTestApp` helper that creates and removes the client folder.
- Owner sees a difference? No.
- Size: small.

### 28-2 "Old database brought up to date" tests each rebuild the temp-file dance [small]
- Where: server/test/polls.test.js:402-426, server/test/presence.test.js:97-116, server/test/push.test.js:325-345, server/test/recoveryCodes.test.js:94-112 (and six more files by grep: gameHosts, accountsRebuild, droppedTables, loginKeySplit, callSpotlightResilience, chatRooms).
- Today: every test does mkdtempSync + path.join(dir, 'old.db') + try/finally rmSync, with slightly different cleanup (presence.test.js:114 removes before its `expect`, the others use finally).
- Simpler: a helper `withOldDatabase(setupSql, (db) => ...)` in server/test/helpers that owns the folder, opens the file with `better-sqlite3`, reopens with `openDatabase` and always cleans up.
- Owner sees a difference? No.
- Size: small (helper) to medium (touching ten files).

### 28-3 Poll test constants and the app wrapper exist twice [small]
- Where: server/test/pollLoad.test.js:41-52 (`HOUR`, `POLL`, a copy of `CHOICE` with 2 options) against server/test/helpers/polls.js:14-26 (`HOUR`, `CHOICE`); server/test/polls.test.js:52-57 and server/test/pollsAnonymous.test.js:29-35 (the same `setup()` wrapper that assigns `t` from `setupApp()`).
- Today: pollLoad.test.js defines its own valid poll and hour; two files wrap the helper's `setup` with the same three lines only to hand `t` to their `afterEach`.
- Simpler: pollLoad uses `{ ...CHOICE, options: [...] }` and `HOUR` from the helper; the helper's `setup` could register the cleanup itself (`afterEach` inside the helper, or return `t` and `close`), removing the wrapper.
- Owner sees a difference? No.
- Size: small.

### 28-4 The summary test keeps the old implementation as an oracle with a history comment, and counts SQL by substring [small]
- Where: server/test/pollLoad.test.js:116-127 ("Today's summary before this change: every poll ever made read and shown, then filtered"), 171-178 (monkey-patches `db.prepare` and counts statements containing `WHERE p.id = ?`).
- Today: the comment describes a change that is long done ("today" is no longer true); the oracle re-implements the summary with the store's functions, so it tests equivalence with a former design; the lookup count depends on the exact SQL text of findPoll.
- Simpler: say what the oracle is ("the straightforward reading of every poll") and drop "today/this change"; count lookups through a spy on `findPoll` (or assert on a counter exposed by lists.js) so a harmless SQL rewrite does not break it.
- Owner sees a difference? No.
- Size: small.

### 28-5 The price bot test's header claims a case it does not test (security) [small] [security]
- Where: server/test/priceBotAdminAuthorize.test.js:8-9 ("403 for a member, an organiser and an admin without 2FA"); the tests at 40-99 only use `makeStaff` (always 2FA, helpers/testApp.js:114-121). The "admin without 2FA" case is tested only for the other bot (botAdminAuthorize.test.js:82, an organiser).
- Today: the staff-2FA gate of /api/price-bot-admin/authorize has no test of its own; the shared handler is covered only through the event bot's route, and there only for an organiser. If the price bot's route stopped using the gate, nothing would go red. `authorize` and `expectClean` (lines 24-37) are also the same shape as the helpers in botAdminAuthorize.test.js:27.
- Simpler: add the test (admin with role set via `setRole` and no two_factor row: 403 two_factor_required, no X-Acting-User, nothing audited; break once to see it red per CLAUDE.md rule 2), and share the authorize/clean helpers between the two bot tests.
- Owner sees a difference? No (a guarded security gap, not a visible change).
- Size: small.

### 28-6 profileFigure header names a test file that does not exist [small]
- Where: server/test/profileFigure.test.js:13-14 ("their call attributes (callFigure.test.js)").
- Today: no `callFigure.test.js` exists anywhere in the repo (Glob server/test/callFigure*, grep `callFigure` finds only this line).
- Simpler: name the test that now covers call figures, or remove the reference.
- Owner sees a difference? No.
- Size: small.

### 28-7 The production environment object is written out twice [small]
- Where: server/test/productionConfig.test.js:17-25 (`PROD`) and server/test/recoveryCodes.test.js:116-122 (`prod`, the same keys without RECOVERY_CODE_KEY).
- Today: two test files each build a "valid production env" and each test that readConfig refuses a development default; adding a new mandatory production key means editing both.
- Simpler: export `PRODUCTION_ENV` from helpers/testApp.js (next to TEST_SECRET_KEY / TEST_RECOVERY_CODE_KEY) and build the refusals from it, or move the RECOVERY_CODE_KEY refusals into productionConfig.test.js's `it.each`.
- Owner sees a difference? No.
- Size: small.

### 28-8 Tests of scripts/pictures live in the server workspace; a helper is named for something it does not do [small]
- Where: server/test/pictureFindings.test.js:11-22 and server/test/reviewPictures.test.js:25-26 import `../../scripts/pictures/*.mjs`; reviewPictures.test.js:163-169 `cpSyncPackage` (the name suggests a recursive copy, it writes a fixed package.json plus a dist/index.js containing the literal 'new').
- Today: the scripts have no workspace of their own, so their tests ride in server/test and run with the server's unit tests; the helper's name and the 'new' / 'old' marker strings are only understood by reading three tests together.
- Simpler: a `scripts/pictures/test/` folder (or the root test config) so a change to the scripts runs its own tests; rename the helper `packageFolderFor(kit)` and use the `build()` helper's content through a constant.
- Owner sees a difference? No.
- Size: small.

### 28-9 The "picture upload rules" block is copied between the profile and the recording preview tests [small]
- Where: server/test/profiles.test.js:118-124 and server/test/recordingPreview.test.js:91-97 (PDF refused with the same message, `chat.imageMaxMegapixels` 12 with a 5000x3000 PNG, `chat.uploadMaxMb` 1 with 1.2 MB: 400, 400, 413).
- Today: every image endpoint that "takes the chat images' rules" repeats these three assertions; the chat upload tests probably have the same (not in this slice).
- Simpler: one helper `expectChatImageRules(send)` in helpers/uploads.js, called by each endpoint's test with its own `send` function.
- Owner sees a difference? No.
- Size: small.

### 28-10 A weak assertion and fixed sleeps in the push tests [small]
- Where: server/test/push.test.js:204 and 214 (`const call = ...` only to assert `call.id` is truthy), 227 (`setTimeout(300)` to prove nothing more arrives), 232-247 and 280-306 (two more hand-built fake push servers beside the one in `beforeEach`).
- Today: `expect(call.id).toBeTruthy()` can hardly fail and adds nothing to the delivery check; the 300 ms wait gives a "no second delivery" claim that depends on timing; three separate `createServer`/listen/close blocks.
- Simpler: drop the `call` variable and the assertion; make the fake service a small helper `fakePushService({ delayMs, silent })` used by all three, and assert "no second delivery" by waiting for a known later event (the call's own end/start answer) instead of a sleep.
- Owner sees a difference? No.
- Size: small.

### 28-11 recap.test.js asserts the same call line twice and keeps a comment about state that is not there [small]
- Where: server/test/recap.test.js:216-218 and 221-223 (the call line `- <date>: Community call, a call on this site: /calls/<id>`, once built with the production `formatDateTime`, once as a literal); 80 ("A restart: new job state, the same database") although `weeklyRecapRound(deps(), ...)` is stateless between calls; 5-15 (header line 12 runs far past the rest).
- Today: the first assertion re-uses the production formatter (it cannot disagree with the code), the literal one is the real check; the restart comment describes job state the test no longer creates.
- Simpler: keep only the literal, and for the restart case say "a second round with the same database".
- Owner sees a difference? No.
- Size: small.

### 28-12 Date arithmetic with magic numbers in seasonFeed.test.js [small]
- Where: server/test/seasonFeed.test.js:93-94 (`summer2026 + 3 * 365 * DAY - 730 * DAY`, i.e. 365 days, "exactly two years after 2027-03-05").
- Today: the reader has to compute that the expression is one year and that 2029-03-04 is the edge; the comment explains the result, not the arithmetic.
- Simpler: build the edge from a named constant (`const TWO_YEARS = 730 * DAY`, `halvingAt('2029-03-04')`) and assert `edge - TWO_YEARS` / `edge - TWO_YEARS - 1` directly.
- Owner sees a difference? No.
- Size: small.

### 28-13 referencePrices.test.js: a shared mutable clock declared after its use, and a hand-built second sync [small]
- Where: server/test/referencePrices.test.js:42 (uses `clock`) against 49 (`const clock`), 157-162 (the failing sync built by hand with the same four options as `setUp` at 56-61).
- Today: `fakeCoinGecko` reads a module-level `clock` that is declared lower down and reset by each test by hand (`clock.now = NOW` at 84, 119, 151); the failing-fetch test copies `createReferenceSync(...)` instead of letting `setUp` take the failing fetch.
- Simpler: declare `clock` first and reset it in `beforeEach`; let `setUp({ fail })` accept an existing database so the second sync uses the same wiring.
- Owner sees a difference? No.
- Size: small.
