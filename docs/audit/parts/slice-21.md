Slice 21: 43 files, 4385 lines read, 16 findings.

### 21-1 WebSocket has no 'error' listener: one oversized frame from any guest can crash the server [small] [security]
- Where: server/src/chat/socket.js:59-75 (`serve`), 79-105 (`accept`); no `.on('error'` for a socket and no `process.on('uncaughtException')` anywhere in server/src (grep).
- Today: `maxPayload: 4096` (line 81) makes `ws` emit an `'error'` event on the socket when a client sends a bigger (or malformed) frame (node_modules/ws/lib/websocket.js `receiverOnError`, `emitErrorAndClose`). An EventEmitter without an error listener throws, so the process dies. A guest needs no login to connect (limits only count open sockets). Only `message` and `close` are handled. (Read from code and the ws source; not run.)
- Simpler: one `ws.on('error', () => {})` (or a log line) in `serve`, and the same on the early-close branch of `accept` (line 100-102). Add a test that sends 5 KB and expects the server to live.
- Owner sees a difference? No (the server stops being killable from outside).
- Size: small.

### 21-2 Chat retention job has no try/catch, unlike the two other jobs [small] [security-adjacent: availability]
- Where: server/src/chat/retention.js:97-110; compare calls/staleCalls.js:40-52 and calls/reminders.js:91-104 (both catch and log).
- Today: `run()` is called bare at start (line 106) and in `setInterval`. A thrown error (database busy, a file error in `deleteMediaFile`) at start rejects `mountChat().start`, in the timer it is an uncaught exception and ends the process.
- Simpler: the same `try { ... } catch (e) { log(...) }` wrapper the two other jobs have; ideally one tiny `startJob(run, everyMs, log)` helper for the three jobs (each repeats `run(); setInterval; timer.unref(); return clear`).
- Owner sees a difference? No.
- Size: small.

### 21-3 ensureGuest has a special case that keeps a released guest name [small] [security]
- Where: server/src/chat/guestIdentity.js:24-27 (and comment 22-23), server/src/chat/store.js:131 (`touchGuest`), retention.js:30,50.
- Today: `viewer.guest && (touchGuest(...) || !req.embedSite)`. For a normal session guest whose `chat_guests` row is gone (released after 30 days unused) `touchGuest` is false but the `|| !req.embedSite` returns true anyway: the guest keeps writing under a name (and guest id) that the table no longer holds and that another guest may be given. Only the embed path re-assigns a name. Two paths for one job, and the session one is the weak one. Link to the 30 days: `GUEST_NAME_DAYS = 30` is described as "the session lifetime" but is a separate magic number.
- Simpler: one rule for both: `if (viewer.guest && touchGuest(...)) return true;` then assign a new name (session: store in session, embed: header). Derive `GUEST_NAME_DAYS` from the session lifetime setting or comment which constant it follows.
- Owner sees a difference? Only in the rare case of a guest returning after the name was released (gets a new name instead of keeping a possibly duplicate one).
- Size: small.

### 21-4 Call reminders do not re-check who may see a team-only call [small] [security, low]
- Where: server/src/calls/reminders.js:48-61 (`dueNotices`), 74-87.
- Today: a reminder row is made while the member may see the call (loadCall). If the member is later no longer team (role lowered, 2FA lost) and the call is team-only (team.js), the "soon"/"live" notice still goes out with the call title (the title of a call "its existence is not revealed" for, team.js:8-10).
- Simpler: join `calls.team_only` and send only when `team_only = 0` or the user's role is organiser or admin (or delete the member's reminders of team-only calls when the role changes).
- Owner sees a difference? No (only in the edge case).
- Size: small.

### 21-5 Room metadata and recording state are built twice, and "recording allowed" three times [small]
- Where: server/src/calls/roomState.js:15-23 against server/src/calls/routes.js:187-196 (`activeRecording`, `Boolean(running)`, `stateOf(running)`, `recordingFailedAt`); routes.js:129-130 (`recordingAllowed`) against 200-201 (same test written out, plus `recording ||`); list route 157-166 builds `recording`/`recordingState` a third way (`recordingStates`).
- Today: the header of roomState.js says "One place builds it", but `GET /:id` rebuilds the same three fields by hand.
- Simpler: `recordingView(db, callId)` returning `{ recording, recordingState, recordingFailedAt }` in recordings.js used by roomState.js and `GET /:id`; `recordingAllowed(running)` with the "or one running" rule inside.
- Owner sees a difference? No.
- Size: small.

