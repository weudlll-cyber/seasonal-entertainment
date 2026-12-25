Slice 02: 47 files, 4485 lines read, 12 findings.

Security: no finding in this slice. Test-only constants (`e2e-bootstrap-token` globalSetup.js:21 matching playwright.config.js:65, `devkey`/`secret` embeddedCall.js:14, bcrypt cost 4 members.js:79) belong to the throwaway run; `SELECT * FROM ${name}` in direct.spec.js:23 takes table names from sqlite_master of the run's own database. The security-relevant specs (direct, embedForeign, embed, keys, passwordWorker, discordConfirm) check that a secret is in no request/frame/row and that frame-ancestors refuses; none read secrets.

### 02-1 The admin API client is built by hand 22 times [small]
- Where: `newRequest.newContext({ baseURL, storageState: ADMIN_STATE, extraHTTPHeaders: { Origin: baseURL } })` in embedLow.spec.js:156-160 and 248-252, gameLinks.spec.js:24-28, openRounds.spec.js:39-43, polls.spec.js:75-79, 149-153, 170-174, recordingPreview.spec.js:27-31 and 51-ish, recordingShare.spec.js:21-25, roomRows.spec.js:29-33; the same 4-line block in 9 more specs outside this slice (rg `storageState: ADMIN_STATE,` gives 22 hits in 18 files).
- Today: each spec repeats the context, the Origin header (the CSRF check needs it) and the `dispose()`.
- Simpler: one `adminApi(baseURL)` in adminState.js returning the context (or a `withAdminApi(baseURL, fn)` that disposes). The polls specs also build the same poll body twice (polls.spec.js:80-95 and 175-185).
- Owner sees a difference? no.
- Size: small.

### 02-2 Opening the run's database, and storing a recording, are copied [small]
- Where: `new Database(...)` + try/finally close in direct.spec.js:17-29 (also named `databaseText`), directPicture.spec.js:20-27 (`idOf`), discord.spec.js:29-54, discordConfirm.spec.js:49-59 and 75-97, members.js:83-99 and 145-157, recordingPreview.spec.js:38-47, recordingShare.spec.js:29-38 (11 hits in client/e2e).
- Today: every spec opens, runs, closes by hand; recordingPreview.spec.js:26-49 and recordingShare.spec.js:17-38 each create a call and insert an identical `call_recordings` row with different literals.
- Simpler: `withDatabase(fn, { readonly, file })` in members.js (it already owns E2E_DATABASE; discordConfirm needs a file argument) and `storeRecording(baseURL, { file, seconds, ... })` shared by the two recording specs.
- Owner sees a difference? no.
- Size: small.

### 02-3 "Write in General, click the name, Send private message" is copied in four specs [small]
- Where: composerNarrow.spec.js:165-193, direct.spec.js:33-60, directReport.spec.js:16-39, embedForeign.spec.js:77-93 (and voice.spec.js, chat.spec.js outside the slice use the same menu).
- Today: ~15 lines each: recipient posts `hello from X`, opens the Direct tab, sender finds the row by text, clicks the name button, picks the menu item. directReport.spec.js:34-36 carries a comment about a CI race that the other copies do not have, so a fix would have to be copied too.
- Simpler: `startPrivate(sender, recipient)` in members.js (or a `directChat.js`) that does this and returns the conversation locator. directPicture.spec.js already shortcuts through `/chat?direct=<id>&name=`; that route could serve all of them except the one spec whose point is the menu.
- Owner sees a difference? no.
- Size: small.

### 02-4 Orphan comment in layoutShared.js describes a function that is no longer there [small]
- Where: client/e2e/layoutShared.js:31-33 ("The home page as it is: whether its column scrolls, any box whose own content ... lies under the floating chat button.") stands above `sidebarScrolls`, which is a different measure.
- Today: the text is the old description of `homeState`, which now lives in layout.spec.js:37-97; the header (line 7-8) also lists "the two measures" correctly, so the orphan contradicts it.
- Simpler: delete the three lines.
- Owner sees a difference? no.
- Size: small.

### 02-5 layout.spec.js names the kit's `useWholeItems`, which the kit rebuild removes (known item, confirmed) [small]
- Where: client/e2e/layout.spec.js:41-42 ("nor an entry the kit's useWholeItems hid because it does not fit whole (display: none: it has no box)"); the `seen` filter at 43-50 (`getClientRects().length > 0`) depends on that hiding.
- Today: confirmed in the code that this is the only mention in client/e2e; the hook is used in src (LowMessageList.jsx:15, CommunityCard.jsx:15, homeCards.jsx:17) and docs/DECISIONS.md:28 lists it as a removed name to search for after the rebuild.
- Simpler: when the rebuild is adopted, reword the comment to what the kit then does and recheck whether the "hidden entries have no box" filter is still the right measure (the kit may fade or mark instead of `display: none`). Only the comment is certainly stale then; the filter may need to change.
- Owner sees a difference? no.
- Size: small. Belongs to the kit-rebuild change, not before. FOR THE KIT: only in that the website should not need to know how the kit hides entries; a kit helper or data attribute for "shown whole" would let the spec ask instead of inferring.

### 02-6 The server's own address is rebuilt in five specs [small]
- Where: `const SERVER = \`http://127.0.0.1:${SERVER_PORT}\`` in embed.spec.js:16, embedForeign.spec.js:22 (and accounts.spec.js:23, chatDrawer.spec.js:18, chatPanels.spec.js:15; callEmbed.spec.js:131 inline). ports.js:12-26 has `DEV_PROXY_URL`, `CALLS_URL` and `DISCORD_SERVER_URL` but no `SERVER_URL`, although it is the one file meant to hold the run's addresses (its header says so).
- Simpler: `export const SERVER_URL` in ports.js beside `DISCORD_SERVER_URL`; delete the five constants. (`CALLS_URL`, ports.js:19, is used only by playwright.config.js, so it is fine there.)
- Owner sees a difference? no.
- Size: small.

