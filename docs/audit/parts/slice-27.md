Slice 27: 40 files, 4374 lines read, 10 findings.

### 27-1 The chat socket URL and the "live sockets" setup are copied into every socket test [small]
- Where: server/test/keyHandover.test.js:25-53 and :39; server/test/notifyEvents.test.js:18-41 and :30; server/test/embedSocket.test.js:29; server/test/helpers/chatSocket.js:16-22. Outside the slice the same literal is in chatLimits.test.js:42,59, discordRooms.test.js:51, discordRoomsRecheck.test.js:50, settingsChat.test.js:176.
- Today: `listeningChat()` already returns `url` built from `CHAT_SOCKET_PATH` (server/src/chat/socket.js:29), yet seven tests rebuild `ws://127.0.0.1:${port}/ws/chat` by hand. keyHandover and notifyEvents also each carry the same `let sockets = []`, the same afterEach (terminate all, stopServer, close) and the same `live(who)` closure. embedSocket.test.js:29 writes `url: t.url` in the destructuring, which hangs the URL on the app object `t`.
- Simpler: use the `url` that `listeningChat` returns, and add one `liveSocket(url, agent)` helper to chatSocket.js that opens, registers for cleanup and awaits `opened`, plus a `closeSockets()` for afterEach. If the path changes, one place changes.
- Owner sees a difference? No.
- Size: small.

### 27-2 info.test.js has its own copy of auditActions [small]
- Where: server/test/info.test.js:15-19; server/test/helpers/chat.js:24-28.
- Today: the helper `auditActions(t)` has the same SQL and map. info.test.js defines a local `auditActions()` that closes over `t`. The helper sits in "chat" helpers but is used by non-chat tests (openRounds, mediaUpload, settings, bannerSettings, calls and others).
- Simpler: import the helper (or move it to helpers/testApp.js and import it from there everywhere), and delete the local copy.
- Owner sees a difference? No.
- Size: small.

### 27-3 A comment in accountKeys.js sits on the wrong function; a key is built with a raw newline [small]
- Where: server/test/helpers/accountKeys.js:53-55 (comment), :70 (function); :22-23.
- Today: lines 53-54 ("A new password as an admin's browser sends it for a reset...") sit above the "What the account page does before Link Discord" comment and `proveForLink`. They describe `newPasswordBody`, which is at line 70 with no comment. Lines 22-23 build the cache key as a template literal with a real line break inside, as a separator.
- Simpler: move the two comment lines onto `newPasswordBody`, and write the cache key as `${password}\n${salt}` or `JSON.stringify([password, salt])`.
- Owner sees a difference? No.
- Size: small.

### 27-4 gamesApp / TOKEN of helpers/embeddedGames.js are not used by two game tests [small]
- Where: server/test/gameResults.test.js:21, :46-51; server/test/gameRooms.test.js:130; server/test/helpers/embeddedGames.js:13-17.
- Today: gameResults.test.js defines its own `TOKEN` (a second sync token constant) and `app()` that calls `makeTestApp({ games: { embedded: [...], syncToken: TOKEN, localOrigins, ...extra } })`, which is what `gamesApp({ embedded, localOrigins })` does. gameRooms.test.js:130 builds `makeTestApp({ clientDist, games: { embedded: GAMES, syncToken: TOKEN } })` because `gamesApp` has no way to pass app overrides (only `games` and the options argument).
- Simpler: give `gamesApp(games, options, overrides)` a third argument (or let `games` keep its meaning and accept `overrides`), and use `gamesApp` plus the shared `TOKEN` in both tests.
- Owner sees a difference? No.
- Size: small.

### 27-5 infoSeed.test.js: the refresh tests grew as one layer per seed change [medium]
- Where: server/test/infoSeed.test.js:234-357 (and the 19-line header :5-23).
- Today: every time the privacy seed gained text (profile, web push, push cap, pinned messages, player figure, polls) a `between(...)` slice, a `withoutX()` that builds on the previous `withoutY()`, and a near identical `it('gives a never-edited privacy from before X the current text')` were added. Six tests (:271-337) have the same five lines and differ only in which `withoutX()` they call. The order of the layers (figure, pins, cap, polls, push, profile) is only readable through the long dated comment at :234-238, and the header description has become a single 19-line sentence.
- Simpler: one `it.each([['member profiles', withoutLater], ['web push', withoutPush], ...])` over the existing strip functions, with the shared "seed, set body, refresh returns 1, body equals current" in one place. Shorten the header to the rules (inserted once, content rules, refresh rules).
- Owner sees a difference? No.
- Size: medium.