### 21-6 Call plumbing: one rule under three names, one limiter built twice [small]
- Where: server/src/calls/routes.js:100 (`export const canManage = isTeam`), recordingRoutes.js:46 (`isTeam as canManage`), polls/routes.js:27 (imports `canManage` from calls/routes.js), team.js:17-21; limiter: routes.js:117-119 and sharedRoutes.js:39-41 both build `makeLimiter(config.rateLimits.callManage, { keyGenerator: user:id })`, while middleware.js:46-48 builds the same shape for `callAction`.
- Today: team.js was made to be "the one rule", but two aliases remain, and polls reach into calls/routes.js for it. `isTeamUser` (team.js:18) is not exported and the comment says "the push and the chat room use this one" (they do not: push/store.js:81 and routes.js:219 do their own checks).
- Simpler: use `isTeam` by name everywhere (polls import it from calls/team.js); drop the stale comment; put `perManager` next to `perUser` in callSteps.
- Owner sees a difference? No.
- Size: small.

### 21-7 "Strip internal ids, add steps and mentions" copied four times [small]
- Where: server/src/chat/routes.js:134-135, server/src/chat/pins.js:71-72, server/src/chat/mount.js:234-235 and 278-279 (all `const { roomId, authorUserId, authorGuest, ...rest } = ...; withAuthorSteps(db, withMentions(db, [rest]))`); also routes.js:101,106 and pins.js:29-35 (the same chain for lists); the chain is two files (authorSteps.js, mentions.js) the caller must combine.
- Today: each place that sends a message to readers repeats the destructuring and the two wrappers; one forgotten copy would leak `authorGuest` (the guest's session id) or `authorUserId`.
- Simpler: `readerMessages(db, messages)` in messages.js (strips internal fields, attaches steps and mentions); callers shrink to one line; leaking becomes impossible by construction.
- Owner sees a difference? No.
- Size: small.

### 21-8 mountChat is a service locator for things that are not chat [medium]
- Where: server/src/chat/mount.js:143-187 (`images`: guarded image fetch, raw download, step-icon store, profile-picture store), also `polls` 253-283, `system` 229-240, `notify` 244-247; imports 13-32 (media, previews, settings, uploads).
- Today: the Discord steps, the bot images and profiles obtain image fetching and storing through "the chat's handle"; the file is 309 lines with 55 import lines of mixed order (an `export ... from` sits between imports at line 22-24).
- Simpler: `images` becomes its own module (media/images.js, built from db and config) that bot, Discord and profile code import directly; mount.js keeps rooms, system, people, polls hooks. Fewer things to pass through `mountChat`.
- Owner sees a difference? No.
- Size: medium.

### 21-9 Two sources for every column, and migrations for databases that were never released [medium]
- Where: server/src/calls/schema.js:35-110 vs 112-148 (every added column is in the CREATE and in `migrateCalls`; 16 entries; comment "a development database, 2026-10-18"); server/src/chat/schema.js:28-155 vs 157-190 (`ADDED_COLUMNS`), line 182-183 `DROP TABLE IF EXISTS direct_reads` ("before it was ever released; never held real data"), 184-189 race-slug rename that runs on every start.
- Today: a column is written in two places and must be changed in both; the comments say the DROP and parts of the lists serve development databases only.
- Simpler: once the owner's databases have all had the update, delete the dead steps (`direct_reads` drop, the entries only for pre-2026-11 development databases, the rename); for what stays, one list as the only definition (CREATE of the oldest shape + `addMissingColumns`), or an `addMissingColumns` that reads the CREATE text. Needs a decision which databases exist.
- Owner sees a difference? No.
- Size: medium (small if only the dead steps go).

### 21-10 Two rate-limit mechanisms, and previews import the chat's [medium]
- Where: server/src/chat/senderLimit.js:13-27 (`makeWindowLimit`, hand-made sliding window, in memory) vs server/src/http/rateLimit.js:19 (`makeLimiter`, express-rate-limit); used by previews/service.js:15, previews/directPreview.js:19 (a preview feature imports from `chat/`).
- Today: the Map sweeps only above 10,000 keys, and then walks all keys on every call (line 22-24), so a flood of new keys costs O(n) per request. The `max` as function ("a site setting") is the reason it exists; express-rate-limit accepts `limit` as a function too.
- Simpler: one limiter in http/ (`makeLimiter` taking `max` as a function, plus a plain `take(key)` for in-handler use) and `makeSenderLimit` as a thin member/guest pair on it; previews import it from http/.
- Owner sees a difference? No.
- Size: medium.

### 21-11 The chat socket has no limit on subscribe messages [small] [security]
- Where: server/src/chat/socket.js:59-73 with hub.js:78-102.
- Today: after the upgrade a client may send `subscribe` as often as it likes (max 4096 bytes each); every one costs `findRoomBySlug` plus `viewerOf` (session lookup, 2FA check, possibly Discord steps lookups) and a reply. Guests are free to connect; per-IP only counts open sockets.
- Simpler: a per-socket counter (for example 20 per 10 seconds, the sliding window from 21-10) and close with a code when exceeded.
- Owner sees a difference? No.
- Size: small.

### 21-12 Spotlight routes: unvalidated body and a hand-made boolean check [small] [security, low]
- Where: server/src/calls/spotlightRoutes.js:42-48 (`flag`), 52-55 (`req.body?.identity ?? null`), 56-63.
- Today: `identity` is passed to `findParticipant` without a type check (an object or array makes SQLite throw, which ends as a 500; a number answers 409 "not a speaker"); `on`/`sharing` use a local `flag` helper although `validBody` with `optionalYesNo`/boolean validators is what the sibling routes use (sharedRoutes.js:31-34). The audit entry is written (line 57) also when `applySpotlight` failed.
- Simpler: `validBody(req, res, { identity: nullableString })` and `{ on: yesNo }`; audit only when `!result.failed`.
- Owner sees a difference? No (400 instead of 500).
- Size: small.

### 21-13 Stage invite and release write the database first, then call the service [small]
- Where: server/src/calls/stageRoutes.js:47-58 (`unstage`: `setOnStage` before `updateParticipant`), 68-80 (invite: capacity check at 72, `setOnStage` at 75, `updateParticipant` at 76).
- Today: if the call service fails after `setOnStage`, the database says "on stage" while the person has no publish permission (and the other way for release). Two organisers inviting at once can both pass the `countSpeakers` check (an `await` sits between check and write).
- Simpler: call the service first, then write the flag (or write inside a try that reverts); do the capacity check and flag set without an await in between (set the flag, then count speakers from the database).
- Owner sees a difference? No (rare cases only).
- Size: small.

### 21-14 Create and start leave half-done state on a race or failure [small]
- Where: server/src/calls/routes.js:213-236 (`shareCall` runs after the create transaction: if it throws, the call exists without the flag, though the answer is a 500), 243-246 (`openRoom` on the call service before `markLive`; when `markLive` loses the race the room stays open and the second caller gets a 409).
- Simpler: put `shareCall` inside the create transaction (it already uses one; nest or pass the db); in start, `markLive` first, then `openRoom`, reverting the status when it fails (the stale-call job already ends rooms that are missing).
- Owner sees a difference? No.
- Size: small.

### 21-15 Small leftovers: magic numbers and hand-made id checks [small]
- Where: server/src/chat/memberRoutes.js:25 (`QUERY_MAX = 24`, "the longest username": `USERNAME_MAX` is in shared/accountRules.js:11); server/src/chat/routes.js:163 (`/^\d+$/.test(req.params.id)` with `loadById`/`queryId` available) and moderationRoutes.js:126 (`Number(req.params.sanctionId)`); retention.js:107 (`6 * 60 * 60 * 1000` beside `DAY_MS`), 30/90-day constants; socket.js:81 (`maxPayload: 4096`) and 37-44 (`clientIp`, the only copy of the proxy-hop rule outside Express, so it must be kept in step with `trust proxy`); `const now = () => new Date().toISOString()` is copied in 21 files (grep); directReportRoutes.js:129-131 audits "review" again for a report already reviewed (store's `UPDATE ... AND reviewed_at IS NULL` changes nothing, the audit entry is written anyway).
- Simpler: import `USERNAME_MAX`; use `loadById`/`queryId`; one `isoNow()`; name the constants; make `markDirectReportReviewed` return `changes` and audit only when true; derive `clientIp` from the same proxy-address function Express uses (`proxy-addr` is already a dependency of Express).
- Owner sees a difference? No (a repeated "reviewed" click stops adding audit lines).
- Size: small.

### 21-16 Headers that became change logs, and stale comments [small]
- Where: server/src/calls/routes.js:5-28 (24 lines, five features appended one by one), server/src/calls/schema.js:5-30 (ticket ids SE-NIGHT-2/-5/-6, SE-HOME-LIVE-1, dates), server/src/chat/schema.js:5-23, retention.js:5-16, guestIdentity.js:9-10 ("Moved out of routes.js (2026-10-19)"); chat/routes.js:46-50 (the doc comment for `chatRoutes` params sits above the unrelated GLIMPSE constants, 4 lines away from the function); directReportStore.js:78-82 (`findDirectReport` selects `reviewedAt`, which no caller reads); calls/team.js:17 (see 21-6).
- Simpler: headers say what the file is now (what/where), history goes to docs/DECISIONS.md or git; move the misplaced comment to the function; drop the unused column.
- Owner sees a difference? No.
- Size: small.
