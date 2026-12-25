Slice 25: 31 files, 4338 lines read (plus server/test/helpers/calls.js, chat.js for context), 8 findings.

### 25-1 Dynamic import and a second app in one test [small]
- Where: server/test/callShared.test.js:156-162 (import of chat.js at line 16)
- Today: `shares nothing while calls are not set up` builds `callApp()`, closes it, then `await import('./helpers/chat.js')` to get `chatApp`, although the same module is already imported statically at line 16 (`auditActions`). The first app is created only to be thrown away.
- Simpler: add `chatApp` to the static import and call `t = chatApp()` directly (as calls.test.js:140 does).
- Owner sees a difference? No.
- Size: small.

### 25-2 `metadata` log reader copied three times [small]
- Where: server/test/callRecording.test.js:39, server/test/callSpotlight.test.js:92, server/test/recordingStart.test.js:41 (outside slice)
- Today: the same one-liner `service.log.filter(([kind]) => kind === 'metadata').at(-1)?.[1]` in three tests, two of them with different signatures (service passed or closed over).
- Simpler: `lastMetadata(service)` exported from server/test/helpers/calls.js, which already owns the log format.
- Owner sees a difference? No.
- Size: small.

### 25-3 Chat socket URL and open-socket cleanup built by hand again and again [small]
- Where: server/test/chatLimits.test.js:42,59 (hard-coded `/ws/chat`; also discordRooms, discordRoomsRecheck, keyHandover, notifyEvents, settingsChat tests); server/test/callReminders.test.js:107-114 (own `listening()` = what `listeningChat` in helpers/chatSocket.js:16-21 does, with `CHAT_SOCKET_PATH`); the `sockets = []` array and its afterEach (close all, await `closed`, stopServer) in callReminders.test.js:23-32, chatLimits.test.js:19-26, chatOnline.test.js:20-28.
- Today: three ways to get the socket URL (helper, `CHAT_SOCKET_PATH`, literal `/ws/chat`); if the path changes, the literal ones silently break or test the wrong thing. The sockets list and its teardown are pasted per file.
- Simpler: always use `listeningChat` (it accepts `{ callService }` as callDelete.test.js:190 shows) and let the helper also return `open(agent)` that registers the socket and a `closeAll()` for afterEach.
- Owner sees a difference? No.
- Size: small.

### 25-4 Stale comment in a resilience test [small]
- Where: server/test/callSpotlightResilience.test.js:95
- Today: `// The call goes on: joining and raising hands still work.` but only the join is asserted; raising a hand is not.
- Simpler: either add the hand request or drop "and raising hands".
- Owner sees a difference? No.
- Size: small.

### 25-5 Hand-written SQL fixtures for sanctions and audit rows repeated per test [small]
- Where: chat_sanctions INSERT in server/test/callJoin.test.js:34-40 (a `ban` helper), server/test/callStage.test.js:88-93, and in accountDeleteData, direct, memberSearch, polls tests; audit readers in server/test/bannerSettings.test.js:22-26, botAdminAuthorize.test.js:32-35, callShared.test.js:25-32, callDelete.test.js:137-141, callsStale.test.js:30-35 next to `auditActions` in helpers/chat.js:24.
- Today: each test writes its own INSERT (with different column subsets) or its own `SELECT ... FROM audit_log`.
- Simpler: `sanction(t, { kind, userId, guestId, until })` and `auditRows(t, columns)` in helpers/chat.js, next to `auditActions`.
- Owner sees a difference? No.
- Size: small.

### 25-6 Bot fixture clock and week window copied per test [small]
- Where: server/test/botData.test.js:26-28,54-55; server/test/botEventGroups.test.js:22-24; server/test/botImages.test.js:33-35 (all `NOW = 2026-10-21T12:34Z`, `MONDAY = 2026-10-19`, a one-week window; `QUIZ`/`HOST` in botImages:36-37 repeat the same host)
- Today: three files each know when the fixture "now" is and which Monday its occurrences fall in; the fixture builder (src/bots/fixtures.js) is the only place that really defines them.
- Simpler: export `FIXTURE_NOW`, `FIXTURE_MONDAY` and `weekUrl()` from the fixtures module (or a test helper) so a change of the fixture dates is made once.
- Owner sees a difference? No.
- Size: small.

### 25-7 Three ways to test "an older database" [medium]
- Where: server/test/callShared.test.js:165-186 and server/test/callTeamOnly.test.js:304-321 (cut lines out of `CALLS_SCHEMA` with a regex that depends on the schema's line layout and column order, comment at callShared:168 "team_only came after shared_with_games"); server/test/callSpotlightResilience.test.js:33-49 (a frozen literal of the first table).
- Today: every new column adds another regex or another frozen table. The regexes are not vacuous (each test first asserts the column is absent), so a reformat of the schema fails loudly, but the failure then says nothing about the migration.
- Simpler: one frozen `FIRST_CALLS_TABLE` in a helper and one test that migrates it and checks every later column and index (spotlight, shared_with_games, team_only, room_missing_since).
- Owner sees a difference? No.
- Size: medium.

### 25-8 Team-only hiding test can pass for the wrong reason [small] [security]
- Where: server/test/callTeamOnly.test.js:109-132 (BY_ID list at 81-107)
- Today: for every route it checks that the answer for the hidden call equals the answer for a missing call, for a member and a guest. For routes that refuse a member or guest before they ever look at the call (start, end, open, delete, shared, stage, mute, recording ..., all 401/403 by role), both answers are the same whether or not team-only hiding works, so those 20 or so rows prove nothing; and nothing asserts that any answer is a 404 (a whole table of 401s would pass). The test is a security test (existence of a call must not leak) and CLAUDE.md rule 2 asks that it can fail.
- Simpler: also assert, per route, that the open call answers a non-team asker differently from the missing one only where the route is public (GET call, recordings, video, calendar.ics, join, hand, reminder), and assert that at least those public routes answer 404 for the team call. Then run the sabotage once (remove the team check in one route) and see it go red.
- Owner sees a difference? No.
- Size: small.
