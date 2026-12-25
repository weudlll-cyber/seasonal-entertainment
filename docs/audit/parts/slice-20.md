Slice 20: 48 files, 4490 lines read, 13 findings.

No serious security hole found in this slice: every route has `allow(...)`, ids are loaded after `allow`, team-only calls are hidden through `loadCall`/`team` flags, share-page values are HTML-escaped, bot DBs are opened read-only, rate limits exist on the public reads. Low-severity security notes are 20-6, 20-7, 20-10, 20-12, 20-13.

### 20-1 Day and hour constants copied in a dozen files [small] [FOR THE KIT?]
- Where: server/src/backup/backup.js:31, backup/recordings.js:41, bots/events.js:34, bots/fixtures.js:36-37, bots/images.js:20, bots/prices.js:13-14, bots/routes.js:25 (`8 * 24 * 60 * 60_000`), calls/eventLink.js:20, accounts/accountChanges.js:26 (inline `24 * 60 * 60_000`). Repo-wide `rg 'DAY_MS\s*='` shows 17 server files, spelled three ways (`24 * 60 * 60_000`, `24 * 60 * 60 * 1000`, `24 * HOUR_MS`). Nothing in `shared/` or the kit offers them.
- Today: each module defines its own DAY_MS/HOUR_MS.
- Simpler: one `DAY_MS`/`HOUR_MS` export (shared/time.js, or the kit if other projects have the same) imported everywhere.
- Owner sees a difference? no.
- Size: small.

### 20-2 One URL id parsed five different ways, `loadById` ignored for :rid and :cid [small]
- Where: calls/chapterRoutes.js:35-39 (`Number.parseInt(req.params.cid, 10)`), calls/recordingRoutes.js:76-81 (parseInt, no `|| 0`), :104-107 (parseInt `|| 0`), calls/recordingPreviewRoutes.js:44 (parseInt `|| 0`), calls/recordingShare.js:81 (`/^\d+$/` then Number). http/loadById.js:13 already takes a `param` argument and does the strict `/^\d+$/` check.
- Today: `parseInt("12abc")` is 12, so `/recordings/12abc/...` finds recording 12 (lenient, unlike every `loadById` route); NaN goes to SQLite in recordingRoutes.js:77. Hand-written 404 handlers repeat `loadById`'s job.
- Simpler: `loadChapter = loadById(id => findChapter(db, req.recording.id, id), 'chapter', 'chapter', 'cid')`, likewise `loadRecording` with param `'rid'` (plus the `stoppedAt` check in `find`); the two public GETs use the same strict parse (`queryId`-style helper from http/validate.js:51).
- Owner sees a difference? no (only `/12abc` URLs now answer 404).
- Size: small.

### 20-3 Domain code imports a route file; route file exports shared steps; `isTeam as canManage` [medium]
- Where: calls/endCall.js:16 imports `stopCallRecording` from recordingRoutes.js:54; calls/chapterRoutes.js:15 and recordingPreviewRoutes.js:25 import `recordingSteps` from recordingRoutes.js:68; recordingRoutes.js:44-46 aliases `isTeam as canManage` (and the comment explains an import cycle it avoided in routes.js); calls/eventRoutes.js:20 imports `shown` from routes.js.
- Today: logic that two jobs and three route files need (stop the recording, the step bundle) sits in one route file, which forces the cycle comment and the odd alias; `canManage` means "is team" in the file but the answer field `canManage` (recordingRoutes.js:99, 111) is a UI right.
- Simpler: move `stopCallRecording` to recordingStart.js (it already owns start) and `recordingSteps` to middleware.js (next to `callSteps`, which it wraps); use `isTeam` under its own name and set `canManage: isTeam(req)` in the answer; move `shown` out of routes.js.
- Owner sees a difference? no.
- Size: medium.

