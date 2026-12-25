Slice 26: 30 files, 4489 lines read, 8 findings.

### 26-1 Discord sign-up / login flow copied into five test files [medium]
- Where: server/test/discordLogin.test.js:29-35,52-65; discordGrants.test.js:26-38; discordKeys.test.js:35-54; discordRoles.test.js:35-52; discordSignupClaim.test.js:26-46 (heldSignup), 45-46 (register).
- Today: every file builds `fakeDiscord()` + `addUser` + `makeTestApp({discord: DISCORD_TEST}, {discordFetch})`, then repeats `GET /api/auth/discord/start`, `discord.approve(location, id)`, `POST /api/auth/discord/register {username, ageConfirmed: true}`. `discordFlow` is a line-for-line copy in discordLogin and discordGrants (the latter also has the `proveForLink` branch); `confirm` in discordKeys is the same flow with `intent=confirm`. The DISCORD_ID `'906644507628535809'` is a literal in 5 files.
- Simpler: add `discordFlow(agent, discord, id, query)` and `signUpWithDiscord(t, discord, id, name)` to helpers/fakeDiscord.js (or a new helpers/discordFlow.js); the five setups shrink to a few lines.
- Owner sees a difference? No (tests only).
- Size: medium.

### 26-2 Steps / whales-room setup duplicated between discordRooms and discordRoomsRecheck (and polls) [medium]
- Where: discordRooms.test.js:28-76 and discordRoomsRecheck.test.js:29-79 (GOLDEN, SILVER, FARMER_SILVER, `stepId`, `map`, `link`, the whales room with stepIds [Golden, Farmer Silver], `ws://127.0.0.1:${port}/ws/chat`); same `GOLDEN`, `stepId`, `link` again in polls.test.js:192-195 (outside this slice) and `mapStep` in discordRoles.test.js:55-56.
- Today: two near-identical `setup()` functions plus `link()` (the second is the first minus `status`/`ON CONFLICT`); the role-id constants are repeated per file.
- Simpler: move role-id constants, `stepId`, `mapStep`, `linkDiscord(t, userId, roleIds, status)` and a `whalesRoom(t)` to helpers/steps.js (which already owns the test steps).
- Owner sees a difference? No.
- Size: medium.

### 26-3 Embed site-rule helpers and the `/api/embed/check` answer repeated [small]
- Where: embedFiles.test.js:48-49 (`siteRule`); embedGuests.test.js:77-79 (`rule`), 145-146 (`set`), 175-177 (raw put); the full check body `{ok, allowed, guestsRead, guestsWrite, uploads, images}` in embedGuests.test.js:137-144 and embedOrigins.test.js:161-168.
- Today: four spellings of `PUT /api/admin/embed-origins/rules {origin: SITE, rule, value}`; the default check answer written twice, so adding a fifth rule means editing two tests.
- Simpler: `setSiteRule(t, rule, value, origin = SITE)` and `checkSite(t, origin)` in helpers/embed.js (already holds `approveSite`/`removeSite`); one `DEFAULT_RULES` constant.
- Owner sees a difference? No.
- Size: small.

### 26-4 Day constants and the retention numbers are re-declared per file [small]
- Where: chatPins.test.js:26 (`DAY_MS`), deletionJournal.test.js:26 (`DAY_MS = 24*60*60_000`), directReport.test.js:130 (`day`), plus backup.test.js:36, backupEncrypted.test.js:38, backupRecordings.test.js:34, chatModeration.test.js:107, recap.test.js:36, sessionIdle.test.js:19, settingsChat.test.js:220 (outside slice). In-slice: chatPins.test.js:114,119 use `91`/`90` and directReport.test.js:131-133 `89`/`91`, deletionJournal.test.js:57 `JOURNAL_DAYS`.
- Today: about 12 copies of "a day in ms"; the retention periods (90 days chat, 90 days after review) are typed as literals instead of read from config/constants, so the tests do not follow a changed period.
- Simpler: one `DAY_MS` export in a test helper (e.g. helpers/testApp.js or helpers/time.js); import the retention constants from src where they exist.
- Owner sees a difference? No.
- Size: small.