### 27-6 The test password literal exists in four forms [small]
- Where: server/test/helpers/testApp.js:97 (default `'correct-horse-1'`); server/test/helpers/keys.js:20 (`PASSWORD`); server/test/loginKeySplit.test.js:25 (own `const PASSWORD`); server/test/embeddedFeed.test.js:48,56 and :143 (literal); server/test/loginLimits.test.js:72-82 (literal).
- Today: `PASSWORD` is exported from keys.js, but keys.js imports testApp.js, so testApp.js cannot import it back, and the default is typed again. loginKeySplit.test.js declares its own constant of the same value. Other tests type the literal.
- Simpler: define `PASSWORD` once in helpers/accountKeys.js (which both testApp.js and keys.js already import), make it the default of `registerUser`, and import it where tests need it.
- Owner sees a difference? No.
- Size: small.

### 27-7 Security tests that prove "nobody else gets it" by sleeping 100 ms [small] [security]
- Where: server/test/notifyEvents.test.js:43, :53-54, :61-62; server/test/keyHandover.test.js:78.
- Today: "a mention reaches only the mentioned member" and "no mention event from a room the member cannot read" send the message, wait a fixed 100 ms (`settle`) and then assert that the other socket has no `mention` event. A push that arrives later than 100 ms (slow CI) passes unseen, so the test could miss the very leak it guards. keyHandover.test.js:78 checks bob's socket without any wait after the confirm. The tests can fail when the server pushes at once, but the absence check has no positive control.
- Simpler: after the action, make the other socket receive a second event that must arrive (a message to bob, or a `direct` event) and `await next(...)` for it; since a socket delivers in order, the earlier absence check is then exact and no timer is needed. Same idea for keyHandover (an event bob does get, then assert no `keyRequest` before it).
- Owner sees a difference? No.
- Size: small.

### 27-8 Real-time waits in tests (4 s, 6 s, 5 ms) [small]
- Where: server/test/gameResults.test.js:160-171 (`delayMs: 4000`, assertion under 3000 ms); server/test/openRounds.test.js:151-178 (a 6000 ms handler, 30 s timeout); server/test/outageAlerts.test.js:114 (5 ms sleep so the timestamp differs).
- Today: the timeout paths are tested by really waiting past the production timeout, so each run costs 4 to 10 seconds and the timing assertions (`< 1000`, `< 3000`) depend on machine load (heavy-load machines are a known issue here). The 5 ms sleep is a guess that two ISO timestamps will differ.
- Simpler: pass the timeout in as an option for these two modules (as `createGameResults` already takes `now`), so a test uses 50 ms; for outageAlerts, set the clock or use `vi.useFakeTimers({ toFake: ['Date'] })` as keyHandover.test.js:104 does.
- Owner sees a difference? No.
- Size: small.

### 27-9 embedTokens.test.js: two imports from the same helper, a helper defined after its use [small]
- Where: server/test/embedTokens.test.js:17 and :21; :172-179.
- Today: `post` and `chatApp` are imported from './helpers/chat.js' in two separate import lines; the `requestFresh` helper is declared at the bottom between two `describe` blocks although it is used inside the earlier one.
- Simpler: one import line; put `requestFresh` next to `embedded()` at the top.
- Owner sees a difference? No.
- Size: small.

### 27-10 testApp.js: the option comment is missing `gameStatusNetwork` [small]
- Where: server/test/helpers/testApp.js:39-42 and :45, :79.
- Today: the comment above `makeTestApp` lists `previewNetwork`, `botImageNetwork`, `callService` and `discordFetch`, but not `gameStatusNetwork`, which is in the destructuring and used by openRounds.test.js:187.
- Simpler: add the one line (`gameStatusNetwork: the same for the games' sign-up status URLs`).
- Owner sees a difference? No.
- Size: small.