### 20-4 Removing a recording's preview files done three ways [small]
- Where: calls/recordingPreviewRoutes.js:23 imports `deleteFiles` from profiles/routes.js:75 (a calls route reaching into the profiles route module); calls/recordingRoutes.js:182 loops `chat.images.remove(file)` itself; calls/deleteCall.js:48 loops again.
- Today: same one-liner in three places, one of them borrowed from an unrelated route file.
- Simpler: one `removePreviewFiles(chat, files)` beside `previewFiles` in recordingPreview.js; profiles/routes.js can use it or a chat-side `chat.images.removeAll`. (Better: the chat handle offers `images.removeAll(files)`.)
- Owner sees a difference? no.
- Size: small.

### 20-5 Recording list SQL and the team filter written three times [small]
- Where: calls/recordings.js:156-163 (`listAllRecordings`) and :173-179 (`findListedRecording`) select the same eight columns from the same join; the `${team ? '' : ' AND c.team_only = 0'}` fragment is also in recordingPreview.js:28.
- Today: change one column list and the other must follow; the team-only rule (a security rule) is a string pasted in three queries.
- Simpler: one `LISTED = "SELECT ... FROM call_recordings r JOIN calls c ... WHERE r.stopped_at IS NOT NULL"` and one `visible(team)` fragment; `findListedRecording` = LISTED + `AND r.id = ?`.
- Owner sees a difference? no.
- Size: small.

### 20-6 mp4Duration can throw or allocate a whole box [small] [security, low]
- Where: calls/mp4Duration.js:57 (`readAt(...)` returns null for a truncated 64-bit size, then `.readBigUInt64BE` throws TypeError), :64 (`readAt(fd, at + skip, size - skip)` allocates the whole moov box, up to the file size).
- Today: the header comment promises "null when ... not a complete MP4"; a recording cut off inside a 64-bit box header throws instead, and the throw reaches `recordingLength` (recordings.js:118) on every listing. A huge moov box in a damaged file is read into memory in one piece. The files come from the egress, not from users, so low risk.
- Simpler: check the `readAt` result (`if (!big) return null`) and cap the moov read (for example 16 MB, else null).
- Owner sees a difference? no (a broken file shows no length, as promised).
- Size: small.

### 20-7 Share page of a team member is cached less carefully than its preview image [small] [security, low]
- Where: calls/recordingShare.js:84 sets `Cache-Control: no-cache` for every answer, including the tagged page for a team member viewing a team-only call's recording (title in the tags); recordingPreviewRoutes.js:49 sets `private` for exactly that case.
- Today: two rules for one fact. `no-cache` still lets a shared cache store the page and revalidate; the title of a team-only call is in the body. No cookie `Vary`.
- Simpler: `team ? 'private, no-cache' : 'no-cache'` in recordingShare.js (same `isTeam(req)` already read at :83).
- Owner sees a difference? no.
- Size: small.

### 20-8 Recording start limit: constant and a hard-coded "60 s" [small]
- Where: calls/recordingStart.js:37 `START_LIMIT_MS = 60_000`, :101 message `'not active within 60 s'`; header :16-22 and recordingRoutes.js doc speak of 60 s too.
- Today: the log text would stay "60 s" if the constant changes.
- Simpler: `` `not active within ${START_LIMIT_MS / 1000} s` ``.
- Owner sees a difference? no.
- Size: small.

### 20-9 The five member switches live in seven places; old-database migrations still carried [medium]
- Where: accounts/schema.js:45-49 (CREATE) and :94-99 (the same five columns added again by `addMissingColumns`), :109-119 `splitHostFlag`, :127-152 `relaxEmailAndPassword` (with the `'legacy'` filter at :132); accounts/userStore.js:13-16 (COLUMNS), :19-30 (`toUser` converts seven booleans by hand), :111-123 (`SWITCH_COLUMNS` + one UPDATE per key), :151-164 (`publicUser`); accounts/routes.js:226, :236 (names again).
- Today: adding one switch means editing 7 spots. `setSwitches` runs up to 5 statements, outside a transaction. The migrations exist for databases older than the key split / Discord login / per-game hosts; docs/AUTH.md:74-80 says the site "was never live" then; test files (accountsRebuild.test.js, gameHosts.test.js) keep them alive.
- Simpler: derive COLUMNS, `toUser`, `publicUser` and the UPDATE from one `SWITCHES = { showOnline: 'show_online', ... }` table (one `UPDATE users SET a=?, b=? WHERE id=?`). Once the owner's live database has run past these three migrations, delete `splitHostFlag`, `relaxEmailAndPassword` and the six `addMissingColumns` lines (decision for the owner: is any older database still around?).
- Owner sees a difference? no.
- Size: medium (switch table small; migration removal is a decision first).