### 26-5 Test that mirrors production limits and cannot fail on a limit change [small]
- Where: directPreview.test.js:112-117 ("a message carrying the largest card fits the ciphertext limit").
- Today: pure arithmetic on literals (`50 * 1024`, `2000 * 4`, `1000`, `+16`); only `CIPHERTEXT_MAX` is imported. src/previews/directPreview.js:27 holds `DIRECT_IMAGE = { maxWidth: 320, maxBytes: 50 * 1024 }` (not exported) and the 2000-character text limit lives in src. If any of these is raised in src the test stays green: it guards only its own numbers. It is also a test of a security-adjacent size limit (direct messages) that cannot be made red by breaking behaviour.
- Simpler: export `DIRECT_IMAGE` (and the text limit) from src and compute from them, or send a real maximal message through `sendDirect` and expect 201.
- Owner sees a difference? No.
- Size: small.

### 26-6 Secrets test: comment promises more than it asserts [small] [security?]
- Where: discordLogin.test.js:311-314.
- Today: comment says "The secret went to Discord only, in the Authorization header of the token calls", but the assertions only check that `tokenCalls.length > 0` and that no call BODY contains the client secret (line 314). Nothing asserts the secret is in the Authorization header, so a change that sends it in the URL query or drops it would still pass; a leak to the browser is covered by the loop at 309-310 but the "Discord only, in the header" claim is not.
- Simpler: assert `call.headers.authorization` (if fakeDiscord records headers; otherwise record them in helpers/fakeDiscord.js) and that `call.path` contains no secret; or drop the claim from the comment.
- Owner sees a difference? No.
- Size: small.

### 26-7 Negative push assertions rest on fixed sleeps [small] [security?]
- Where: directSocket.test.js:37-38 (50 ms, "Carol's socket received nothing" - the privacy test of direct messages); discordRooms.test.js:152-153 (200 ms); discordRoomsRecheck.test.js:92-93 (200 ms); chatPreviews.test.js:144,153 (200 ms).
- Today: "nothing arrives" is proved by sleeping and then checking an empty event list. If the push were slow (loaded machine, heavy-load note in memory) the test passes without proving anything; 50 ms in directSocket is the weakest. chatStaffAccess.test.js:125-128 does it right: a witness socket receives the same push first, then the other socket is checked.
- Simpler: use the witness pattern (await the same message on an allowed socket, then assert the other has none) in directSocket and discordRooms/Recheck; for previews wait for the second request via `vi.waitFor` on the negative side being stable, or assert on `internet.requests` after the cache/limit decision is observable.
- Owner sees a difference? No (tests become reliable, and faster than the 200 ms sleeps).
- Size: small.

### 26-8 Stale / mis-wrapped headers and small test nits [small]
- Where: chatPreviews.test.js:5-10 (header re-wrapped mid-sentence: "none over 50 megapixels); plain" / "http links"), and lines 81-86 (the `it(` options object split over lines with `timeout` alone); deletionJournal.test.js:6-8 (a line with only "\"Restoring\"): both ways of"); devAdminScript.test.js:9-13 (header paragraph re-wrapped in the middle of "as every / other server test"); discordAdmin.test.js:5-16 (a 12-line header that lists the whole feature instead of the file); config.test.js:5-9 does not mention the PRICE_BOT_ADMIN_EMBEDDED case it tests (lines 31-38).
- Today: headers read like patches on patches (a clause was appended and the paragraph left ragged). discordAdmin.test.js:361 awaits a synchronous `.get()`; devWatch.test.js:23 and devAdminScript.test.js:26 dereference `watcher` / `rmSync(dir)` in `afterEach` even when the test failed before assigning them (a TypeError or a throw from rmSync(undefined) hides the real failure); discordLogin.test.js:166-168 puts three `fitUsername` unit assertions inside an integration test; directFiles.test.js:97 uses `request(t.app)` where the rest uses `t.client()` and 48-57 has a hand-written binary body parser that other direct tests do not need a second copy of.
- Simpler: reflow the headers to one sentence per behaviour; guard the afterEach (`watcher?.exitCode`, `dir && rmSync`); move `fitUsername` asserts to a unit test; put `fetchBinary` into helpers/direct.js.
- Owner sees a difference? No.
- Size: small.