### 02-7 embedLow.spec.js repeats the strip's size and loops [small]
- Where: `{ width: '267px', height: '90px', border: '0' }` five times (embedLow.spec.js:129-133, 196-200, 221-225, 266-270; 271 for the call view with 94px); the `for size of ['16px','32px']` + `rootFont` loop at 140-148, 202-211, 280-322.
- Today: the file is 374 lines, near the 400-line limit, partly because of this.
- Simpler: `const STRIP = {...}` and `const openStrip = (page, src) => frameOf(page, src, STRIP)`; the file then has room for the next test without another split.
- Owner sees a difference? no.
- Size: small.

### 02-8 "Nothing reaches past the window's edge" is measured six different ways [small]
- Where: composerNarrow.spec.js:67 and 104; polls.spec.js:201-208 (`noSideways`); profiles.spec.js:95-101; recordingPreview.spec.js:97-99; embedLow.spec.js:44-48 (`noScroll`); layoutShared.js:25-30 (`windowFits`); speed.spec.js:186-201 (`smallTargets`, a different measure but the same 44px rule that composerNarrow.spec.js:56, polls.spec.js:214-217 and profiles.spec.js:104 check again by hand).
- Today: every phone spec writes its own `scrollWidth - innerWidth` plus a per-element variant; the 44px rule is checked by `smallTargets` for pages and by hand for the three components.
- Simpler: `layoutShared.js` gets `sidewaysOverflow(page, selector)` and `smallTargets(page, scope)` (moved from speed.spec.js, with a scope argument), used by all of them. Also composerNarrow.spec.js:108 uses the magic `127` for "8rem" (header line 11); name it `LIST_FLOOR = 8 * 16 - 1`.
- Owner sees a difference? no.
- Size: small.

### 02-9 The "fullest home" stub answers exist in three variants [medium]
- Where: layout.spec.js:99-230 and 308-347 (CALL, PRICES, FULL_GAMES, POLL, FILLED_*, messages, five `page.route` calls in `fullestHome`/`longNamedHome`, the latter re-routing games, polls and glimpse a second time at 329-345); speed.spec.js:96-123 and 134-147 (GAME, occurrences, callsAnswer, noCalls, the same `/api/polls/summary` empty answer, calls and games routes); prices.spec.js:14-41 (card(), SEASONS, REFERENCE); speed.spec.js:165-172 builds the same `card()` price shape again. layout.spec.js:101-103 says the prices are "answered here, as prices.spec.js does".
- Today: three files define the API answers for games, calls, prices, polls and glimpse separately, with slightly different shapes (`card` has `spark: [price, price]`, `spark: []`, `at: 1`, `at: 0`). layout.spec.js is 475 lines.
- Simpler: one `apiStubs.js` (like layoutShared.js) with the shapes (`priceCard`, `callsAnswer`, `pollsSummary`, `glimpse`, `gamesAnswer`) and `stubHome(page, { call, poll, games, messages })`. layout.spec.js drops below the size where it needed splitting, and a changed API shape is edited in one place (the three files would otherwise all go stale when `/api/prices` changes).
- Owner sees a difference? no.
- Size: medium.

### 02-10 The same `test.use({ viewport: 1280 x 720 })` and a stale comment, eight times [small]
- Where: manageEvents.spec.js:18-20, passwordWorker.spec.js:15-17, polls.spec.js:20-22, smoke.spec.js:12-14, start.spec.js:12-14 (identical three-line comment; also accounts.spec.js, accountDelete.spec.js, updates.spec.js outside the slice); layout and disclaimer.spec.js:14 do the same without the comment.
- Today: each says "These walk the desktop shell (header links, the menu always open)". The shell has a sidebar and no header menu any more (layout.spec.js:250 "Open menu" hidden; menuCompact.spec.js), so "header links" is stale wording.
- Simpler: `export const DESKTOP_VIEWPORT = { width: 1280, height: 720 }` in layoutShared.js with one comment, or a `desktop` fixture; `test.use({ viewport: DESKTOP_VIEWPORT })`.
- Owner sees a difference? no.
- Size: small.

### 02-11 speed.spec.js has three ways to delay an answer by a second [small]
- Where: speed.spec.js:76-82 (`slowData`: delay, then continue), 86-90 (`lateAnswer`: delay, then fulfil a fixed answer), 167-172 (inline delay, then fulfil).
- Today: each is `await new Promise((r) => setTimeout(r, 1000))` in a route, differing only in what follows.
- Simpler: one `late(page, path, json?)`: `json` given means fulfil, else continue; the prices test then uses it too. (Playwright's `page.clock` could replace the real waits, but the layout-shift observer needs real time, so keep the 1000.)
- Owner sees a difference? no.
- Size: small.

### 02-12 events.spec.js computes the quiz's Tuesday twice [small]
- Where: events.spec.js:28 (`let quiz = mondayUtc + DAY_MS + 20 * 60 * 60 * 1000`) and 45 (`quiz === mondayUtc + DAY_MS + 20 * 60 * 60 * 1000`), with the shift at 30.
- Today: the second check re-derives whether the Berlin week moved on by comparing against the same expression.
- Simpler: `const thisWeeksQuiz = ...; const nextWeek = thisWeeksQuiz < startOfWeek(now, ZONE); const quiz = nextWeek ? thisWeeksQuiz + 7 * DAY_MS : thisWeeksQuiz;` and `if (!nextWeek)` at line 45.
- Owner sees a difference? no.
- Size: small.