### 20-10 Audit entry written after the change, outside its transaction [small] [security, low]
- Where: admin/userRoutes.js:84-86 (role), :98-104 (game grants), :126-135 (lock), :144-151 (password reset): the change commits, then `audit(...)` is a second statement; deletion (:167-173) writes it inside the transaction through a callback. Header :10-11 says "Each change writes exactly one audit entry".
- Today: a crash between the two (or a thrown error in `chatSessions.accountChanged`, which runs before `audit` at :85/:127/:150) leaves an admin action with no audit entry; for the password reset of an account that is the one event that most needs a trace. Also :102 `changed ? !input.value : input.value` for "before" is cryptic.
- Simpler: call `audit` first inside the same `db.transaction` as the change (as deletion does) and tell the chat afterwards; return `before` from `set(...)` instead of deriving it.
- Owner sees a difference? no.
- Size: small.

### 20-11 Comments that no longer fit [small]
- accounts/routes.js:5-8 header sentence broken by an insertion ("own password change (login: loginRoutes.js)"); :208-212 two comments stacked on one function (the privacy comment stands above `switchInput`'s own).
- calls/recordings.js:9-10 says deleting a recording "(the file goes with it)"; `deleteRecordingRow` (:191-193) deletes the row only, the file is removed in recordingRoutes.js:178.
- calls/config.js:31 `egressDir` is the raw env value while `dir` is `path.resolve`d; header :11-12 says "the same path when unset" only.
- app.js:182 and :221 both mount `/keys` (keyRoutes, keyHandover), the comment at :221 explains, header lines 1-33 list ~20 features by hand and will go stale with every route (a list of what `app.locals` holds is the useful part).
- alerts/routes.js:31 `outageAlertRoutes` writes the address file while the router is built (a side effect in a factory; the header says "when the app starts").
- Simpler: fix the sentences; `path.resolve` egressDir or say so; keep the app.js header to the order-matters notes.
- Owner sees a difference? no.
- Size: small.

### 20-12 Restore trusts names inside the backup [small] [security, low]
- Where: backup/archive.js:23 (`tar -xf` of a .tar the owner decrypted; no `--no-same-owner`/path check beyond tar's own defaults), backup/restore.js:99-103 (`path.join(fromDir, file)` and `path.join(target, file)` with `file` read from the backup's database).
- Today: only the owner runs it on his own backup, so low. A tampered backup database with `../` in `call_recordings.file` would copy outside the media folder.
- Simpler: reject any `file` that is not `path.basename(file)` in `restoreRecordings`.
- Owner sees a difference? no.
- Size: small.

### 20-13 Bot event window is cache key and read per distinct window [small] [security, low]
- Where: bots/routes.js:92-102 (key `events:${from}:${to}`, any integers, up to 8 days wide), bots/botDb.js:28-39 (200 entries, 5-minute TTL).
- Today: a public caller varying `from` by 1 ms misses the cache every time and opens the bot's SQLite file once per request (bounded only by the `botRead` limiter). Failures use `console.error` while images.js takes an injected `log`.
- Simpler: snap `from`/`to` to the minute (or to whole hours) before the key and the query, so one cached read serves every caller.
- Owner sees a difference? no (event times are minutes).
- Size: small.
